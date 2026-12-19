import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeSnapshot } from '../../src/features/cloudMerge';
import { normalizePhone } from '../../src/features/phone';
import type { Entry } from '../../memory';

const local: Entry = { id: 'phone', kind: 'Person', title: 'A', detail: 'Son', createdAt: 1, photo: 'mine.jpg' };
const createdAt = new Date().toISOString();
const person = { id: 'uuid', clientId: null, phone: '+12025550100', name: 'A', relationship: 'Son',
  context: 'Works nearby', birthday: null, conversationStarters: [], createdAt };
const memory = { id: 'memory', clientId: 'neo-fact', title: 'T', detail: 'D', personId: 'uuid', triggerPhrase: 'dog', createdAt };

test('an empty server snapshot leaves local data intact', () => {
  const result = mergeSnapshot([local], { people: [], memories: [], personLinks: {} }, new Set(['phone']));
  assert.equal(result.empty, true);
  assert.deepEqual(result.merged, [local]);
});

test('first sync matches a web person, preserves local media and links subsequent memories', () => {
  const first = mergeSnapshot([local], { people: [person], memories: [], personLinks: { phone: 'uuid' } }, new Set());
  assert.equal(first.matches, 1);
  const next = mergeSnapshot(first.merged, { people: [person], memories: [memory], personLinks: {} }, first.serverClientIds);
  assert.equal(next.merged.length, 2);
  assert.equal(next.merged[0].photo, 'mine.jpg');
  assert.equal(next.merged[1].personId, local.id);
  assert.equal(next.merged[1].triggerPhrase, 'dog');
});

test('new phone pulls extension people and memories using stable IDs', () => {
  const result = mergeSnapshot([], { people: [{ ...person, clientId: 'neo-a' }], memories: [memory], personLinks: {} }, new Set());
  assert.equal(result.merged[1].personId, 'neo-a');
  assert.equal(result.merged[0].cloudId, person.id);
});

test('normalize only international numbers', () => {
  assert.equal(normalizePhone('00 1 (202) 555-0100'), '+12025550100');
  assert.equal(normalizePhone('2025550100'), undefined);
  assert.equal(normalizePhone('abc'), undefined);
});
