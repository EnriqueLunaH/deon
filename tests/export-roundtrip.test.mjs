import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { exportCircuit, importCircuit, shareUrl, parseShareHash, exampleCircuits, createDemoBoard, breadboardLayouts, encodeWorkbench, isAdjustable } = await loadModules(
  '/src/game/export-share.ts', '/src/game/example-circuits.ts', '/src/game/demo-circuit.ts', '/src/game/breadboard.ts', '/src/game/workbench-save.ts');

const builders = [...exampleCircuits().map(item => item.build), layout => createDemoBoard(layout)];

function circuits() {
  return fc.record({
    build: fc.constantFrom(...builders),
    layout: fc.constantFrom(...Object.values(breadboardLayouts)),
    remove: fc.array(fc.nat(12), { maxLength: 3 }),
    voltage: fc.integer({ min: 0, max: 120 }).map(tenths => tenths / 10),
    currentLimit: fc.integer({ min: 1, max: 1500 }),
    enabled: fc.boolean(),
    position: fc.double({ min: 0, max: 1, noNaN: true }),
    name: fc.string({ maxLength: 30 }),
  }).map(({ build, layout, remove, voltage, currentLimit, enabled, position, name }) => {
    const { board } = build(layout);
    for (const index of remove) if (board.parts[index]) board.removePart(board.parts[index]);
    for (const part of board.parts) if (part.kind === 'potentiometer') board.setPosition(part, position);
    return { board, settings: { voltage, currentLimit, enabled }, name };
  });
}

// Property 11: Export/Import Circuit Round-Trip (requirements 9.1, 9.2).
test('export then import gives an equivalent board and supply settings', () => {
  fc.assert(fc.property(circuits(), ({ board, settings, name }) => {
    const data = exportCircuit(board, settings, { name });
    const result = importCircuit(JSON.stringify(data), board.layout.id);
    assert.equal(result.ok, true);
    assert.deepEqual(encodeWorkbench(result.board, result.settings), encodeWorkbench(board, settings));
    assert.deepEqual(result.settings, settings);
    for (const [index, part] of board.parts.entries()) {
      if (isAdjustable(part)) assert.equal(result.board.position(result.board.parts[index]), board.position(part));
    }
  }), { numRuns: 40 });
});

test('share links round-trip through the URL hash', () => {
  fc.assert(fc.property(circuits(), ({ board, settings, name }) => {
    const url = shareUrl(exportCircuit(board, settings, { name }), 'https://deon.example/play');
    const result = parseShareHash(new URL(url).hash);
    assert.equal(result.ok, true);
    assert.deepEqual(encodeWorkbench(result.board, result.settings), encodeWorkbench(board, settings));
  }), { numRuns: 25 });
  assert.equal(parseShareHash('#other=1'), undefined);
  assert.equal(parseShareHash('#circuit=!!!').ok, false);
});

test('import rejects other files and mismatched boards with a code', () => {
  assert.equal(importCircuit('not json').code, 'LOAD001');
  assert.equal(importCircuit({ format: 'other' }).code, 'LOAD001');
  const { board, settings } = createDemoBoard(breadboardLayouts['400']);
  assert.equal(importCircuit(exportCircuit(board, settings), '830').code, 'LOAD002');
});
