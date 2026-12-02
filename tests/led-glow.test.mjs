import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { ledBrightness, ledRatedMa } = await loadModules('/src/game/led-glow.ts');

// Property 14: LED Glow Intensity Proportionality (requirements 4.3, 4.9).
test('brightness never decreases with current and stays in [0, 1]', () => {
  fc.assert(fc.property(fc.double({ min: 0, max: 200, noNaN: true }), fc.double({ min: 0, max: 200, noNaN: true }), (a, b) => {
    const [low, high] = a <= b ? [a, b] : [b, a];
    const dim = ledBrightness(low);
    const bright = ledBrightness(high);
    assert.ok(dim <= bright);
    assert.ok(dim >= 0 && bright <= 1);
  }));
  assert.equal(ledBrightness(0), 0);
  assert.equal(ledBrightness(-3), 0);
  assert.equal(ledBrightness(Number.NaN), 0);
  assert.equal(ledBrightness(ledRatedMa), 1);
  assert.equal(ledBrightness(5 * ledRatedMa), 1);
});
