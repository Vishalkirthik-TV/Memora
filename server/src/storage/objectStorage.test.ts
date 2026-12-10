import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATABASE_URL ??= 'postgresql://test:test@localhost/neomemory';
const { PhotoStorageError, photoObjectKey, validatePhoto } = await import('./objectStorage.js');

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('photo object keys are scoped to a user and record kind', () => {
  assert.equal(photoObjectKey('user-123', 'Person', 'entry-456'), 'users/user-123/person/entry-456');
  assert.throws(() => photoObjectKey('user-123', 'Memory', '../other-user'), PhotoStorageError);
});

test('photo validation checks supported content types and image signatures', () => {
  assert.doesNotThrow(() => validatePhoto('image/png', pngSignature));
  assert.throws(() => validatePhoto('image/svg+xml', Buffer.from('<svg/>')), PhotoStorageError);
  assert.throws(() => validatePhoto('image/png', Buffer.from('not a PNG')), PhotoStorageError);
});

test('photo validation enforces the upload size limit', () => {
  assert.throws(
    () => validatePhoto('image/png', Buffer.alloc(8 * 1024 * 1024 + 1)),
    (error: unknown) => error instanceof PhotoStorageError && error.status === 413,
  );
});
