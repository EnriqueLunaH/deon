import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
after(() => server.close());

const { Breadboard, createPart, dip8Pins } = await server.ssrLoadModule('/src/game/breadboard.ts');
const { readSupply, measureVoltage, advanceSupply } = await server.ssrLoadModule('/src/game/power-supply.ts');
const { inventoryGroups, inventoryItems, itemKey } = await server.ssrLoadModule('/src/game/inventory.ts');
const { inventoryCategories, inventoryCategory } = await server.ssrLoadModule('/src/game/inventory-categories.ts');
const { motorRpm } = await server.ssrLoadModule('/src/game/component-models.ts');
const { loadWorkbench, saveWorkbench } = await server.ssrLoadModule('/src/game/workbench-save.ts');
const { checkCircuit } = await server.ssrLoadModule('/src/game/circuit-diagnostics.ts');

const off = { enabled: false, voltage: 5, currentLimit: 1500 };
const on = { ...off, enabled: true };

function near(value, expected, tolerance = 0.01) {
  assert.ok(Math.abs(value - expected) < tolerance, `${value} expected ${expected} ± ${tolerance}`);
}

function contact(board, label) {
  const pin = board.layout.contacts.find(entry => entry.label === label);
  assert.ok(pin, label);
  return pin;
}

function place(board, item, ...labels) {
  const part = createPart(item, labels.map(label => contact(board, label)));
  assert.ok(part && board.insertPart(part), `${item.kind} ${labels}`);
  return part;
}

function dip(board, kind, label) {
  const part = createPart({ kind }, dip8Pins(board.layout, contact(board, label)));
  assert.ok(board.insertPart(part));
  return part;
}

function wire(board, a, b) {
  return place(board, { kind: 'jumper', color: 'red' }, a, b);
}

function connectSupply(board, a, b) {
  assert.ok(board.connectLead('positive', contact(board, a)));
  assert.ok(board.connectLead('negative', contact(board, b)));
}

function voltage(board, readback, a, b) {
  return measureVoltage(board, readback, contact(board, a), contact(board, b));
}

function simulate(board, settings, duration, sample = () => {}) {
  let power = readSupply(board, settings);
  let suggestedStep = 1e-6;
  let elapsed = 0;
  for (let attempt = 0; attempt < 100 && elapsed < duration && power.transientActive; attempt++) {
    const result = advanceSupply(board, settings, power, duration - elapsed, suggestedStep, sample);
    power = result.power;
    suggestedStep = result.suggestedStep;
    elapsed += result.simulated;
  }
  assert.ok(!power.transientActive || elapsed >= duration * 0.999, `Only simulated ${elapsed}s of ${duration}s`);
  return power;
}

test('catalog includes the existing board, common parts, and capacitor variants', () => {
  const keys = new Set(inventoryItems.map(itemKey));
  assert.equal(new Breadboard().layout.contacts.length, 830);
  for (const key of ['diode', 'sensor-light', 'jumper-dupont', 'P2N2222A', 'capacitor-100', 'capacitor-electrolytic-100']) {
    assert.ok(keys.has(key), key);
  }
  assert.equal(inventoryItems.filter(inventoryGroups[0].includes).length, 12);
  assert.equal(inventoryItems.filter(inventoryGroups[1].includes).length, 25);
});

test('every inventory item belongs to a compartment with an index tab', () => {
  const categories = inventoryCategories.map(({ id }) => id);
  assert.equal(new Set(categories).size, categories.length);
  assert.deepEqual(new Set(inventoryItems.map(inventoryCategory)), new Set(categories));
  for (const group of inventoryGroups) {
    assert.equal(new Set(inventoryItems.filter(group.includes).map(inventoryCategory)).size, 1, group.name);
  }
});

test('100 nF RC follows the time constant and ceramic capacitors have no polarity warning', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A3');
  place(board, { kind: 'resistor', ohms: 1000 }, 'B1', 'B2');
  const cap = place(board, { kind: 'capacitor', kit: 'ceramic', microfarads: 0.1 }, 'C3', 'C2');
  const power = simulate(board, on, 0.0001);
  near(board.chargeVoltage(cap), -5 * (1 - Math.exp(-1)), 0.05);
  assert.ok(!checkCircuit(board, on, power).some(issue => issue.code === 'CAP001'));
});

