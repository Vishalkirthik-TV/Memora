import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { mergeSnapshot, type CloudSnapshot } from './cloudMerge';
import type { Entry } from '../../memory';

export interface CloudUser {
  setup?: 'legacy' | 'started' | 'complete';
  role?: 'patient' | 'caregiver' | null;
  id: string;
  email: string;
  displayName: string;
}

export interface LocalAccount {
  user: CloudUser;
  token: string;
}

export interface DeletedCloudEntry {
  kind: 'Person' | 'Memory';
  clientId?: string;
  remoteId?: string;
  photoUploaded?: boolean;
}

export interface SyncMetadata {
  ownerId?: string;
  consented: boolean;
  photoConsented?: boolean;
  syncedClientIds: string[];
  photoUploadedClientIds?: string[];
  photoSyncedClientIds?: string[];
  deleted: DeletedCloudEntry[];
  lastSyncedAt?: string;
}

const apiBaseUrl = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
const accountKey = 'memora.account.v1';
const sessionKey = 'memora.session.v1';
const syncMetadataKey = 'memora.cloud-sync.v1';

export class CloudError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'CloudError';
  }
}

function apiUrl(path: string) {
  if (!apiBaseUrl) {
    throw new CloudError('Set EXPO_PUBLIC_API_URL to your NeoMemory API address before connecting an account.', 0);
  }
  return `${apiBaseUrl}${path}`;
}

export async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new CloudError('Could not reach NeoMemory. Your on-device records are still available; try syncing again when online.', 0);
  }

  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload &&
      typeof payload.error === 'string'
      ? payload.error
      : 'The request could not be completed. Please try again.';
    throw new CloudError(message, response.status);
  }
  return payload as T;
}

export async function authenticate(
  mode: 'login' | 'register',
  values: { email: string; password: string },
): Promise<LocalAccount> {
  const result = await request<{ user: CloudUser; token: string }>(`/api/auth/mobile/${mode}`, undefined, {
    method: 'POST',
    body: JSON.stringify(mode === 'register'
      ? { ...values, cloudConsent: true }
      : { email: values.email, password: values.password }),
  });
  if (!result.token || !result.user?.id) throw new CloudError('The sign-in response was incomplete. Please try again.', 0);

  try {
    await SecureStore.setItemAsync(sessionKey, result.token);
    await AsyncStorage.setItem(accountKey, JSON.stringify(result.user));
  } catch {
    await SecureStore.deleteItemAsync(sessionKey).catch(() => {});
    throw new CloudError('Your account could not be saved securely on this device. Please try again.', 0);
  }
  return { user: result.user, token: result.token };
}

export async function saveAccountProfile(user: CloudUser) {
  await AsyncStorage.setItem(accountKey, JSON.stringify(user));
}

export async function loadLocalAccount(): Promise<LocalAccount | undefined> {
  const [userJson, token] = await Promise.all([
    AsyncStorage.getItem(accountKey),
    SecureStore.getItemAsync(sessionKey),
  ]);
  if (!userJson || !token) return undefined;
  const user: unknown = JSON.parse(userJson);
  if (!isCloudUser(user)) throw new Error('The saved account profile has an unexpected format.');
  return { user, token };
}

export async function signOut(account: LocalAccount): Promise<boolean> {
  let serverRevoked = true;
  try {
    await request<void>('/api/auth/logout', account.token, { method: 'POST' });
  } catch {
    serverRevoked = false;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(sessionKey),
    AsyncStorage.removeItem(accountKey),
  ]);
  return serverRevoked;
}

export async function readSyncMetadata(): Promise<SyncMetadata> {
  const saved = await AsyncStorage.getItem(syncMetadataKey);
  if (!saved) {
    return {
      consented: false,
      photoConsented: false,
      syncedClientIds: [],
      photoUploadedClientIds: [],
      photoSyncedClientIds: [],
      deleted: [],
    };
  }
  const value: unknown = JSON.parse(saved);
  if (!value || typeof value !== 'object') throw new Error('Saved sync settings have an unexpected format.');
  const record = value as Partial<SyncMetadata>;
  if (typeof record.consented !== 'boolean' || !Array.isArray(record.syncedClientIds) || !Array.isArray(record.deleted)) {
    throw new Error('Saved sync settings have an unexpected format.');
  }
  return {
    ownerId: typeof record.ownerId === 'string' ? record.ownerId : undefined,
    consented: record.consented,
    photoConsented: record.photoConsented === true,
    syncedClientIds: record.syncedClientIds.filter((id): id is string => typeof id === 'string'),
    photoUploadedClientIds: Array.isArray(record.photoUploadedClientIds)
      ? record.photoUploadedClientIds.filter((id): id is string => typeof id === 'string')
      : [],
    photoSyncedClientIds: Array.isArray(record.photoSyncedClientIds)
      ? record.photoSyncedClientIds.filter((id): id is string => typeof id === 'string')
      : [],
    deleted: record.deleted.filter(isDeletedCloudEntry),
    lastSyncedAt: typeof record.lastSyncedAt === 'string' ? record.lastSyncedAt : undefined,
  };
}

export function writeSyncMetadata(metadata: SyncMetadata) {
  return AsyncStorage.setItem(syncMetadataKey, JSON.stringify(metadata));
}

