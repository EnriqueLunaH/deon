import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules } from './helpers.mjs';

const { explainError, errorCodes, checkCircuit, createDemoBoard, readSupply, setLocale, placeOn, Breadboard, connectLeads, searchFAQ, searchTopics, faqEntries, helpTopics } =
  await loadModules('/src/game/error-messages.ts', '/src/game/circuit-diagnostics.ts', '/src/game/demo-circuit.ts',
    '/src/game/power-supply.ts', '/src/game/locale.ts', '/src/game/breadboard.ts', '/src/game/help-system.ts');

const plain = text => typeof text === 'string' && text.trim().length > 0 && !/<[^>]+>/.test(text);

// Property 12: Error Message Completeness (requirements 13.2, 13.7).
test('every error code has plain what, why and fix text in both languages', () => {
  fc.assert(fc.property(fc.constantFrom(...errorCodes), fc.constantFrom('en-US', 'es-MX'), (code, locale) => {
    setLocale(locale);
    const message = explainError(code);
    assert.ok(message, code);
    for (const field of ['what', 'why', 'fix']) assert.ok(plain(message[field]), `${code}.${field}`);
  }));
  setLocale('en-US');
});

test('diagnostics for open, short and overloaded circuits carry an explanation', () => {
  const { board, settings } = createDemoBoard();
  const toggle = board.parts.find(part => part.kind === 'switch');
  board.setPosition(toggle, 1);
  const open = checkCircuit(board, settings, readSupply(board, settings));
  assert.ok(open.some(item => item.code === 'OPEN001'));

  const shorted = new Breadboard();
  connectLeads(shorted, 'A1', 'A5');
  placeOn(shorted, { kind: 'jumper', color: 'red' }, 'B1', 'B5');
  const on = { enabled: true, voltage: 5, currentLimit: 100 };
  const short = checkCircuit(shorted, on, readSupply(shorted, on));
  assert.ok(short.some(item => item.code === 'PWR001'));

  const bright = new Breadboard();
  connectLeads(bright, 'A1', 'A3');
  placeOn(bright, { kind: 'led', color: 'red' }, 'B1', 'B3');
  const hot = { enabled: true, voltage: 5, currentLimit: 100 };
  const overload = checkCircuit(bright, hot, readSupply(bright, hot));
  assert.ok(overload.some(item => item.code === 'LED002'));

  for (const item of [...open, ...short, ...overload]) {
    assert.ok(item.explanation, item.code);
    for (const field of ['what', 'why', 'fix']) assert.ok(plain(item.explanation[field]), `${item.code}.${field}`);
  }
});

test('help search finds the troubleshooting entry for LED with highlight ranges', () => {
  assert.ok(helpTopics().length >= 10);
  assert.ok(faqEntries().length >= 15);
  const topics = searchTopics('LED');
  const troubleshooting = topics.find(match => match.item.id === 'troubleshooting');
  assert.ok(troubleshooting);
  assert.ok(troubleshooting.highlights.length > 0);
  for (const { field, start, end } of troubleshooting.highlights) {
    assert.equal(troubleshooting.item[field].slice(start, end).toLowerCase(), 'led');
  }
  assert.ok(searchFAQ('LED').some(match => match.item.id === 'led-off'));
  assert.deepEqual(searchFAQ('   '), []);
});
