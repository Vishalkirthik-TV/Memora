import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATABASE_URL ??= 'postgresql://test:test@localhost/neomemory';

const { hashSessionToken } = await import('./auth.js');

test('session tokens are stored as stable SHA-256 digests', () => {
  const firstHash = hashSessionToken('a-session-token');

  assert.equal(firstHash, hashSessionToken('a-session-token'));
  assert.notEqual(firstHash, hashSessionToken('a-different-token'));
  assert.match(firstHash, /^[a-f0-9]{64}$/);
});
