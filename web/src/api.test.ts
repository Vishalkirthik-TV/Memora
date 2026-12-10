import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './api';

describe('apiRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('includes cookies and surfaces API error messages', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Please sign in to continue.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      message: 'Please sign in to continue.',
      status: 401,
    } satisfies Partial<ApiError>);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('uses a clear message when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(apiRequest('/api/people')).rejects.toThrow(
      'Could not reach NeoMemory. Check that the server is running.',
    );
  });
});