export async function synchronizeEntries(
  account: LocalAccount,
  entries: readonly Entry[],
  metadata: SyncMetadata,
  onPhotoUploaded?: (clientId: string) => Promise<void>,
): Promise<{ entries: Entry[]; metadata: SyncMetadata; message?: string }> {
  if (metadata.ownerId && metadata.ownerId !== account.user.id) throw new CloudError('Sign in with the original account.', 403);
  const syncedIds = new Set(metadata.syncedClientIds);
  const localPeople = entries.filter(entry => entry.kind === 'Person' && !entry.id.startsWith('cloud-person:'));
  const localMemories = entries.filter(entry => entry.kind === 'Memory' && !entry.id.startsWith('cloud-memory:'));
  const uploadedPhotoIds = new Set([
    ...(metadata.photoUploadedClientIds ?? []),
    ...(metadata.photoSyncedClientIds ?? []),
  ]);
  const syncedPhotoIds = new Set(metadata.photoSyncedClientIds ?? []);
  const photosUploadedThisSync = new Set<string>();

  if (metadata.photoConsented) {
    for (const entry of [...localPeople, ...localMemories]) {
      if (!entry.photo || syncedPhotoIds.has(entry.id)) continue;
      await uploadLocalPhoto(account, entry);
      uploadedPhotoIds.add(entry.id);
      photosUploadedThisSync.add(entry.id);
      await onPhotoUploaded?.(entry.id);
    }
  }

  const deletedClientIds = new Set(metadata.deleted.flatMap(item => item.clientId ? [item.clientId] : []));
  const peopleById = new Map(entries.filter(item => item.kind === 'Person').map(person => [person.id, person]));
  const personRef = (id?: string) => {
    const person = id && peopleById.get(id);
    if (!person) return undefined;
    if (person.cloudId) return 'cloud-person:' + person.cloudId;
    return person.id;
  };
  const result = await request<CloudSnapshot>(
    '/api/mobile/sync',
    account.token,
    {
      method: 'POST',
      body: JSON.stringify({
        people: localPeople
          .filter(entry => !syncedIds.has(entry.id) || photosUploadedThisSync.has(entry.id))
          .map(entry => ({
            clientId: entry.id,
            name: entry.title,
            phone: entry.phone,
            relationship: entry.detail.split('\n')[0],
            context: '',
            createdAt: entry.createdAt,
            hasPhoto: metadata.photoConsented && Boolean(entry.photo && uploadedPhotoIds.has(entry.id)),
          })),
        memories: localMemories
          .filter(entry => !syncedIds.has(entry.id) || photosUploadedThisSync.has(entry.id))
          .map(entry => ({
            clientId: entry.id,
            title: entry.title,
            personRef: personRef(entry.personId),
            triggerPhrase: entry.triggerPhrase,
            detail: entry.detail,
            createdAt: entry.createdAt,
            hasPhoto: metadata.photoConsented && Boolean(entry.photo && uploadedPhotoIds.has(entry.id)),
          })),
        deleted: metadata.deleted.map(item => ({
          ...item,
          photoUploaded: item.photoUploaded ?? false,
        })),
      }),
    },
  );

  const { merged, serverClientIds, matches, empty } = mergeSnapshot(entries, result, syncedIds);
  let photoErrors = 0;
  if (metadata.photoConsented) {
    const urls = new Map([...result.people, ...result.memories].map(row => [row.id, row.photoUrl]));
    for (const entry of merged) {
      const url = entry.cloudId && urls.get(entry.cloudId);
      if (!url || entry.photo || !url.startsWith('https://')) continue;
      try {
        const target = new File(Paths.document, 'shared-' + entry.cloudId + '.jpg');
        await File.downloadFileAsync(url, target, { idempotent: true });
        entry.photo = target.name;
        syncedPhotoIds.add(entry.id);
      } catch {
        photoErrors++;
      }
    }
  }

  const nextMetadata: SyncMetadata = {
    ...metadata,
    syncedClientIds: [...new Set([...metadata.syncedClientIds, ...serverClientIds])]
      .filter(id => !deletedClientIds.has(id)),
    photoUploadedClientIds: [...uploadedPhotoIds].filter(id => !deletedClientIds.has(id)),
    photoSyncedClientIds: [...new Set([...syncedPhotoIds, ...photosUploadedThisSync])]
      .filter(id => !deletedClientIds.has(id)),
    deleted: [],
    lastSyncedAt: new Date().toISOString(),
  };
  const message = photoErrors ? 'Text synced. Some photos could not be downloaded. Try syncing again.'
    : matches ? 'Matched existing people by phone number · ' + matches
    : empty && !metadata.deleted.length ? 'Nothing to sync yet.' : undefined;
  return { message, entries: merged.sort((a, b) => b.createdAt - a.createdAt), metadata: nextMetadata };
}

async function uploadLocalPhoto(account: LocalAccount, entry: Entry) {
  if (!entry.photo || (entry.kind !== 'Person' && entry.kind !== 'Memory')) return;
  const file = new File(Paths.document, entry.photo);
  if (!file.exists) throw new CloudError(`The saved photo for “${entry.title}” is missing from this phone.`, 0);

  const extension = entry.photo.toLowerCase().split('.').pop();
  const contentType = extension === 'png' ? 'image/png'
    : extension === 'webp' ? 'image/webp'
      : extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg'
        : undefined;
  if (!contentType) throw new CloudError(`The photo for “${entry.title}” is not a supported image format.`, 0);

  await request<void>('/api/mobile/photos', account.token, {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
      'X-Photo-Kind': entry.kind,
      'X-Photo-Client-Id': entry.id,
    },
    body: await file.bytes(),
  });
}

function isCloudUser(value: unknown): value is CloudUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as Record<string, unknown>;
  return typeof user.id === 'string' && typeof user.email === 'string' && typeof user.displayName === 'string';
}

function isDeletedCloudEntry(value: unknown): value is DeletedCloudEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (entry.kind === 'Person' || entry.kind === 'Memory')
    && (typeof entry.clientId === 'string' || typeof entry.remoteId === 'string')
    && (entry.photoUploaded === undefined || typeof entry.photoUploaded === 'boolean');
}
