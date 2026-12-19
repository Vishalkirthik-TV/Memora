import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireDirectory } from '../middleware/circle.js';
import { pool } from '../db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { attachPhotoUrls, deletePhoto } from '../storage/objectStorage.js';

const router = Router();
router.use(requireAuth, requireDirectory);

const memorySchema = z.object({
  title: z.string().trim().min(1, 'Give this memory a short title.').max(140),
  detail: z.string().trim().min(1, 'Add a detail to remember.').max(3000),
  triggerPhrase: z.string().trim().max(200).default(''),
  personId: z.string().uuid().nullable().default(null),
}).strict();

const memoryUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Give this memory a short title.').max(140).optional(),
  detail: z.string().trim().min(1, 'Add a detail to remember.').max(3000).optional(),
  triggerPhrase: z.string().trim().max(200).optional(),
  personId: z.string().uuid().nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Make at least one change.');

const idSchema = z.string().uuid();
const memorySelect = `SELECT memories.id, memories.title, memories.detail,
                             memories.trigger_phrase AS "triggerPhrase",
                             memories.person_id AS "personId",
                             people.name AS "personName",
                             memories.status, memories.source,
                             memories.created_at AS "createdAt",
                             memories.updated_at AS "updatedAt",
                             memories.photo_key AS "photoKey"
                      FROM memories
                      LEFT JOIN people
                        ON people.id = memories.person_id
                       AND people.user_id = memories.user_id`;

router.get('/', asyncHandler(async (request, response) => {
  const result = await pool.query<{ id: string; title: string; detail: string; triggerPhrase: string;
    personId: string | null; personName: string | null; status: 'approved' | 'pending';
    source: 'manual' | 'suggested'; createdAt: Date; updatedAt: Date; photoKey: string | null }>(
    `${memorySelect}
     WHERE memories.user_id = $1
     ORDER BY memories.created_at DESC`,
    [request.ownerId!],
  );
  response.json({ memories: await attachPhotoUrls(result.rows) });
}));

router.post('/', asyncHandler(async (request, response) => {
  const parsed = memorySchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the memory details.' });
    return;
  }

  const result = await pool.query(
    `INSERT INTO memories (id, user_id, person_id, title, detail, trigger_phrase, status, source)
     VALUES ($1, $2, $3, $4, $5, $6, 'approved', 'manual')
     RETURNING id, title, detail, trigger_phrase AS "triggerPhrase",
               person_id AS "personId", status, source,
               created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"`,
    [
      randomUUID(),
      request.ownerId!,
      parsed.data.personId,
      parsed.data.title,
      parsed.data.detail,
      parsed.data.triggerPhrase,
    ],
  );
  const memory = result.rows[0];
  if (!memory) throw new Error('The saved memory could not be loaded.');
  response.status(201).json({ memory: (await attachPhotoUrls([{ ...memory, personName: null }]))[0] });
}));

router.patch('/:id', asyncHandler(async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  const parsed = memoryUpdateSchema.safeParse(request.body);
  if (!id.success || !parsed.success) {
    response.status(400).json({ error: parsed.success ? 'Invalid memory id.' : parsed.error.issues[0]?.message ?? 'Check the memory details.' });
    return;
  }

  const result = await pool.query(
    `UPDATE memories
     SET title = COALESCE($3, title),
         detail = COALESCE($4, detail),
         trigger_phrase = COALESCE($5, trigger_phrase),
         person_id = CASE WHEN $6::boolean THEN $7::uuid ELSE person_id END,
         updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING id, title, detail, trigger_phrase AS "triggerPhrase",
               person_id AS "personId", status, source,
               created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"`,
    [
      id.data,
      request.ownerId!,
      parsed.data.title ?? null,
      parsed.data.detail ?? null,
      parsed.data.triggerPhrase ?? null,
      parsed.data.personId !== undefined,
      parsed.data.personId ?? null,
    ],
  );

  const memory = result.rows[0];
  if (!memory) {
    response.status(404).json({ error: 'This memory could not be found.' });
    return;
  }

  const personResult = memory.personId
    ? await pool.query<{ name: string }>(
      'SELECT name FROM people WHERE id = $1 AND user_id = $2',
      [memory.personId, request.ownerId!],
    )
    : undefined;
  response.json({
    memory: (await attachPhotoUrls([{ ...memory, personName: personResult?.rows[0]?.name ?? null }]))[0],
  });
}));

router.delete('/:id', asyncHandler(async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({ error: 'Invalid memory id.' });
    return;
  }

  const existing = await pool.query<{ photoKey: string | null }>(
    'SELECT photo_key AS "photoKey" FROM memories WHERE id = $1 AND user_id = $2',
    [id.data, request.ownerId!],
  );
  if (!existing.rows[0]) {
    response.status(404).json({ error: 'This memory could not be found.' });
    return;
  }
  if (existing.rows[0].photoKey) await deletePhoto(existing.rows[0].photoKey);

  const result = await pool.query(
    'DELETE FROM memories WHERE id = $1 AND user_id = $2 RETURNING id',
    [id.data, request.ownerId!],
  );
  if (!result.rowCount) {
    response.status(404).json({ error: 'This memory could not be found.' });
    return;
  }
  response.status(204).end();
}));

export default router;
