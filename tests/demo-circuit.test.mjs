import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { createDemoBoard, readSupply, breadboardLayouts, checkCircuit } = await loadModules(
  '/src/game/demo-circuit.ts', '/src/game/power-supply.ts', '/src/game/breadboard.ts', '/src/game/circuit-diagnostics.ts');

const count = (board, kind) => board.parts.filter(part => part.kind === kind).length;

test('the demo board holds one LED, one 330 Ω resistor and one latching switch on a 5 V supply', () => {
  const { board, settings } = createDemoBoard();
  assert.equal(board.parts.length, 3);
  assert.equal(count(board, 'led'), 1);
  assert.equal(count(board, 'resistor'), 1);
  assert.equal(count(board, 'switch'), 1);
  assert.equal(board.parts.find(part => part.kind === 'resistor').ohms, 330);
  assert.equal(settings.voltage, 5);
  assert.equal(settings.enabled, true);
  assert.ok(board.leads.positive && board.leads.negative);
});

test('the demo fits every breadboard model without diagnostics errors', () => {
  for (const layout of Object.values(breadboardLayouts)) {
    const { board, settings } = createDemoBoard(layout);
    const power = readSupply(board, settings);
    const errors = checkCircuit(board, settings, power).filter(item => item.severity === 'error');
    assert.deepEqual(errors.map(item => item.title), [], layout.id);
  }
});

// Property 2: Demo Circuit Electrical Correctness (requirements 2.2, 2.4, 2.5, 2.6).
test('the LED follows the switch: Ohm current when closed, zero when open', () => {
  fc.assert(fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 12 }), positions => {
    const { board, settings } = createDemoBoard();
    const toggle = board.parts.find(part => part.kind === 'switch');
    const led = board.parts.find(part => part.kind === 'led');
    for (const closed of positions) {
      board.setPosition(toggle, closed ? 0 : 1);
      const started = performance.now();
      const power = readSupply(board, settings);
      assert.ok(performance.now() - started < 50, 'one solve after a switch change takes under 50 ms');
      const current = power.branchCurrents.get(led) ?? 0;
      if (closed) {
        // A red LED drops about 1.8–2.0 V near 10 mA, so (5 − Vf) / 330 Ω is 9.1–9.7 mA.
        assert.ok(current > 9 && current < 9.8, `closed current ${current} mA`);
      } else {
        assert.ok(Math.abs(current) < 1e-3, `open current ${current} mA`);
      }
    }
  }), { numRuns: 30 });
});
