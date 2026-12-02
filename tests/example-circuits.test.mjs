import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { exampleCircuits, readSupply, advanceSupply, checkCircuit, breadboardLayouts, encodeWorkbench, restoreWorkbench } = await loadModules(
  '/src/game/example-circuits.ts', '/src/game/power-supply.ts', '/src/game/circuit-diagnostics.ts', '/src/game/breadboard.ts', '/src/game/workbench-save.ts');

const fields = ['id', 'title', 'objective', 'difficulty', 'tags', 'learningNotes', 'usage', 'parametricComponents'];

// Property 6: Example Circuit Template Completeness (requirements 5.2, 5.4, 5.5, 5.6).
test('each template has full metadata and builds a board with no error diagnostics on every layout', () => {
  const templates = exampleCircuits();
  assert.equal(templates.length, 5);
  fc.assert(fc.property(fc.constantFrom(...templates), fc.constantFrom(...Object.values(breadboardLayouts)), (template, layout) => {
    for (const field of fields) assert.ok(template[field] !== undefined && template[field] !== '', `${template.id}.${field}`);
    const started = performance.now();
    const { board, settings } = template.build(layout);
    assert.ok(performance.now() - started < 1000);
    const power = readSupply(board, settings);
    const errors = checkCircuit(board, settings, power).filter(item => item.severity === 'error');
    assert.deepEqual(errors.map(item => item.code), [], `${template.id} on ${layout.id}`);
    // Every part must survive a save and restore.
    const restored = restoreWorkbench(layout, encodeWorkbench(board, settings));
    assert.equal(restored.report.valid, true, `${template.id}: ${restored.report.problems}`);
    assert.equal(restored.board.parts.length, board.parts.length);
  }), { numRuns: 15 });
});

const led = board => board.parts.find(part => part.kind === 'led');

test('the bias amplifier LED current grows with the potentiometer and exceeds the base current', () => {
  const template = exampleCircuits().find(item => item.id === 'transistor-bias');
  const { board, settings } = template.build(breadboardLayouts['830']);
  const pot = board.parts.find(part => part.kind === 'potentiometer');
  const transistor = board.parts.find(part => part.kind === 'transistor');
  const currents = [0, 0.1, 0.15, 0.2, 0.3, 0.6, 1].map(position => {
    board.setPosition(pot, position);
    const power = readSupply(board, settings);
    return { led: power.branchCurrents.get(led(board)) ?? 0, base: power.pinCurrents.get(transistor)[1] };
  });
  for (let i = 1; i < currents.length; i++) assert.ok(currents[i].led >= currents[i - 1].led - 1e-6, JSON.stringify(currents));
  assert.ok(currents[0].led < 0.05 && currents.at(-1).led > 5, JSON.stringify(currents));
  assert.ok(currents.some(({ led, base }) => led > 0.5 && led > 20 * base), JSON.stringify(currents));
});

test('the light sensor LED brightens with light', () => {
  const template = exampleCircuits().find(item => item.id === 'light-sensor');
  const { board, settings } = template.build(breadboardLayouts['830']);
  board.environment.lux = 10;
  const dim = readSupply(board, settings).branchCurrents.get(led(board));
  board.environment.lux = 1000;
  const bright = readSupply(board, settings).branchCurrents.get(led(board));
  assert.ok(bright > dim, `${dim} → ${bright}`);
});

test('the 555 blinker toggles its output', () => {
  const template = exampleCircuits().find(item => item.id === 'led-blinker');
  const { board, settings } = template.build(breadboardLayouts['830']);
  let power = readSupply(board, settings);
  let step = 1e-6;
  let elapsed = 0;
  const lit = [];
  for (let calls = 0; elapsed < 2.2; calls++) {
    assert.ok(calls < 200 && power.transientActive, `the transient stalled at ${elapsed.toFixed(3)} s`);
    const result = advanceSupply(board, settings, power, 0.05, step);
    power = result.power;
    step = result.suggestedStep;
    elapsed += result.simulated;
    lit.push((power.branchCurrents.get(led(board)) ?? 0) > 1);
  }
  // The first high phase lasts about 1.1 s, then the LED lights while the output is low.
  assert.equal(lit[0], false);
  assert.ok(lit.includes(true), 'LED lights during the low phase');
  assert.ok(lit.lastIndexOf(false) > lit.indexOf(true), 'LED turns off again');
});
