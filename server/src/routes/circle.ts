import express, { Router, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import sharp from 'sharp';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { uploadPhoto, createPhotoUrl, deletePhoto } from '../storage/objectStorage.js';
import { CircleError, decide, details, invite, join, resolveInvite, rotate, saveProfile, target, transaction } from '../circles.js';

const router = Router();
router.use(requireAuth);
const limit = rateLimit({ limit: 30, windowMs: 10 * 60_000, keyGenerator: req => req.authUser!.id,
  message: { error: 'Too many invitation requests. Try again in a few minutes.' } });

async function state(req: Request, res: Response) {
  const id = req.authUser!.id;
  const profile = (await pool.query(`SELECT id,setup,role,display_name AS name,to_char(birthday,'YYYY-MM-DD') AS birthday,
    relation,phone,care_type AS "careType",portrait_key AS key,draft FROM users WHERE id=$1`, [id])).rows[0];
  const { key, draft, ...person } = profile;
  const photoUrl = key ? await createPhotoUrl(key) : null;
  const owner = profile.role === 'patient' && profile.setup === 'complete';
  const members = (await pool.query(owner ?
    `SELECT m.caregiver_id AS id,u.display_name AS name,m.status,m.relation,u.care_type AS "careType",u.phone
     FROM circle_members m JOIN users u ON u.id=m.caregiver_id WHERE m.patient_id=$1 AND status<>'removed' ORDER BY joined_at` :
    `SELECT patient_id AS id, CASE WHEN status='active' THEN display_name ELSE 'Awaiting approval' END AS name,
     m.status,m.relation FROM circle_members m JOIN users u ON u.id=m.patient_id
     WHERE m.caregiver_id=$1 AND status<>'removed' ORDER BY joined_at`, [id])).rows;
  let invitation;
  if (owner) {
    const circle = (await pool.query('SELECT * FROM care_circles WHERE patient_id=$1', [id])).rows[0];
    const { code, link } = invite(circle.invite_seed);
    invitation = { code, link, paused: circle.paused, expiresAt: circle.expires_at };
  }
  res.set('Cache-Control', 'no-store').json({ profile: { ...person, photoUrl }, members, invitation, draft });
}
router.get('/', asyncHandler(state));
router.post('/preview', limit, asyncHandler(async (req, res) => {
  const input = target.safeParse(req.body);
  if (!input.success || 'email' in input.data) throw new CircleError('Check the invitation or enter the patient’s email.', 410);
  const circle = await resolveInvite(input.data);
  res.json({ name: circle!.name });
}));
router.post('/portrait', express.raw({ type: 'image/*', limit: '8mb' }), asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new CircleError('Please select a profile photo.');
  let bytes;
  try {
    const image = sharp(req.body, { limitInputPixels: 50_000_000 });
    const { format, width, height } = await image.metadata();
    if (!['jpeg','png','webp'].includes(format) || Math.min(width, height) < 160) throw new Error();
    bytes = await image.rotate().resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  } catch { throw new CircleError('Choose a clear JPG, PNG or WebP photo at least 160 pixels wide and tall.'); }
  const id = req.authUser!.id;
  const key = await uploadPhoto(id, 'Portrait', randomUUID(), 'image/jpeg', bytes);
  const previous = (await pool.query(`WITH old AS (SELECT portrait_key FROM users WHERE id=$1 FOR UPDATE)
    UPDATE users SET portrait_key=$2 FROM old WHERE id=$1 RETURNING old.portrait_key AS key`, [id, key])).rows[0]?.key;
  if (previous) await deletePhoto(previous).catch(() => console.warn('Old profile photo cleanup failed'));
  res.json({ photoUrl: await createPhotoUrl(key) });
}));
const draft = z.object({
  step: z.enum(['role','type','details','link','review']), role: z.enum(['patient','caregiver']),
  name: z.string().max(80), birthday: z.string().max(10), relation: z.string().max(80),
  phone: z.string().max(48), careType: z.string().max(50), destination: z.string().max(254),
}).strict();
router.post('/draft', asyncHandler(async (req, res) => {
  const data = draft.parse(req.body);
  await pool.query("UPDATE users SET draft=$2 WHERE id=$1 AND setup<>'complete'", [req.authUser!.id, data]);
  res.sendStatus(204);
}));
router.post('/confirm', limit, asyncHandler(async (req, res) => {
  const { profile, destination } = z.object({ profile: details, destination: target.optional() }).strict().parse(req.body);
  await transaction(db => saveProfile(db, req.authUser!.id, profile, destination));
  await state(req, res);
}));
router.post('/join', limit, asyncHandler(async (req, res) => {
  const input = target.parse(req.body);
  await transaction(async db => {
    const user = (await db.query("SELECT relation FROM users WHERE id=$1 AND role='caregiver' AND setup='complete' FOR UPDATE",
      [req.authUser!.id])).rows[0];
    if (!user) throw new CircleError('Finish your caregiver profile before joining.', 403);
    await join(db, req.authUser!.id, input, user.relation);
  });
  await state(req, res);
}));
router.post('/members', asyncHandler(async (req, res) => {
  const { id, approve } = z.object({ id: z.uuid(), approve: z.boolean() }).strict().parse(req.body);
  await transaction(db => decide(db, req.authUser!.id, id, approve));
  await state(req, res);
}));
router.post('/invite', asyncHandler(async (req, res) => {
  const { action } = z.object({ action: z.enum(['pause','resume','regenerate']) }).parse(req.body);
  await transaction(async db => {
    const id = req.authUser!.id;
    if (action === 'regenerate') return rotate(db, id);
    if (!(await db.query('UPDATE care_circles SET paused=$2 WHERE patient_id=$1', [id,action === 'pause'])).rowCount)
      throw new CircleError('Only a patient can change invitations.', 403);
  });
  await state(req, res);
}));
export default router;
