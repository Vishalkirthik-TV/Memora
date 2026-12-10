import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const personSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100),
  relationship: z.string().trim().min(1, 'Add how you know this person.').max(80),
  context: z.string().trim().max(1000).default(''),
}).strict();

const personUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100).optional(),
  relationship: z.string().trim().min(1, 'Add how you know this person.').max(80).optional(),
  context: z.string().trim().max(1000).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Make at least one change.');

const idSchema = z.string().uuid();

router.get('/', asyncHandler(async (request, response) => {
  const result = await pool.query(
    `SELECT id, name, relationship, context,
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM people
     WHERE user_id = $1
     ORDER BY name ASC`,
    [request.authUser!.id],
  );
  response.json({ people: result.rows });
}));

router.post('/', asyncHandler(async (request, response) => {
  const parsed = personSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the person details.' });
    return;
  }

  const result = await pool.query(
    `INSERT INTO people (id, user_id, name, relationship, context)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, relationship, context,
               created_at AS "createdAt", updated_at AS "updatedAt"`,
    [randomUUID(), request.authUser!.id, parsed.data.name, parsed.data.relationship, parsed.data.context],
  );
  response.status(201).json({ person: result.rows[0] });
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
         updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING id, name, relationship, context,
               created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      id.data,
      request.authUser!.id,
      parsed.data.name ?? null,
      parsed.data.relationship ?? null,
      parsed.data.context ?? null,
    ],
  );

  if (!result.rows[0]) {
    response.status(404).json({ error: 'This person could not be found.' });
    return;
  }
  response.json({ person: result.rows[0] });
}));

router.delete('/:id', asyncHandler(async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({ error: 'Invalid person id.' });
    return;
  }

  const result = await pool.query(
    'DELETE FROM people WHERE id = $1 AND user_id = $2 RETURNING id',
    [id.data, request.authUser!.id],
  );
  if (!result.rowCount) {
    response.status(404).json({ error: 'This person could not be found.' });
    return;
  }
  response.status(204).end();
}));

export default router;
