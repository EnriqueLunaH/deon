import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { createAutosave, autosaveIntervalMs, restoreWorkbench, encodeWorkbench, Breadboard, breadboardLayouts, createDemoBoard } =
  await loadModules('/src/game/workbench-save.ts', '/src/game/breadboard.ts', '/src/game/demo-circuit.ts');

function fakeTimers() {
  let callback;
  return {
    setInterval(fn, ms) { assert.equal(ms, autosaveIntervalMs); callback = fn; return 1; },
    clearInterval() { callback = undefined; },
    tick() { callback?.(); },
  };
}

// Property 8: State Persistence Auto-Save Interval (requirements 12.1, 12.4).
test('autosave writes once per interval while dirty and never while clean', () => {
  fc.assert(fc.property(fc.array(fc.boolean(), { maxLength: 40 }), changes => {
    const timers = fakeTimers();
    const records = [];
    const autosave = createAutosave(() => {
      records.push({ savedAt: Date.now() });
      return true;
    }, timers);
    let expected = 0;
    for (const changed of changes) {
      if (changed) autosave.markDirty();
      timers.tick();
      if (changed) expected++;
    }
    assert.equal(records.length, expected);
    assert.ok(records.every(record => typeof record.savedAt === 'number'));
  }));
});

test('a failed autosave stays dirty so the next interval retries', () => {
  const timers = fakeTimers();
  let attempts = 0;
  const autosave = createAutosave(() => ++attempts > 1, timers);
  autosave.markDirty();
  timers.tick();
  assert.equal(autosave.dirty, true);
  timers.tick();
  assert.equal(autosave.dirty, false);
  assert.equal(attempts, 2);
});

test('restore reports corrupted records instead of throwing', () => {
  const layout = breadboardLayouts['830'];
  const { board, settings } = createDemoBoard(layout);
  const good = restoreWorkbench(layout, encodeWorkbench(board, settings));
  assert.equal(good.report.valid, true);
  assert.equal(good.board.parts.length, 3);

  const broken = encodeWorkbench(board, settings);
  broken.parts.push({ item: 'flux-capacitor', pins: [1, 2] }, { item: broken.parts[0].item, pins: broken.parts[0].pins });
  const result = restoreWorkbench(layout, broken);
  assert.equal(result.report.valid, false);
  assert.equal(result.report.problems.length, 2);
  assert.equal(result.board.parts.length, 3);

  const wrongVersion = restoreWorkbench(layout, { version: 99 });
  assert.equal(wrongVersion.report.valid, false);
  assert.ok(wrongVersion.board instanceof Breadboard);
  assert.equal(restoreWorkbench(layout, null).report.valid, true);
});
