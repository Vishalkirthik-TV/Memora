import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { Pool, type PoolClient } from 'pg';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { pool } from '../db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getSessionToken, hashSessionToken, requireAuth, sessionCookieName, sessionDurationMs } from '../middleware/auth.js';

const router = Router();
const passwordByteLimit = 72;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
});

const registerSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(12, 'Use at least 12 characters.').max(72, 'Password must be 72 characters or fewer.'),
  role: z.enum(['patient', 'caregiver']).optional(),
  cloudConsent: z.boolean().refine(Boolean, 'Confirm how your saved details are stored.'),
}).strict();

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(72),
}).strict();

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  role: 'patient' | 'caregiver' | null;
  setup: string;
}

function setSessionCookie(response: Response, token: string) {
  response.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: sessionDurationMs,
  });
}

function clearSessionCookie(response: Response) {
  response.clearCookie(sessionCookieName, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
  });
}

async function createSession(client: Pool | PoolClient, userId: string, extension = false) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + (extension ? 120_000 : sessionDurationMs));
  await client.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at, extension_sync) VALUES ($1, $2, $3, $4)',
    [tokenHash, userId, expiresAt, extension],
  );
  return token;
}

function publicUser(user: UserRow) {
  return { id: user.id, email: user.email, displayName: user.display_name, role: user.role, setup: user.setup };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

async function register(request: Request, response: Response, mobile: boolean) {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the information and try again.' });
    return;
  }

  if (Buffer.byteLength(parsed.data.password, 'utf8') > passwordByteLimit) {
    response.status(400).json({ error: 'Password must be 72 bytes or fewer.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const userId = randomUUID();
    const inserted = await client.query<UserRow>(
      `INSERT INTO users (id, email, display_name, password_hash, cloud_consent_at, setup)
       VALUES ($1, $2, $3, $4, now(), 'started')
       RETURNING id, email, display_name, role, setup`,
      [userId, email, parsed.data.displayName || 'New member', passwordHash],
    );
    const user = inserted.rows[0];
    if (!user) throw new Error('New account could not be loaded.');

    await client.query('DELETE FROM sessions WHERE expires_at <= now()');
    const token = await createSession(client, userId);
    await client.query('COMMIT');
    if (mobile) {
      response.status(201).json({ user: publicUser(user), token });
    } else {
      setSessionCookie(response, token);
      response.status(201).json({ user: publicUser(user) });
    }
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Account transaction rollback failed', rollbackError);
    }
    if (isUniqueViolation(error)) {
      response.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    throw error;
  } finally {
    client.release();
  }
}

router.post('/register', authLimiter, asyncHandler(async (request, response) => register(request, response, false)));
router.post('/mobile/register', authLimiter, asyncHandler(async (request, response) => register(request, response, true)));

async function login(request: Request, response: Response, mobile: boolean, extension = false) {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the information and try again.' });
    return;
  }

  if (Buffer.byteLength(parsed.data.password, 'utf8') > passwordByteLimit) {
    response.status(401).json({ error: 'Email or password is incorrect.' });
    return;
  }

  const result = await pool.query<UserRow & { password_hash: string }>(
    'SELECT id, email, display_name, password_hash, role, setup FROM users WHERE email = $1',
    [parsed.data.email.toLowerCase()],
  );
  const user = result.rows[0];
  const passwordMatches = user ? await bcrypt.compare(parsed.data.password, user.password_hash) : false;

  if (!user || !passwordMatches) {
    response.status(401).json({ error: 'Email or password is incorrect.' });
    return;
  }

  await pool.query('DELETE FROM sessions WHERE expires_at <= now()');
  if (extension && (user.role !== 'patient' || user.setup === 'started')) {
    response.status(403).json({ error: 'Only a patient account can sync the call companion. Sign in with the patient account.' });
    return;
  }
  const token = await createSession(pool, user.id, extension);
  if (mobile) {
    response.json({ user: publicUser(user), token });
  } else {
    setSessionCookie(response, token);
    response.json({ user: publicUser(user) });
  }
}

router.post('/extension/login', authLimiter, asyncHandler(async (request, response) => login(request, response, true, true)));
router.post('/login', authLimiter, asyncHandler(async (request, response) => login(request, response, false)));
router.post('/mobile/login', authLimiter, asyncHandler(async (request, response) => login(request, response, true)));

router.get('/me', requireAuth, (request, response) => {
  if (!request.authUser) {
    response.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  response.json({ user: request.authUser });
});

router.post('/logout', asyncHandler(async (request, response) => {
  const token = getSessionToken(request);
  if (token) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashSessionToken(token)]);
  }
  clearSessionCookie(response);
  response.status(204).end();
}));

export default router;
