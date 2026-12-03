import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadModules } from './helpers.mjs';

const { GhostCircuitManager, encodeWorkbench, createDemoBoard, breadboardLayouts } = await loadModules(
  '/src/game/ghost-circuit.ts', '/src/game/workbench-save.ts', '/src/game/demo-circuit.ts', '/src/game/breadboard.ts');

// Minimal DOM stubs for canvas operations
globalThis.document = {
  createElement: (tag) => ({
    tag,
    style: {},
    width: 0,
    height: 0,
    getContext: () => ({
      clearRect: () => {},
      beginPath: () => {},
      arc: () => {},
      stroke: () => {},
      fill: () => {},
      save: () => {},
      restore: () => {},
      setLineDash: () => {},
      moveTo: () => {},
      lineTo: () => {},
      strokeRect: () => {},
      fillText: () => {},
      measureText: () => ({ width: 10 }),
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
    }),
    append: () => {},
    parentElement: { style: {}, append: () => {} },
  }),
};

test('ghost circuit manager creates canvas overlay', () => {
  const face = globalThis.document.createElement('canvas');
  face.width = 800;
  face.height = 400;

  const ghost = new GhostCircuitManager(breadboardLayouts['830'], face);
  assert.equal(ghost.isActive(), false);
});

test('ghost circuit shows and hides', () => {
  const face = globalThis.document.createElement('canvas');
  face.width = 800;
  face.height = 400;

  const ghost = new GhostCircuitManager(breadboardLayouts['830'], face);
  const { board, settings } = createDemoBoard();
  const solution = encodeWorkbench(board, settings);

  ghost.showGhost({ kind: 'lamp', solution, opacity: 0.3 });
  assert.equal(ghost.isActive(), true);

  ghost.hideGhost();
  assert.equal(ghost.isActive(), false);
});
