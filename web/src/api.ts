import type { Memory, MemoryInput, Person, PersonInput, User } from './types';

let activeCircle: string | undefined;
export function selectCircle(id?: string) { activeCircle = id; }
const apiBaseUrl = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(activeCircle && /^\/api\/(people|memories)/.test(path) ? { 'X-Care-Circle': activeCircle } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Could not reach NeoMemory. Check that the server is running.', 0);
  }

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload &&
      typeof payload.error === 'string'
      ? payload.error
      : 'The request could not be completed. Please try again.';
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export const authApi = {
  me: () => apiRequest<{ user: User }>('/api/auth/me'),
  login: (email: string, password: string) =>
    apiRequest<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, password: string) =>
    apiRequest<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, cloudConsent: true }),
    }),
  logout: () => apiRequest<void>('/api/auth/logout', { method: 'POST' }),
};

export const peopleApi = {
  list: () => apiRequest<{ people: Person[] }>('/api/people'),
  create: (person: PersonInput) =>
    apiRequest<{ person: Person }>('/api/people', {
      method: 'POST',
      body: JSON.stringify(person),
    }),
  update: (id: string, person: Partial<PersonInput>) =>
    apiRequest<{ person: Person }>(`/api/people/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(person),
    }),
  remove: (id: string) => apiRequest<void>(`/api/people/${id}`, { method: 'DELETE' }),
};

export const memoriesApi = {
  list: () => apiRequest<{ memories: Memory[] }>('/api/memories'),
  create: (memory: MemoryInput) =>
    apiRequest<{ memory: Memory }>('/api/memories', {
      method: 'POST',
      body: JSON.stringify(memory),
    }),
  update: (id: string, memory: Partial<MemoryInput>) =>
    apiRequest<{ memory: Memory }>(`/api/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(memory),
    }),
  remove: (id: string) => apiRequest<void>(`/api/memories/${id}`, { method: 'DELETE' }),
};