test('LM7805 regulates under load, drops out, and conserves current', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A2');
  const regulator = place(board, { kind: 'regulator' }, 'C1', 'C2', 'C3');
  place(board, { kind: 'resistor', ohms: 220 }, 'B3', 'B2');
  for (const [input, output] of [[9, 5], [6, 4], [2, 0]]) {
    const power = readSupply(board, { ...on, voltage: input });
    near(voltage(board, power, 'C3', 'A2'), output);
    near(power.pinCurrents.get(regulator).reduce((sum, current) => sum + current, 0), 0);
  }
});

test('LM358 works with negative feedback on both channels', () => {
  const board = new Breadboard();
  connectSupply(board, 'G10', 'D13');
  dip(board, 'op-amp', 'E10');
  wire(board, 'C10', 'C11');
  wire(board, 'H11', 'H12');
  wire(board, 'A12', 'G13');
  place(board, { kind: 'resistor', ohms: 1000 }, 'B12', 'B13');
  place(board, { kind: 'resistor', ohms: 1000 }, 'I10', 'I13');
  place(board, { kind: 'resistor', ohms: 1000 }, 'A10', 'A13');
  const power = readSupply(board, { ...on, voltage: 9 });
  near(voltage(board, power, 'A10', 'D13'), 4.5);
  near(voltage(board, power, 'G11', 'D13'), 4.5);
});

test('batteries independently power a load with the modeled internal resistance', () => {
  for (const [pack, emf, resistance] of [['9v', 8.4, 1.1], ['2aa', 2.4, 0.16]]) {
    const board = new Breadboard();
    const battery = place(board, { kind: 'battery', pack }, 'A1', 'A3');
    place(board, { kind: 'resistor', ohms: 220 }, 'B1', 'B3');
    const power = readSupply(board, off);
    near(voltage(board, power, 'A1', 'A3'), emf * 220 / (220 + resistance));
    near(-power.pinCurrents.get(battery)[0], 1000 * emf / (220 + resistance));
  }
});

test('pushbutton controls the active DC buzzer and the passive buzzer settles at leakage current', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A5');
  const pushbutton = place(board, { kind: 'pushbutton' }, 'B1', 'B3');
  const active = place(board, { kind: 'buzzer', drive: 'active' }, 'C3', 'C5');
  const passive = place(board, { kind: 'buzzer', drive: 'passive' }, 'D3', 'D5');
  near(readSupply(board, on).pinCurrents.get(active)[0], 0);
  assert.ok(board.setPressed(pushbutton, true));
  const power = simulate(board, on, 0.01);
  near(power.pinCurrents.get(active)[0], 15);
  near(power.pinCurrents.get(passive)[0], 0, 0.001);
  assert.ok(board.setPressed(pushbutton, false));
  near(readSupply(board, on).pinCurrents.get(active)[0], 0);
});

test('SPDT, potentiometer, and RGB respond to wiring and controls', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A4');
  const toggle = place(board, { kind: 'switch' }, 'B1', 'B2', 'B4');
  const pot = place(board, { kind: 'potentiometer' }, 'C2', 'C3', 'C4');
  board.setPosition(pot, 0.25);
  near(voltage(board, readSupply(board, on), 'C3', 'A4'), 3.75);
  board.setPosition(toggle, 1);
  near(voltage(board, readSupply(board, on), 'C3', 'A4'), 0);
  const led = place(board, { kind: 'rgb-led' }, 'H24', 'H25', 'H26', 'H27');
  wire(board, 'I25', 'B5');
  wire(board, 'D5', 'D4');
  place(board, { kind: 'resistor', ohms: 220 }, 'D1', 'D6');
  wire(board, 'E6', 'I24');
  const [red, cathode, green, blue] = readSupply(board, on).pinCurrents.get(led);
  near(red, 1000 * (5 - 1.75) / (220 + 22));
  near(red + cathode, 0);
  near(green + blue, 0);
});

