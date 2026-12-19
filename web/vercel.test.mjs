import { afterEach, test, vi } from 'vitest';
import assert from 'node:assert/strict';

afterEach(() => vi.unstubAllEnvs());

test('build the landing page and direct links without a linked backend', async () => {
  vi.stubEnv('API_ORIGIN', undefined);
  const { config } = await import('./vercel.mjs?standalone');
  assert.equal(config.buildCommand, 'npm run build');
  assert.deepEqual(config.rewrites.map(rule => rule.source), ['/auth', '/dashboard']);
});

test('forward the whole API path and serve the application on direct links', async () => {
  vi.stubEnv('API_ORIGIN', 'https://api.example.org/');
  const { config } = await import('./vercel.mjs?production');
  assert.deepEqual(config.rewrites, [
    { source: '/api/:path*', destination: 'https://api.example.org/api/:path*' },
    { source: '/auth', destination: '/index.html' },
    { source: '/dashboard', destination: '/index.html' },
  ]);
});

test('reject insecure URLs and paths before building', async () => {
  for (const invalid of ['http://localhost:4000', 'https://example.org/api', 'https://a:b@example.org']) {
    vi.stubEnv('API_ORIGIN', invalid);
    await assert.rejects(import('./vercel.mjs?' + encodeURIComponent(invalid)), /API_ORIGIN/);
  }
});
