import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { UndoHistory, undoDepth } = await loadModules('/src/game/undo-history.ts');

test('the stack keeps at most 20 entries and a new push clears redo', () => {
  const history = new UndoHistory();
  for (let i = 0; i < 30; i++) history.push(i);
  assert.equal(history.size, undoDepth);
  assert.equal(history.undo(), 29);
  assert.equal(history.canRedo, true);
  history.push(99);
  assert.equal(history.canRedo, false);
});

// Property 9: Undo/Redo History Depth (requirement 12.8).
test('the last 20 actions undo in reverse order and redo in order', () => {
  fc.assert(fc.property(fc.array(fc.integer(), { minLength: 20, maxLength: 60 }), actions => {
    const history = new UndoHistory();
    for (const action of actions) history.push(action);
    const recent = actions.slice(-20);
    const undone = [];
    while (history.canUndo) undone.push(history.undo());
    assert.deepEqual(undone, [...recent].reverse());
    const redone = [];
    while (history.canRedo) redone.push(history.redo());
    assert.deepEqual(redone, recent);
  }));
});
