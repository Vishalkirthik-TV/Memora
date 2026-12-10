import { describe, expect, it } from 'vitest';
import { activityCatalog, promptRounds } from './catalog';
import { moveCharm } from './HandsOnGames';
import { readActivityHistory, writeActivityHistory } from './history';

function memoryStorage(initial?: string) {
  let value = initial ?? null;
  return {
    getItem: (_key: string) => value,
    setItem: (_key: string, next: string) => { value = next; },
  };
}

describe('activity catalog', () => {
  it('includes all 13 mobile activities exactly once', () => {
    expect(activityCatalog).toHaveLength(13);
    expect(new Set(activityCatalog.map(activity => activity.id)).size).toBe(13);
    expect(activityCatalog.filter(activity => activity.category === 'Games')).toHaveLength(8);
    expect(activityCatalog.filter(activity => activity.category === 'Quick prompts')).toHaveLength(3);
    expect(activityCatalog.filter(activity => activity.category === 'Calm moments')).toHaveLength(2);
  });

  it('keeps every prompt answer among its available choices', () => {
    for (const rounds of Object.values(promptRounds)) {
      for (const round of rounds) {
        expect(round.options).toContain(round.answer);
      }
    }
  });
});

describe('activity history', () => {
  it('stores recent completion names and timestamps without scores', () => {
    const storage = memoryStorage();
    const history = [{ activityId: 'garden-pairs' as const, completedAt: '2026-12-10T12:00:00.000Z' }];

    writeActivityHistory(history, storage);

    expect(readActivityHistory(storage)).toEqual(history);
    expect(storage.getItem('neomemory.activity-history.v1')).not.toContain('score');
  });

  it('reports malformed stored data instead of silently resetting it', () => {
    expect(() => readActivityHistory(memoryStorage('{broken'))).toThrow();
  });
});

describe('charm stack moves', () => {
  it('moves only the top charm and leaves the previous board unchanged', () => {
    const board = [[1], [2, 3], []];

    expect(moveCharm(board, 1, 2)).toEqual([[1], [2], [3]]);
    expect(board).toEqual([[1], [2, 3], []]);
  });

  it('does not allow empty, same-shelf, or full-shelf moves', () => {
    expect(moveCharm([[1], [], []], 1, 2)).toBeNull();
    expect(moveCharm([[1], [2], []], 0, 0)).toBeNull();
    expect(moveCharm([[1], [2, 3, 4], []], 0, 1)).toBeNull();
  });
});

