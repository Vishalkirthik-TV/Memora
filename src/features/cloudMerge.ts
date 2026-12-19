import type { Entry } from '../../memory';

interface CloudPerson {
  isMember?: boolean;
  id: string;
  photoUrl?: string | null;
  clientId: string | null;
  name: string;
  phone: string | null;
  birthday: string | null;
  conversationStarters: string[];
  relationship: string;
  context: string;
  createdAt: string;
}

interface CloudMemory {
  personId: string | null;
  triggerPhrase: string;
  id: string;
  photoUrl?: string | null;
  clientId: string | null;
  title: string;
  detail: string;
  createdAt: string;
}

export interface CloudSnapshot {
  people: CloudPerson[];
  memories: CloudMemory[];
  personLinks: Record<string, string>;
}

export function mergeSnapshot(entries: readonly Entry[], result: CloudSnapshot, syncedIds: Set<string>) {
  if (!Array.isArray(result?.people) || !Array.isArray(result?.memories) || !result.personLinks) {
    throw new Error('Incomplete sync response. Your records are still on this phone.');
  }
  // Keep local IDs stable for photos, geofences and proximity links even when
  // the same phone was added on another device before the first sync.
  const localIds = new Map<string, string>();
  let matches = 0;
  for (const person of result.people) {
    const previous = entries.find(item => item.kind === 'Person' && (
      item.cloudId === person.id || item.id === person.clientId || result.personLinks[item.id] === person.id));
    if (previous && result.personLinks[previous.id] && previous.id !== person.clientId) matches++;
    localIds.set(person.id, previous?.id ?? person.clientId ?? 'cloud-person:' + person.id);
  }
  const remoteEntries = [
    ...result.people.map(person => ({
      id: localIds.get(person.id)!,
      cloudId: person.id,
      isMember: Boolean(person.isMember),
      phone: person.phone ?? undefined,
      birthday: person.birthday ?? undefined,
      conversationStarters: person.conversationStarters,
      kind: 'Person' as const,
      title: person.name,
      detail: [person.relationship, person.context].filter(Boolean).join('\n'),
      createdAt: parseCloudDate(person.createdAt),
    })),
    ...result.memories.map(memory => ({
      id: memory.clientId ?? `cloud-memory:${memory.id}`,
      kind: 'Memory' as const,
      title: memory.title,
      cloudId: memory.id,
      personId: memory.personId ? localIds.get(memory.personId) : undefined,
      triggerPhrase: memory.triggerPhrase,
      detail: memory.detail,
      createdAt: parseCloudDate(memory.createdAt),
    })),
  ];
  const remoteById = new Map(remoteEntries.map(entry => [entry.id, entry]));
  const serverClientIds = new Set(remoteEntries.filter(entry => !entry.id.startsWith('cloud-')).map(entry => entry.id));
  const merged = entries.flatMap(entry => {
    if (entry.kind !== 'Person' && entry.kind !== 'Memory') return [entry];
    const remote = remoteById.get(entry.id);
    if (remote) return [{ ...entry, ...remote }];
    if (!remoteEntries.length) return [entry];
    if (entry.id.startsWith(`cloud-${entry.kind.toLowerCase()}:`)) return [];
    if (syncedIds.has(entry.id)) return [];
    return [entry];
  });
  const mergedIds = new Set(merged.map(entry => entry.id));
  for (const entry of remoteEntries) {
    if (!mergedIds.has(entry.id)) merged.push(entry);
  }

  return { merged, serverClientIds, matches, empty: !remoteEntries.length };
}

function parseCloudDate(value: string) {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error('The server returned a record with an invalid date.');
  return parsed;
}
