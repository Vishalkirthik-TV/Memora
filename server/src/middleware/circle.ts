import { pool } from '../db.js';
import { asyncHandler } from './asyncHandler.js';
import { z } from 'zod';

// Resolve the owner for every directory operation, never from an unverified client ID.
export const requireDirectory = asyncHandler(async (req, res, next) => {
  const user = req.authUser!;
  if (user.setup === 'started') {
    res.status(403).json({ error: 'Finish setting up your profile first.' });
    return;
  }
  const selected = req.get('X-Care-Circle');
  req.ownerId = user.id;
  if (user.setup === 'complete' && user.role === 'caregiver') {
    if (!z.string().uuid().safeParse(selected).success || !(await pool.query(
      `SELECT 1 FROM circle_members WHERE patient_id=$1 AND caregiver_id=$2 AND status='active'`,
      [selected, user.id])).rowCount) {
      res.status(403).json({ error: 'Choose an active Care Circle. Pending or removed members cannot access records.' });
      return;
    }
    if (req.method === 'DELETE' || req.baseUrl.toLowerCase() === '/api/mobile') {
      res.status(403).json({ error: 'Only the patient can delete records or sync the device library.' });
      return;
    }
    req.ownerId = selected!;
  } else if (selected && selected !== user.id) {
    res.status(403).json({ error: 'This circle is unavailable.' });
    return;
  }
  next();
});
