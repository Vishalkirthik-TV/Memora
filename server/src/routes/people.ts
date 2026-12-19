import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { phoneSchema } from '../phone.js';
import { requireDirectory } from '../middleware/circle.js';
import { pool } from '../db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { attachPhotoUrls, deletePhoto } from '../storage/objectStorage.js';

const router = Router();
router.use(requireAuth, requireDirectory);

const personSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().min(1, 'Enter a name.').max(100),
  relationship: z.string().trim().min(1, 'Add how you know this person.').max(80),
  context: z.string().trim().max(1000).default(''),
}).strict();

const personUpdateSchema = z.object({
  phone: phoneSchema.optional(),
  name: z.string().trim().min(1, 'Enter a name.').max(100).optional(),
  relationship: z.string().trim().min(1, 'Add how you know this person.').max(80).optional(),
  context: z.string().trim().max(1000).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Make at least one change.');

const idSchema = z.string().uuid();

router.get('/', asyncHandler(async (request, response) => {
  const result = await pool.query<{ id: string; name: string; relationship: string; context: string;
    createdAt: Date; updatedAt: Date; photoKey: string | null }>(
    `SELECT id, name, relationship, context, phone, birthday, conversation_starters AS "conversationStarters",
            created_at AS "createdAt", updated_at AS "updatedAt",
            linked_user_id IS NOT NULL AS "isMember", COALESCE((SELECT portrait_key FROM users WHERE id=people.linked_user_id),photo_key) AS "photoKey"
     FROM people
     WHERE user_id = $1
     ORDER BY name ASC`,
    [request.ownerId!],
  );
  response.json({ people: await attachPhotoUrls(result.rows) });
}));

router.post('/', asyncHandler(async (request, response) => {
  const parsed = personSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the person details.' });
    return;
  }

  const result = await pool.query(
    `INSERT INTO people (id, user_id, name, relationship, context, phone)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, relationship, context, phone, birthday, conversation_starters AS "conversationStarters",
                created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"`,
    [randomUUID(), request.ownerId!, parsed.data.name, parsed.data.relationship, parsed.data.context, parsed.data.phone],
  );
  const person = result.rows[0];
  if (!person) throw new Error('The saved person could not be loaded.');
  response.status(201).json({ person: (await attachPhotoUrls([person]))[0] });
}));

router.patch('/:id', asyncHandler(async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  const parsed = personUpdateSchema.safeParse(request.body);
  if (!id.success || !parsed.success) {
    response.status(400).json({ error: parsed.success ? 'Invalid person id.' : parsed.error.issues[0]?.message ?? 'Check the person details.' });
    return;
  }

  const result = await pool.query(
    `UPDATE people
     SET name = COALESCE($3, name),
         relationship = COALESCE($4, relationship),
         context = COALESCE($5, context),
         phone = COALESCE($6, phone),
         updated_at = now()
     WHERE id = $1 AND user_id = $2 AND linked_user_id IS NULL
     RETURNING id, name, relationship, context, phone, birthday, conversation_starters AS "conversationStarters",
               created_at AS "createdAt", updated_at AS "updatedAt", photo_key AS "photoKey"`,
    [
      id.data,
      request.ownerId!,
      parsed.data.name ?? null,
      parsed.data.relationship ?? null,
      parsed.data.context ?? null,
      parsed.data.phone ?? null,
    ],
  );

  if (!result.rows[0]) {
    response.status(404).json({ error: 'This person is unavailable or managed through Care Circle settings.' });
    return;
  }
  const person = result.rows[0];
  if (!person) throw new Error('The updated person could not be loaded.');
  response.json({ person: (await attachPhotoUrls([person]))[0] });
}));

router.delete('/:id', asyncHandler(async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({ error: 'Invalid person id.' });
    return;
  }

  const existing = await pool.query<{ photoKey: string | null }>(
    'SELECT photo_key AS "photoKey" FROM people WHERE id = $1 AND user_id = $2 AND linked_user_id IS NULL',
    [id.data, request.ownerId!],
  );
  if (!existing.rows[0]) {
    response.status(404).json({ error: 'This person is unavailable or managed through Care Circle settings.' });
    return;
  }
  if (existing.rows[0].photoKey) await deletePhoto(existing.rows[0].photoKey);

  const result = await pool.query(
    'DELETE FROM people WHERE id = $1 AND user_id = $2 AND linked_user_id IS NULL RETURNING id',
    [id.data, request.ownerId!],
  );
  if (!result.rowCount) {
    response.status(404).json({ error: 'This person is unavailable or managed through Care Circle settings.' });
    return;
  }
  response.status(204).end();
}));

export default router;
