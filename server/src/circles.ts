import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool } from './db.js';
import { phoneSchema } from './phone.js';
import { config } from './config.js';

export class CircleError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const birthday = z.iso.date().refine(value => value >= '1900-01-01' && value <= new Date().toISOString().slice(0, 10),
  'Choose a valid birthday in the past.');
const text = z.string().trim().min(1).max(80);
export const details = z.object({
  name: text, birthday, relation: text, role: z.enum(['patient', 'caregiver']),
  careType: z.enum(['Nurse', 'Doctor', 'Parent / Guardian / Relative', 'Friend', 'Other']).optional(),
  phone: phoneSchema.optional(),
}).strict().refine(p => p.role === 'patient' || (p.careType && p.phone),
  'Include your caregiver type and phone number with country code.');
export const target = z.union([
  z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
  z.object({ code: z.string().trim().toUpperCase().regex(/^[0-9A-F]{8}$/) }).strict(),
  z.object({ email: z.string().trim().email().max(254).toLowerCase() }).strict(),
]);
type Join = z.infer<typeof target>;
type Profile = z.infer<typeof details>;

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export function invite(seed: string) {
  const token = digest('link:' + seed);
  const code = digest('code:' + seed).slice(0, 8).toUpperCase();
  const base = (process.env.INVITE_ORIGIN || config.webOrigin).replace(/\/+$/, '');
  return { code, link: base + '/auth#invite=' + token, hashes: [digest(code), digest(token)] };
}

export async function rotate(db: PoolClient, id: string, first = false) {
  const seed = randomBytes(32).toString('hex');
  const values = [id, seed, ...invite(seed).hashes];
  if (first) {
    await db.query('INSERT INTO care_circles(patient_id,invite_seed,code_hash,token_hash) VALUES($1,$2,$3,$4)', values);
  } else {
    const result = await db.query(`UPDATE care_circles SET invite_seed=$2, code_hash=$3, token_hash=$4,
      paused=false, expires_at=now()+interval '30 days' WHERE patient_id=$1`, values);
    if (!result.rowCount) throw new CircleError('Only the patient can manage invitations.', 403);
  }
}

export async function transaction(fn: (db: PoolClient) => Promise<void>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await fn(db);
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}

export async function resolveInvite(input: Join, db?: PoolClient) {
  const byEmail = 'email' in input;
  const condition = byEmail ? 'u.email=$1' :
    ('code' in input ? 'c.code_hash=$1' : 'c.token_hash=$1') + ' AND NOT c.paused AND c.expires_at>now()';
  const key = byEmail ? input.email : digest('code' in input ? input.code : input.token);
  const result = await (db ?? pool).query<{ id: string; name: string }>(
    `SELECT c.patient_id AS id, u.display_name AS name FROM care_circles c JOIN users u ON u.id=c.patient_id
     WHERE ${condition} ${db ? 'FOR UPDATE OF c' : ''}`, [key]);
  if (!result.rows[0] && !byEmail) {
    throw new CircleError('This invitation is invalid, paused or expired. Ask for a new link or use the patient’s email.', 410);
  }
  return result.rows[0];
}

// Only a verified membership can link to a familiar person. A matching
// number is used to preserve the existing UUID and all attached memories.
async function activate(db: PoolClient, patient: string, caregiver: string, relation: string) {
  const saved = await db.query(
    `INSERT INTO people(id,user_id,linked_user_id,name,relationship,phone,birthday)
     SELECT $1,$2,id,display_name,$4,phone,to_char(birthday,'YYYY-MM-DD') FROM users WHERE id=$3 AND role='caregiver'
     ON CONFLICT (user_id, phone) DO UPDATE SET linked_user_id=EXCLUDED.linked_user_id,
       name=EXCLUDED.name, relationship=EXCLUDED.relationship, birthday=EXCLUDED.birthday, updated_at=now()
     WHERE people.linked_user_id IS NULL OR people.linked_user_id=EXCLUDED.linked_user_id`,
    [randomUUID(), patient, caregiver, relation]);
  if (!saved.rowCount) throw new CircleError('That number is already linked to another caregiver in the circle.', 409);
}

export async function join(db: PoolClient, id: string, input: Join, relation: string) {
  const circle = await resolveInvite(input, db);
  if (!circle) return; // No account lookup disclosure for an email-only request.
  if (circle.id === id) throw new CircleError('You cannot join your own circle.');
  const requested = 'email' in input ? 'pending' : 'active';
  const result = await db.query(
    `INSERT INTO circle_members(patient_id, caregiver_id, relation, status) VALUES ($1,$2,$3,$4)
     ON CONFLICT(patient_id, caregiver_id) DO UPDATE SET status=EXCLUDED.status, relation=EXCLUDED.relation
     WHERE circle_members.status <> 'active' RETURNING status`, [circle.id, id, relation, requested]);
  if (result.rows[0]?.status === 'active') await activate(db, circle.id, id, relation);
}

export async function decide(db: PoolClient, patient: string, caregiver: string, approve: boolean) {
  const result = await db.query(
    `UPDATE circle_members SET status=$3 WHERE patient_id=$1 AND caregiver_id=$2
     AND (status='pending' OR (status='active' AND $3='removed')) RETURNING relation`,
    [patient, caregiver, approve ? 'active' : 'removed']);
  if (!result.rowCount) throw new CircleError('This request has already changed. Refresh your circle.', 409);
  if (approve) await activate(db, patient, caregiver, result.rows[0].relation);
  else await db.query('UPDATE people SET linked_user_id=NULL, updated_at=now() WHERE user_id=$1 AND linked_user_id=$2', [patient, caregiver]);
}

export async function saveProfile(db: PoolClient, id: string, p: Profile, input?: Join) {
  const row = (await db.query('SELECT role, setup, portrait_key, phone FROM users WHERE id=$1 FOR UPDATE', [id])).rows[0];
  if (!row.portrait_key) throw new CircleError('Add a clear profile photo to continue.');
  const first = row.setup !== 'complete';
  if (row.role && row.role !== p.role) throw new CircleError('This account already has a different role.', 409);
  if (p.role === 'caregiver' && first && !input) throw new CircleError('Enter the patient’s email or invitation.');
  if (p.role === 'patient' && input) throw new CircleError('A patient cannot join a caregiver invitation.');
  await db.query(`UPDATE users SET display_name=$2,birthday=$3,relation=$4,role=$5,care_type=$6,phone=$7,
    setup='complete',draft='{}' WHERE id=$1`, [id, p.name, p.birthday, p.relation, p.role, p.careType, p.phone]);
  if (p.role === 'patient') {
    if (first) await rotate(db, id, true);
  } else {
    if (!first) {
      await db.query(`UPDATE circle_members SET relation=$2 WHERE caregiver_id=$1 AND status <> 'removed'`, [id, p.relation]);
      await db.query(`UPDATE people SET name=$2,birthday=$3,relationship=$4,phone=$5,updated_at=now()
        WHERE linked_user_id=$1`, [id, p.name, p.birthday, p.relation, p.phone]);
    }
    if (input) await join(db, id, input, p.relation);
  }
}
