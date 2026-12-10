import type { ActivityKind } from './catalog';

export interface ActivityCompletion {
  activityId: ActivityKind;
  completedAt: string;
}

const storageKey = 'neomemory.activity-history.v1';

export function readActivityHistory(storage: Pick<Storage, 'getItem'>): ActivityCompletion[] {
  const saved = storage.getItem(storageKey);
  if (saved === null) return [];

  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed)) {
    throw new Error('Saved activity history has an unexpected format.');
  }

  return parsed.filter(isActivityCompletion).slice(0, 100);
}

export function writeActivityHistory(
  history: readonly ActivityCompletion[],
  storage: Pick<Storage, 'setItem'>,
) {
  storage.setItem(storageKey, JSON.stringify(history.slice(0, 100)));
}

function isActivityCompletion(value: unknown): value is ActivityCompletion {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.activityId === 'string'
    && activityIds.has(item.activityId)
    && typeof item.completedAt === 'string'
    && Number.isFinite(Date.parse(item.completedAt));
}

const activityIds = new Set<string>([
  'look-again', 'pick-category', 'put-in-order', 'garden-pairs', 'lantern-trail',
  'picnic-baskets', 'firefly-glade', 'mosaic-workshop', 'charm-stacks',
  'photo-recall', 'lantern-details', 'quiet-pause', 'gentle-movement',
]);
