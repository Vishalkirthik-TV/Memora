import { randomUUID } from 'node:crypto';
import express, { Router } from 'express';
import { z } from 'zod';
import type { PoolClient } from 'pg';
import { pool } from '../db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import {
  assertPhotoExists,
  attachPhotoUrls,
  deletePhoto,
  isPhotoStorageConfigured,
  photoObjectKey,
  uploadPhoto,
} from '../storage/objectStorage.js';

const router = Router();
router.use(requireAuth);

const personSchema = z.object({
  clientId: z.string().trim().min(1).max(160),
  name: z.string().trim().min(1).max(100),
  relationship: z.string().trim().max(80).default(''),
  context: z.string().trim().max(1000).default(''),
  createdAt: z.number().int().positive(),
  hasPhoto: z.boolean().default(false),
}).strict();

const memorySchema = z.object({
  clientId: z.string().trim().min(1).max(160),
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
  people: z.array(personSchema).max(500).default([]),
  memories: z.array(memorySchema).max(500).default([]),
  deleted: z.array(deleteSchema).max(500).default([]),
}).strict();

async function syncRecords(client: PoolClient, userId: string, body: z.infer<typeof syncSchema>) {
  for (const item of body.people) {
    const photoKey = item.hasPhoto ? photoObjectKey(userId, 'Person', item.clientId) : null;
    await client.query(
      `INSERT INTO people (id, user_id, mobile_client_id, name, relationship, context, created_at, photo_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id, mobile_client_id)
       DO UPDATE SET name = EXCLUDED.name,
                     relationship = EXCLUDED.relationship,
                     context = EXCLUDED.context,
                     photo_key = COALESCE(EXCLUDED.photo_key, people.photo_key),
                     updated_at = now()`,
      [randomUUID(), userId, item.clientId, item.name, item.relationship, item.context,
        new Date(item.createdAt), photoKey],
    );
  }

  for (const item of body.memories) {
    const photoKey = item.hasPhoto ? photoObjectKey(userId, 'Memory', item.clientId) : null;
    await client.query(
      `INSERT INTO memories (id, user_id, mobile_client_id, title, detail, created_at, photo_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id, mobile_client_id)
       DO UPDATE SET title = EXCLUDED.title,
                     detail = EXCLUDED.detail,
                     photo_key = COALESCE(EXCLUDED.photo_key, memories.photo_key),
                     updated_at = now()`,
      [randomUUID(), userId, item.clientId, item.title, item.detail, new Date(item.createdAt), photoKey],
    );
  }

  for (const item of body.deleted) {
    const table = item.kind === 'Person' ? 'people' : 'memories';
    const condition = item.remoteId ? 'id = $2' : 'mobile_client_id = $2';
    const value = item.remoteId ?? item.clientId;
    const existing = await client.query<{ photoKey: string | null }>(
      `SELECT photo_key AS "photoKey" FROM ${table} WHERE user_id = $1 AND ${condition}`,
      [userId, value],
    );
    const key = existing.rows[0]?.photoKey ??
      (item.photoUploaded && item.clientId ? photoObjectKey(userId, item.kind, item.clientId) : null);
    if (key) await deletePhoto(key);
    await client.query(`DELETE FROM ${table} WHERE user_id = $1 AND ${condition}`, [userId, value]);
  }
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

router.post('/sync', asyncHandler(async (request, response) => {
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
  if (photoRecords.length && !isPhotoStorageConfigured()) {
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
    await syncRecords(client, request.authUser!.id, parsed.data);

    const [people, memories] = await Promise.all([
      client.query<{ id: string; clientId: string | null; name: string; relationship: string;
        context: string; createdAt: Date; updatedAt: Date; photoKey: string | null }>(
        `SELECT id, mobile_client_id AS "clientId", name, relationship, context,
                created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"
         FROM people WHERE user_id = $1 ORDER BY created_at ASC`,
        [request.authUser!.id],
      ),
      client.query<{ id: string; clientId: string | null; title: string; detail: string;
        triggerPhrase: string; personId: string | null; createdAt: Date; updatedAt: Date; photoKey: string | null }>(
        `SELECT id, mobile_client_id AS "clientId", title, detail,
                trigger_phrase AS "triggerPhrase", person_id AS "personId",
                created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"
         FROM memories WHERE user_id = $1 ORDER BY created_at ASC`,
        [request.authUser!.id],
      ),
    ]);

    await client.query('COMMIT');
    response.json({
      people: await attachPhotoUrls(people.rows),
      memories: await attachPhotoUrls(memories.rows),
    });
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Mobile sync rollback failed', rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}));

export default router;
