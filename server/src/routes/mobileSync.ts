import { createHash, randomUUID } from 'node:crypto';
import express, { Router } from 'express';
import { z } from 'zod';
import type { PoolClient } from 'pg';
import { phoneSchema } from '../phone.js';
import { requireDirectory } from '../middleware/circle.js';
import { pool } from '../db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth, requirePatientSync } from '../middleware/auth.js';
import {
  assertPhotoExists,
  attachPhotoUrls,
  deletePhoto,
  createPhotoUrl,
  isPhotoStorageConfigured,
  photoObjectKey,
  uploadPhoto,
} from '../storage/objectStorage.js';

export const extensionRouter = Router();
const router = Router();
router.use(requireAuth, requireDirectory);

const personSchema = z.object({
  clientId: z.string().trim().min(1).max(160),
  phone: phoneSchema.optional(),
  birthday: z.string().regex(/^(?:\d{4}-)?\d{2}-\d{2}$/).nullable().optional(),
  conversationStarters: z.array(z.string().trim().max(500)).max(50).optional(),
  name: z.string().trim().min(1).max(100),
  relationship: z.string().trim().max(80).default(''),
  context: z.string().trim().max(1000).default(''),
  createdAt: z.number().int().positive(),
  hasPhoto: z.boolean().default(false),
}).strict();

const memorySchema = z.object({
  clientId: z.string().trim().min(1).max(160),
  personRef: z.string().min(1).max(160).optional(),
  triggerPhrase: z.string().trim().max(200).default(''),
  title: z.string().trim().min(1).max(140),
  detail: z.string().trim().max(3000).default(''),
  createdAt: z.number().int().positive(),
  hasPhoto: z.boolean().default(false),
}).strict();

const deleteSchema = z.object({
  kind: z.enum(['Person', 'Memory']),
  clientId: z.string().trim().min(1).max(160).optional(),
  remoteId: z.string().uuid().optional(),
  photoUploaded: z.boolean().default(false),
}).strict().refine(value => Boolean(value.clientId || value.remoteId), 'Provide a record id.');

const syncSchema = z.object({
  // Only explicitly selected, sanitized display photos. Enrollment photos never arrive here.
  memoryPhotos: z.array(z.object({
    clientId: z.string().regex(/^neo-[a-f0-9-]{36}$/),
    jpeg: z.string().base64().max(3500000),
  }).strict()).max(50).default([]),
  people: z.array(personSchema).max(500).default([]),
  memories: z.array(memorySchema).max(500).default([]),
  profileChanges: z.array(z.object({
    id: z.string().uuid(),
    phone: phoneSchema.optional(),
    previousPhone: phoneSchema.nullable(),
    birthday: z.string().regex(/^(?:\d{4}-)?\d{2}-\d{2}$/).nullable().optional(),
    previousBirthday: z.string().nullable(),
  }).strict()).max(500).default([]),
  deleted: z.array(deleteSchema).max(500).default([]),
}).strict();

class SyncConflict extends Error {}

