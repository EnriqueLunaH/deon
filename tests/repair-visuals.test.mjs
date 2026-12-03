import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadModules } from './helpers.mjs';

const { RepairVisualManager, AdaptiveDifficultyManager, JsonStorage } = await loadModules(
  '/src/game/repair-visuals.ts', '/src/game/adaptive-difficulty.ts', '/src/game/storage.ts');

test('repair visual state persists across save/load', () => {
  const storage = new JsonStorage();
  const manager = new RepairVisualManager(storage);
  manager.setState('lamp', 'broken');
  assert.equal(manager.getState('lamp').state, 'broken');

  const manager2 = new RepairVisualManager(storage);
  assert.equal(manager2.getState('lamp').state, 'broken');
});

test('adaptive difficulty tracks failures per repair kind', () => {
  const storage = new JsonStorage();
  const manager = new AdaptiveDifficultyManager(storage);
  assert.equal(manager.getFailureCount('lamp'), 0);
  assert.equal(manager.recordFailure('lamp'), 1);
  assert.equal(manager.recordFailure('lamp'), 2);
  assert.equal(manager.getFailureCount('lamp'), 2);
  assert.equal(manager.shouldShowHint('lamp'), true);
  assert.equal(manager.shouldShowSchematic('lamp'), true);
  assert.equal(manager.shouldShowGhost('lamp'), false);
  manager.resetFailures('lamp');
  assert.equal(manager.getFailureCount('lamp'), 0);
  assert.equal(manager.shouldShowHint('lamp'), false);
});

test('adaptive difficulty escalates to ghost after 3 failures', () => {
  const storage = new JsonStorage();
  const manager = new AdaptiveDifficultyManager(storage);
  manager.recordFailure('fan');
  manager.recordFailure('fan');
  manager.recordFailure('fan');
  assert.equal(manager.shouldShowGhost('fan'), true);
});