test('5 V motor spins and a hot lamp draws less current than a cold lamp', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A3');
  const motor = place(board, { kind: 'motor' }, 'B1', 'B3');
  const start = simulate(board, on, 0.006);
  const settled = simulate(board, on, 0.55);
  assert.ok(start.pinCurrents.get(motor)[0] > 700);
  near(settled.pinCurrents.get(motor)[0], 5000 / 37.5, 0.25);
  near(motorRpm(board.state(motor)), 208.3, 1);
  assert.ok(board.removePart(motor));
  const lamp = place(board, { kind: 'lamp', volts: 5 }, 'B1', 'B3');
  near(readSupply(board, on).pinCurrents.get(lamp)[0], 600);
  near(simulate(board, on, 0.8).pinCurrents.get(lamp)[0], 60, 0.5);
});

test('NE555 drives a passive buzzer with a clean astable output', () => {
  const board = new Breadboard();
  connectSupply(board, 'G10', 'D10');
  dip(board, 'timer', 'E10');
  wire(board, 'B11', 'J12');
  wire(board, 'B13', 'J10');
  wire(board, 'J14', 'C10');
  place(board, { kind: 'resistor', ohms: 1000 }, 'H10', 'H11');
  place(board, { kind: 'resistor', ohms: 10000 }, 'G11', 'G12');
  place(board, { kind: 'capacitor', kit: 'ceramic', microfarads: 0.1 }, 'I12', 'I14');
  place(board, { kind: 'buzzer', drive: 'passive' }, 'D12', 'B10');
  let elapsed = 0;
  let high = false;
  const rising = [];
  simulate(board, on, 0.013, (power, seconds) => {
    elapsed += seconds;
    const output = voltage(board, power, 'A12', 'A10') > 2;
    if (output && !high) rising.push(elapsed);
    high = output;
  });
  assert.equal(rising.length, 9);
  const expectedHz = 1 / (Math.log(2) * 21000 * 1e-7);
  for (let index = 2; index < rising.length; index++) {
    near(1 / (rising[index] - rising[index - 1]), expectedHz, 45);
  }
});

test('loads a legacy save and round-trips a DIP-8 and adjustable part settings', () => {
  const board = new Breadboard();
  const records = new Map();
  globalThis.window = { localStorage: {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  } };
  try {
    const id = label => board.layout.contacts.indexOf(contact(board, label));
    records.set('deon.workbench', JSON.stringify({
      version: 1, parts: [{ item: 'capacitor-100', first: id('A1'), second: id('A2') }],
    }));
    const restored = loadWorkbench(board.layout).board;
    assert.equal(restored.parts[0].microfarads, 100);
    const pot = place(restored, { kind: 'potentiometer' }, 'B5', 'B6', 'B7');
    restored.setPosition(pot, 0.73);
    dip(restored, 'op-amp', 'F20');
    assert.ok(saveWorkbench(restored, on));
    const loaded = loadWorkbench(board.layout).board;
    assert.deepEqual(loaded.parts.map(part => part.kind), ['capacitor', 'potentiometer', 'op-amp']);
    assert.equal(loaded.position(loaded.parts[1]), 0.73);
    assert.equal(loaded.parts[2].pins[0].label, 'F20');
    assert.equal(loaded.parts[2].pins[7].label, 'E20');
  } finally {
    delete globalThis.window;
  }
});

test('saves and loads repeated components beyond the former stock limits', () => {
  const board = new Breadboard();
  const contacts = board.layout.upperTerminals.flat();
  for (let index = 0; index < 65; index++) {
    wire(board, contacts[index * 2].label, contacts[index * 2 + 1].label);
  }
  place(board, { kind: 'battery', pack: '9v' }, 'F1', 'F3');
  place(board, { kind: 'battery', pack: '9v' }, 'F5', 'F7');

  let saved;
  globalThis.window = { localStorage: {
    getItem: () => saved ?? null,
    setItem: (_key, value) => { saved = value; },
  } };
  try {
    assert.ok(saveWorkbench(board, off));
    const loaded = loadWorkbench(board.layout).board;
    assert.equal(loaded.parts.filter(part => part.kind === 'jumper').length, 65);
    assert.equal(loaded.parts.filter(part => part.kind === 'battery').length, 2);
  } finally {
    delete globalThis.window;
  }
});