async function syncRecords(client: PoolClient, userId: string, body: z.infer<typeof syncSchema>) {
  // Serialize retries on this account. Empty requests only read the snapshot.
  const links = new Map<string, string>();
  if (body.people.length || body.memories.length || body.profileChanges.length || body.deleted.length) {
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
  }
  for (const change of body.profileChanges) {
    const updated = await client.query(
      `UPDATE people SET phone = COALESCE($3, phone),
                         birthday = CASE WHEN $4 THEN $5 ELSE birthday END, updated_at = now()
       WHERE user_id = $1 AND id = $2 AND linked_user_id IS NULL
         AND ($3::text IS NULL OR phone IS NOT DISTINCT FROM $6 OR phone = $3)
         AND (NOT $4 OR birthday IS NOT DISTINCT FROM $7 OR birthday IS NOT DISTINCT FROM $5)`,
      [userId, change.id, change.phone, change.birthday !== undefined, change.birthday,
        change.previousPhone, change.previousBirthday],
    );
    if (!updated.rowCount) throw new SyncConflict('This profile changed online. Check its phone number and birthday before retrying.');
  }
  for (const item of body.people) {
    const photoKey = item.hasPhoto ? photoObjectKey(userId, 'Person', item.clientId) : null;
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO people (id, user_id, mobile_client_id, name, relationship, context, created_at,
                           photo_key, phone, birthday, conversation_starters)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT DO NOTHING RETURNING id`,
      [randomUUID(), userId, item.clientId, item.name, item.relationship, item.context,
        new Date(item.createdAt), photoKey, item.phone, item.birthday, JSON.stringify(item.conversationStarters ?? [])],
    );
    let id = inserted.rows[0]?.id;
    if (!id) {
      // The same phone may already belong to a web-created person. Never replace
      // their name, context or existing photo on a retry or a second device.
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM people WHERE user_id = $1 AND (mobile_client_id = $2 OR phone = $3) FOR UPDATE`,
        [userId, item.clientId, item.phone]);
      if (existing.rows.length !== 1) throw new SyncConflict('This phone belongs to a different person. Check People before retrying.');
      id = existing.rows[0]!.id;
      await client.query(
        `UPDATE people SET photo_key = COALESCE(photo_key, $3),
            birthday = COALESCE(birthday, $4), phone = COALESCE(phone, $5),
            conversation_starters = CASE WHEN conversation_starters = '[]' THEN $6 ELSE conversation_starters END,
            updated_at = now()
         WHERE user_id = $1 AND id = $2 AND (
           (photo_key IS NULL AND $3::text IS NOT NULL) OR (birthday IS NULL AND $4::text IS NOT NULL) OR
           (phone IS NULL AND $5::text IS NOT NULL) OR (conversation_starters = '[]' AND $6::jsonb <> '[]'))`,
        [userId, id, photoKey, item.birthday, item.phone, JSON.stringify(item.conversationStarters ?? [])]);
    }
    links.set(item.clientId, id);
  }

  for (const item of body.memories) {
    const photoKey = item.hasPhoto ? photoObjectKey(userId, 'Memory', item.clientId) : null;
    let personId = item.personRef && links.get(item.personRef);
    if (item.personRef && !personId) {
      const person = await client.query<{ id: string }>(
        `SELECT id FROM people WHERE user_id = $1 AND (mobile_client_id = $2 OR 'cloud-person:' || id::text = $2)`,
        [userId, item.personRef]);
      personId = person.rows[0]?.id;
      if (!personId) throw new SyncConflict('The linked person is unavailable. Refresh People and check the memory.');
    }
    await client.query(
      `INSERT INTO memories (id, user_id, mobile_client_id, title, detail, created_at, photo_key, person_id, trigger_phrase)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (user_id, mobile_client_id) DO UPDATE
       SET photo_key = EXCLUDED.photo_key, updated_at = now()
       WHERE memories.photo_key IS NULL AND EXCLUDED.photo_key IS NOT NULL`,
      [randomUUID(), userId, item.clientId, item.title, item.detail, new Date(item.createdAt), photoKey,
        personId, item.triggerPhrase],
    );
  }

  for (const item of body.deleted) {
    const table = item.kind === 'Person' ? 'people' : 'memories';
    const condition = item.remoteId ? 'id = $2' : 'mobile_client_id = $2';
    const value = item.remoteId ?? item.clientId;
    if (item.kind === 'Person' && (await client.query(
      `SELECT 1 FROM people WHERE user_id=$1 AND ${condition} AND linked_user_id IS NOT NULL`,
      [userId, value])).rowCount) continue; // An offline deletion may predate approval. Restore the member from this snapshot.
    const existing = await client.query<{ photoKey: string | null }>(
      `SELECT photo_key AS "photoKey" FROM ${table} WHERE user_id = $1 AND ${condition}`,
      [userId, value],
    );
    const key = existing.rows[0]?.photoKey ??
      (item.photoUploaded && item.clientId ? photoObjectKey(userId, item.kind, item.clientId) : null);
    if (key) await deletePhoto(key);
    await client.query(`DELETE FROM ${table} WHERE user_id = $1 AND ${condition}`, [userId, value]);
  }
  return Object.fromEntries(links);
}

router.post('/photos', express.raw({ type: 'image/*', limit: '8mb' }), asyncHandler(async (request, response) => {
  if (!isPhotoStorageConfigured()) {
    response.status(503).json({ error: 'Private photo storage is not configured on the server.' });
    return;
  }
  const kind = request.get('x-photo-kind');
  const clientId = request.get('x-photo-client-id');
  const contentType = request.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  const body = request.body;

  if ((kind !== 'Person' && kind !== 'Memory') || !clientId || !contentType || !Buffer.isBuffer(body)) {
    response.status(400).json({ error: 'Provide a person or memory photo to upload.' });
    return;
  }

  await uploadPhoto(request.authUser!.id, kind, clientId, contentType, body);
  response.status(204).end();
}));

