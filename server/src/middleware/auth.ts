import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { pool } from '../db.js';
import { asyncHandler } from './asyncHandler.js';

export const sessionCookieName = 'neomemory_session';
export const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;

export function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function getSessionToken(request: Parameters<RequestHandler>[0]): string | undefined {
  const authorization = request.get('authorization');
  const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (bearer) return bearer;
  const cookie = request.cookies?.[sessionCookieName];
  return typeof cookie === 'string' ? cookie : undefined;
}

export const requireAuth: RequestHandler = asyncHandler(async (request, response, next) => {
  const token = getSessionToken(request);
  if (!token) {
    response.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }

  const result = await pool.query<{
    id: string;
    email: string;
    display_name: string;
    role: 'patient' | 'caregiver' | null;
    setup: 'started' | 'complete' | 'legacy';
  }>(
    `SELECT users.id, users.email, users.display_name, users.role, users.setup
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = $1 AND sessions.expires_at > now() AND NOT sessions.extension_sync`,
    [hashSessionToken(token)],
  );
  const user = result.rows[0];

  if (!user) {
    response.clearCookie(sessionCookieName, { httpOnly: true, sameSite: 'lax', path: '/' });
    response.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }

  request.authUser = {
    id: user.id,
    email: user.email,
    displayName: user.display_name, role: user.role, setup: user.setup,
  };
  next();
});

// Atomically consume the short-lived grant. A general website/mobile session
// and a previously used sync grant must both fail, even for the correct account.
export const requirePatientSync = asyncHandler(async (request, response, next) => {
  const token = request.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (token) {
    const result = await pool.query(
      `DELETE FROM sessions s USING users u
       WHERE s.user_id = u.id AND s.token_hash = $1 AND s.expires_at > now()
         AND s.extension_sync AND u.role = 'patient' AND u.setup <> 'started'
       RETURNING u.id, u.email, u.display_name AS "displayName"`,
      [hashSessionToken(token)],
    );
    if (result.rows[0]) {
      request.authUser = result.rows[0];
      next();
      return;
    }
  }
  response.status(401).json({ error: 'Sign in as the patient to start a new sync.' });
});