const sync = asyncHandler(async (request, response) => {
  if (request.baseUrl.toLowerCase() === '/api/extension' && request.body?.deleted?.length) {
    response.status(400).json({ error: 'The call companion cannot delete cloud records.' });
    return;
  }
  const parsed = syncSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the records to sync.' });
    return;
  }

  const photoRecords = [
    ...parsed.data.people.filter(item => item.hasPhoto).map(item =>
      ({ kind: 'Person' as const, clientId: item.clientId })),
    ...parsed.data.memories.filter(item => item.hasPhoto).map(item =>
      ({ kind: 'Memory' as const, clientId: item.clientId })),
  ];
  if (parsed.data.memoryPhotos.length && request.baseUrl !== '/api/extension') {
    response.status(400).json({ error: 'Use the mobile photo upload endpoint.' });
    return;
  }
  if ((photoRecords.length || parsed.data.memoryPhotos.length) && !isPhotoStorageConfigured()) {
    response.status(503).json({ error: 'Private photo storage is not configured on the server.' });
    return;
  }
  for (const item of photoRecords) {
    const key = photoObjectKey(request.authUser!.id, item.kind, item.clientId);
    try {
      await assertPhotoExists(key);
    } catch (error) {
      if (typeof error === 'object' && error !== null && '$metadata' in error &&
        typeof error.$metadata === 'object' && error.$metadata !== null &&
        'httpStatusCode' in error.$metadata && error.$metadata.httpStatusCode === 404) {
        response.status(400).json({ error: 'A photo upload is missing. Please try syncing again.' });
        return;
      }
      throw error;
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const personLinks = await syncRecords(client, request.authUser!.id, parsed.data);

    let uploadedPhotos = 0;
    for (const photo of parsed.data.memoryPhotos) {
      const row = await client.query(
        `SELECT id FROM memories WHERE user_id = $1 AND mobile_client_id = $2
         AND status = 'approved' AND photo_key IS NULL FOR UPDATE`, [request.authUser!.id, photo.clientId]);
      if (row.rowCount) {
        const key = await uploadPhoto(request.authUser!.id, 'Memory', photo.clientId, 'image/jpeg', Buffer.from(photo.jpeg, 'base64'));
        await client.query('UPDATE memories SET photo_key=$1, updated_at=now() WHERE id=$2 AND user_id=$3',
          [key, row.rows[0].id, request.authUser!.id]);
        uploadedPhotos++;
      }
    }
    const [people, memories] = await Promise.all([
      client.query<{ id: string; clientId: string | null; name: string; relationship: string;
        context: string; createdAt: Date; updatedAt: Date; photoKey: string | null }>(
        `SELECT id, mobile_client_id AS "clientId", name, relationship, context, phone, birthday, conversation_starters AS "conversationStarters",
                created_at AS "createdAt", updated_at AS "updatedAt",
                linked_user_id IS NOT NULL AS "isMember", COALESCE((SELECT portrait_key FROM users WHERE id=people.linked_user_id),photo_key) AS "photoKey"
         FROM people WHERE user_id = $1 ORDER BY created_at ASC`,
        [request.authUser!.id],
      ),
      client.query<{ id: string; clientId: string | null; title: string; detail: string;
        triggerPhrase: string; personId: string | null; createdAt: Date; updatedAt: Date; photoKey: string | null }>(
        `SELECT id, mobile_client_id AS "clientId", title, detail,
                trigger_phrase AS "triggerPhrase", person_id AS "personId",
                created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"
         FROM memories WHERE user_id = $1 AND status = 'approved' ORDER BY created_at ASC`,
        [request.authUser!.id],
      ),
    ]);

    const self = request.baseUrl === '/api/extension' ? (await client.query(
      "SELECT id,display_name AS name,relation,portrait_key AS key,to_char(birthday,'YYYY-MM-DD') AS birthday FROM users WHERE id=$1 AND setup='complete' AND role='patient'",
      [request.authUser!.id])).rows[0] : undefined;
    await client.query('COMMIT');
    response.json({
      ...(self && { patient: { id: self.id, name: self.name, relationship: self.relation, birthday: self.birthday,
        portraitRevision: createHash('sha256').update(self.key).digest('hex'),
        photoUrl: await createPhotoUrl(self.key) } }),
      personLinks,
      ...(parsed.data.memoryPhotos.length && { uploadedPhotos }),
      people: await attachPhotoUrls(people.rows.map(p => ({
        ...p, portraitRevision: p.photoKey?.includes('/portrait/') ? createHash('sha256').update(p.photoKey).digest('hex') : undefined,
      }))),
      memories: await attachPhotoUrls(memories.rows),
    });
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Mobile sync rollback failed', rollbackError);
    }
    if (error instanceof SyncConflict) {
      response.status(409).json({ error: error.message });
      return;
    }
    throw error;
  } finally {
    client.release();
  }
});

router.post('/sync', sync);
extensionRouter.post('/sync', requirePatientSync, sync);

export default router;
