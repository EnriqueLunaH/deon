import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
after(() => server.close());

const { Breadboard, breadboardLayouts, createPart, dip8Pins } = await server.ssrLoadModule('/src/game/breadboard.ts');
const { readSupply, measureVoltage, advanceSupply } = await server.ssrLoadModule('/src/game/power-supply.ts');
const { readConductorCurrents } = await server.ssrLoadModule('/src/game/current-flow.ts');
const { inventoryGroups, inventoryItems, itemKey } = await server.ssrLoadModule('/src/game/inventory.ts');
const { inventoryCategories, inventoryCategory } = await server.ssrLoadModule('/src/game/inventory-categories.ts');
const { motorRpm, pumpFlow } = await server.ssrLoadModule('/src/game/component-models.ts');
const { loadWorkbench, saveWorkbench } = await server.ssrLoadModule('/src/game/workbench-save.ts');
const { createBenchLayout } = await server.ssrLoadModule('/src/game/bench-layout.ts');
const { checkCircuit } = await server.ssrLoadModule('/src/game/circuit-diagnostics.ts');
const { checkRepair, createRepairCircuit, repairKinds } = await server.ssrLoadModule('/src/game/repair-circuit.ts');
const { createRepairNavigation } = await server.ssrLoadModule('/src/game/repair-navigation.ts');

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

test('current overlay follows jumpers and contact strips, splits at a junction, and reverses with the source', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A3');
  const jumper = wire(board, 'B2', 'B1');
  const unused = wire(board, 'E2', 'E4');
  const first = place(board, { kind: 'resistor', ohms: 1000 }, 'C2', 'C3');
  const second = place(board, { kind: 'resistor', ohms: 1000 }, 'D2', 'D3');

  function check(direction) {
    const power = readSupply(board, on);
    const { conductors, ambiguous } = readConductorCurrents(board, power);
    assert.equal(ambiguous, false);
    assert.ok(!conductors.some(edge => edge.from === unused.from && edge.to === unused.to));
    const acrossJumper = conductors.find(edge => edge.from === jumper.from && edge.to === jumper.to);
    assert.ok(acrossJumper?.curved);
    near(acrossJumper.milliamps, -direction * 10);
    near(conductors.find(edge => edge.from.label === 'B2' && edge.to.label === 'C2').milliamps, direction * 10);
    near(conductors.find(edge => edge.from.label === 'C2' && edge.to.label === 'D2').milliamps, direction * 5);
    near(power.branchCurrents.get(first), direction * 5);
    near(power.branchCurrents.get(second), direction * 5);
  }

  check(1);
  assert.deepEqual(readConductorCurrents(board, readSupply(board, off)).conductors, []);
  board.connectLead('positive');
  board.connectLead('negative');
  connectSupply(board, 'A3', 'A1');
  check(-1);
});

test('current overlay shows battery current and leaves the split of ideal parallel conductors undetermined', () => {
  const board = new Breadboard();
  const battery = place(board, { kind: 'battery', pack: '9v' }, 'A1', 'A3');
  const primary = wire(board, 'B1', 'B2');
  const parallel = wire(board, 'C1', 'C2');
  const load = place(board, { kind: 'resistor', ohms: 1000 }, 'D2', 'D3');
  const power = readSupply(board, off);
  const { conductors, ambiguous } = readConductorCurrents(board, power);

  assert.equal(power.current, 0);
  assert.equal(ambiguous, true);
  assert.ok(power.pinCurrents.get(battery)[0] < 0);
  assert.ok(!conductors.some(edge => edge.from === primary.from || edge.from === parallel.from));
  near(conductors.find(edge => edge.from.label === 'C2' && edge.to.label === 'D2').milliamps,
    power.branchCurrents.get(load));
});

test('repair jobs identify each delivered fault and pass with the robot’s instructions on every board', () => {
  const initialFault = { lamp: 'disconnected', chime: 'reversed', fan: 'limited', pumpkin: 'unlit' };
  for (const layout of Object.values(breadboardLayouts)) {
    for (const kind of repairKinds) {
      const { board, settings } = createRepairCircuit(kind, layout);
      assert.equal(board.parts.length, 1, kind);
      assert.equal(checkRepair(kind, board, simulate(board, settings, 1.5)), initialFault[kind], kind);

      if (kind === 'lamp') {
        wire(board, 'B5', 'C8');
        assert.equal(checkRepair(kind, board, readSupply(board, settings)), 'pass', 'cold lamp');
      }
      if (kind === 'chime') {
        connectSupply(board, 'C2', 'C4');
      }
      if (kind === 'fan') settings.currentLimit = 800;
      if (kind === 'pumpkin') place(board, { kind: 'resistor', ohms: 330 }, 'C4', 'C9');
      assert.equal(checkRepair(kind, board, simulate(board, settings, 1.5)), 'pass', kind);
      assert.equal(checkRepair(kind, board, readSupply(board, { ...settings, enabled: false })), 'off', kind);
      const [first, second] = [board.leads.positive, board.leads.negative];
      wire(board, `E${first.label.slice(1)}`, `E${second.label.slice(1)}`);
      assert.equal(checkRepair(kind, board, readSupply(board, settings)), 'short', kind);
    }
  }
});

test('the README walkthrough: a red LED at about 10 mA, then a 330 Ω / 1 kΩ divider near 3.759 V', () => {
  const settings = { enabled: true, voltage: 5, currentLimit: 10 };
  const board = new Breadboard(breadboardLayouts['830']);
  connectSupply(board, 'B1', 'B3');
  place(board, { kind: 'resistor', ohms: 330 }, 'A1', 'A2');
  const led = place(board, { kind: 'led', color: 'red' }, 'C2', 'C3');
  const lit = readSupply(board, settings);
  assert.equal(lit.mode, 'CV');
  near(lit.branchCurrents.get(led), 9.4, 0.6);

  board.removePart(led);
  place(board, { kind: 'resistor', ohms: 1000 }, 'C2', 'C3');
  near(voltage(board, readSupply(board, settings), 'B2', 'B3'), 3.759, 0.002);
});

test('the jack-o’-lantern teaches why an LED needs a series resistor', () => {
  const layout = breadboardLayouts['400'];
  const outcome = fix => {
    const { board, settings } = createRepairCircuit('pumpkin', layout);
    fix(board);
    return checkRepair('pumpkin', board, simulate(board, settings, 0.5));
  };
  assert.equal(outcome(board => wire(board, 'C4', 'C9')), 'overcurrent', 'a plain wire');
  assert.equal(outcome(board => place(board, { kind: 'resistor', ohms: 10000 }, 'C4', 'C9')), 'dim', '10 kΩ');
  assert.equal(outcome(board => place(board, { kind: 'resistor', ohms: 1000 }, 'C4', 'C9')), 'dim', '1 kΩ');
  assert.equal(outcome(board => place(board, { kind: 'resistor', ohms: 330 }, 'C4', 'C9')), 'pass', '330 Ω');
  assert.equal(outcome(board => place(board, { kind: 'resistor', ohms: 220 }, 'C4', 'C9')), 'pass', '220 Ω');
});

test('repair minimap routes around occupied footprints and refreshes for a new starting point', () => {
  const building = { x: 0, z: 0, width: 12, depth: 18 };
  const navigation = createRepairNavigation(52, [building]);
  const target = { x: 14, z: 0 };
  for (const start of [{ x: -14, z: 0 }, { x: -16, z: -2 }]) {
    const route = navigation.route(start, target);
    assert.deepEqual(route.at(0), start);
    assert.deepEqual(route.at(-1), target);
    assert.ok(route.length >= 3);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      for (let t = 0; t <= 1; t += 0.02) {
        assert.ok(Math.abs(a.x + (b.x - a.x) * t) > 6.25 || Math.abs(a.z + (b.z - a.z) * t) > 9.25);
      }
    }
  }
});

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
  near(readSupply(board, { ...on, voltage: 9 }).pinCurrents.get(regulator)[1], -6.5);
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

test('LM358 output slew and common-mode diagnostics reflect a 5 V bipolar amplifier', () => {
  const board = new Breadboard();
  connectSupply(board, 'G10', 'D13');
  dip(board, 'op-amp', 'E10');
  wire(board, 'C11', 'C13');
  place(board, { kind: 'resistor', ohms: 1000 }, 'A10', 'A13');
  place(board, { kind: 'resistor', ohms: 1000 }, 'B12', 'B13');
  wire(board, 'A12', 'G13');
  place(board, { kind: 'resistor', ohms: 1000 }, 'I10', 'I13');
  const firstStep = readSupply(board, on, 1e-6);
  const voltageAfterOneMicrosecond = voltage(board, firstStep, 'A10', 'D13');
  assert.ok(voltageAfterOneMicrosecond > 0.26 && voltageAfterOneMicrosecond <= 0.3);
  const settled = simulate(board, on, 40e-6);
  near(voltage(board, settled, 'A10', 'D13'), 3.4, 0.1);
  assert.ok(!checkCircuit(board, on, settled).some(issue => issue.code === 'OP001'));
  wire(board, 'H10', 'H13');
  assert.ok(checkCircuit(board, on, readSupply(board, on)).some(issue => issue.code === 'OP001'));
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

test('a battery linked from the mat powers the board through its leads', () => {
  const board = new Breadboard();
  const load = place(board, { kind: 'resistor', ohms: 220 }, 'B1', 'B3');
  const settings = { ...on, voltage: 8.4, currentLimit: 1 };
  const read = () => readSupply(board, settings, undefined, undefined, 1.1);
  connectSupply(board, 'A1', 'A3');
  let power = read();
  const expected = 8400 / 221.1;
  near(power.current, expected);
  near(power.branchCurrents.get(load), expected);
  near(voltage(board, power, 'A1', 'A3'), expected * 220 / 1000);
  assert.ok(readConductorCurrents(board, power).conductors.some(edge => edge.milliamps > 1));

  board.connectLead('negative');
  power = read();
  near(power.current, 0);
  near(power.branchCurrents.get(load), 0);
  board.connectLead('negative', contact(board, 'C1'));
  power = read();
  assert.equal(power.shorted, true);
  near(power.current, 8400 / 1.1);
});

test('external voltage leaves the protected bench source open and preserves battery load voltage', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A3');
  const battery = place(board, { kind: 'battery', pack: '9v' }, 'B1', 'B3');
  place(board, { kind: 'resistor', ohms: 1000 }, 'C1', 'C3');
  for (const direction of [1, -1]) {
    const power = readSupply(board, on);
    assert.equal(power.mode, 'EXT');
    assert.equal(power.current, 0);
    near(power.voltage, direction * 8.4 * 1000 / 1001.1);
    assert.ok(checkCircuit(board, on, power).some(issue => issue.code === 'PWR005'));
    if (direction === 1) {
      assert.ok(board.removePart(battery));
      place(board, { kind: 'battery', pack: '9v' }, 'B3', 'B1');
    }
  }
});

test('a 10 MΩ voltmeter loads a high-impedance divider and consumes current across the rails', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A3');
  // High-resistance reference fixture for the loading effect, rather than a kit part.
  place(board, { kind: 'resistor', ohms: 1e6 }, 'B1', 'B2');
  place(board, { kind: 'resistor', ohms: 1e6 }, 'C2', 'C3');
  near(voltage(board, readSupply(board, on), 'A2', 'A3'), 2.5, 0.001);
  const measured = readSupply(board, on, undefined, { red: contact(board, 'A2'), black: contact(board, 'D3') });
  near(voltage(board, measured, 'A2', 'D3'), 5 / 2.1, 0.001);
  const across = readSupply(board, on, undefined, { red: contact(board, 'A1'), black: contact(board, 'D3') });
  near(across.current, 0.003, 0.00001);
});

test('1N4148 and red LED follow their 10 mA forward points and respond to temperature', () => {
  for (const [item, forward, tempco] of [[{ kind: 'diode' }, 0.72, 0.002], [{ kind: 'led', color: 'red' }, 1.9, 0.0019]]) {
    const board = new Breadboard();
    connectSupply(board, 'A1', 'A3');
    place(board, item, 'B1', 'B3');
    const settings = { ...on, currentLimit: 10 };
    board.environment.celsius = 25;
    const room = readSupply(board, settings);
    assert.equal(room.mode, 'CC');
    near(room.voltage, forward, 0.025);
    near(room.current, 10, 0.002);
    board.environment.celsius = 65;
    near(readSupply(board, settings).voltage - room.voltage, -40 * tempco, 0.002);
  }
  const reverse = new Breadboard();
  connectSupply(reverse, 'A1', 'A3');
  const part = place(reverse, { kind: 'diode' }, 'B3', 'B1');
  const leakage = readSupply(reverse, { ...on, voltage: 12 }).branchCurrents.get(part);
  assert.ok(leakage < 0 && -leakage < 25e-6);
});

test('both NPN transistors saturate as low-side switches and conserve terminal current', () => {
  for (const model of [undefined, 'P2N2222A']) {
    const board = new Breadboard();
    connectSupply(board, 'A1', 'A5');
    const transistor = place(board, { kind: 'transistor', model }, 'C5', 'C4', 'C3');
    place(board, { kind: 'resistor', ohms: 220 }, 'B1', 'B3');
    place(board, { kind: 'resistor', ohms: 1000 }, 'D7', 'D4');
    const button = place(board, { kind: 'pushbutton' }, 'E7', 'E1');
    near(voltage(board, readSupply(board, on), 'C3', 'A5'), 5, 0.001);
    board.setPressed(button, true);
    const power = readSupply(board, on);
    const [emitter, base, collector] = power.pinCurrents.get(transistor);
    assert.ok(collector > 20 && base > 4);
    assert.ok(voltage(board, power, 'C3', 'A5') < 0.3);
    const vbe = voltage(board, power, 'C4', 'A5');
    assert.ok(vbe > 0.65 && vbe < 0.85);
    near(emitter + base + collector, 0);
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
  const power = readSupply(board, on);
  const [red, cathode, green, blue] = power.pinCurrents.get(led);
  assert.ok(red > 13 && red < 15);
  near(red, 1000 * (5 - voltage(board, power, 'I24', 'I25')) / 220);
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
  near(settled.pinCurrents.get(motor)[0], 157, 3);
  near(motorRpm(board.state(motor)), 204, 5);
  assert.ok(board.removePart(motor));
  const lamp = place(board, { kind: 'lamp', volts: 5 }, 'B1', 'B3');
  near(readSupply(board, on).pinCurrents.get(lamp)[0], 600);
  near(simulate(board, on, 0.8).pinCurrents.get(lamp)[0], 60, 0.5);
});

test('the unloaded TT motor matches the measured current and speed at 4.5 and 6 V', () => {
  for (const [supply, current, rpm] of [[4.5, 155, 185], [6, 160, 250]]) {
    const board = new Breadboard();
    connectSupply(board, 'A1', 'A3');
    const motor = place(board, { kind: 'motor' }, 'B1', 'B3');
    const steady = simulate(board, { ...on, voltage: supply }, 0.6);
    near(steady.pinCurrents.get(motor)[0], current, 3);
    near(motorRpm(board.state(motor)), rpm, 5);
  }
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

test('NE555 produces approximately 3.3 V when sourcing 100 mA from a 5 V supply', () => {
  const board = new Breadboard();
  connectSupply(board, 'G10', 'D10');
  const timer = dip(board, 'timer', 'E10');
  wire(board, 'B11', 'B10');
  wire(board, 'B13', 'J10');
  // 33 Ω reproduces the datasheet point of about 100 mA at 3.3 V.
  const load = place(board, { kind: 'resistor', ohms: 33 }, 'C12', 'C10');
  const power = simulate(board, on, 30e-6);
  near(voltage(board, power, 'C12', 'C10'), 3.3, 0.08);
  near(power.branchCurrents.get(load), 100, 2);
  near(power.pinCurrents.get(timer)[7] - power.branchCurrents.get(load), 2, 0.1);
});

test('soil moisture sensors have opposite analog responses and supply current', () => {
  for (const [technology, dry, wet] of [['resistive', 0.22, 4.12], ['capacitive', 2.85, 1.30]]) {
    const board = new Breadboard();
    connectSupply(board, 'A1', 'A3');
    const sensor = place(board, { kind: 'soil-sensor', technology }, 'B1', 'B3', 'B4');
    for (const [moisture, expected] of [[0, dry], [100, wet]]) {
      board.environment.soilMoisture = moisture;
      const power = readSupply(board, on);
      near(voltage(board, power, 'B4', 'A3'), expected);
      assert.ok(power.pinCurrents.get(sensor)[0] > 0);
    }
  }
});

test('a logic-level MOSFET drives the water pump and the NTE116 carries flyback current', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A5');
  const mosfet = place(board, { kind: 'mosfet' }, 'A3', 'A4', 'B5');
  const pump = place(board, { kind: 'pump' }, 'B1', 'B4');
  const flyback = place(board, { kind: 'diode', model: 'NTE116' }, 'C4', 'C1');
  place(board, { kind: 'resistor', ohms: 10000 }, 'C3', 'C5');
  const gate = place(board, { kind: 'pushbutton' }, 'D1', 'D3');
  const idle = readSupply(board, on);
  near(idle.pinCurrents.get(pump)[0], 0);
  board.setPressed(gate, true);
  const settled = simulate(board, on, 0.5);
  near(settled.pinCurrents.get(pump)[0], 225, 6);
  near(pumpFlow(board.state(pump)), 1.5, 0.06);
  near(voltage(board, settled, 'A4', 'A5'), 0.008, 0.002);
  assert.ok(Math.abs(settled.pinCurrents.get(mosfet)[0]) < 0.001);
  board.setPressed(gate, false);
  let flybackPeak = 0;
  simulate(board, on, 0.0002, sample => {
    assert.ok(sample.converged);
    flybackPeak = Math.max(flybackPeak, sample.branchCurrents.get(flyback));
  });
  assert.ok(flybackPeak > 100);
  simulate(board, on, 0.6);
  near(pumpFlow(board.state(pump)), 0);
});

test('a 5 V relay transfers isolated contacts when its coil pulls in and drops out', () => {
  const board = new Breadboard();
  connectSupply(board, 'A1', 'A5');
  const relay = place(board, { kind: 'relay' }, 'B3', 'B5', 'B6', 'B7', 'B8');
  const button = place(board, { kind: 'pushbutton' }, 'C1', 'C3');
  place(board, { kind: 'diode', model: 'NTE116' }, 'D5', 'D3');
  const source = place(board, { kind: 'battery', pack: '2aa' }, 'F6', 'F8');
  wire(board, 'C6', 'G6');
  wire(board, 'G8', 'E9');
  place(board, { kind: 'resistor', ohms: 220 }, 'D7', 'D9');
  const [coil, , common, normallyOpen, normallyClosed] = relay.pins;
  assert.ok(board.connectedStrips(common).has(normallyClosed.strip));
  near(readSupply(board, on).pinCurrents.get(source)[0], 0);
  board.setPressed(button, true);
  simulate(board, on, 0.006);
  assert.ok(board.connectedStrips(common).has(normallyClosed.strip));
  simulate(board, on, 0.004);
  assert.ok(board.connectedStrips(common).has(normallyOpen.strip));
  const energized = simulate(board, on, 0.03);
  near(energized.pinCurrents.get(relay)[0], 5000 / 70, 0.1);
  near(energized.pinCurrents.get(source)[0], -2400 / 220, 0.1);
  assert.ok(board.connectedStrips(common).has(normallyOpen.strip));
  assert.ok(!board.connectedStrips(common).has(coil.strip));
  assert.ok(!board.connectedStrips(common).has(normallyClosed.strip));
  board.setPressed(button, false);
  simulate(board, on, 0.04);
  assert.ok(board.connectedStrips(common).has(normallyClosed.strip));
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
    assert.equal(restored.environment.soilMoisture, 35);
    const pot = place(restored, { kind: 'potentiometer' }, 'B5', 'B6', 'B7');
    restored.setPosition(pot, 0.73);
    dip(restored, 'op-amp', 'F20');
    place(restored, { kind: 'soil-sensor', technology: 'capacitive' }, 'A10', 'A11', 'A12');
    restored.environment.soilMoisture = 72;
    assert.ok(saveWorkbench(restored, on));
    const loaded = loadWorkbench(board.layout).board;
    assert.deepEqual(loaded.parts.map(itemKey), ['capacitor-100', 'potentiometer', 'op-amp', 'soil-sensor-capacitive']);
    assert.equal(loaded.environment.soilMoisture, 72);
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

test('migrates a circuit and preserves exclusive source links for identical boards', () => {
  const records = new Map();
  globalThis.window = { localStorage: {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  } };
  try {
    const old = new Breadboard();
    const resistor = { kind: 'resistor', ohms: 220 };
    place(old, resistor, 'B1', 'B3');
    connectSupply(old, 'A1', 'A3');
    assert.ok(saveWorkbench(old, on));

    const bench = createBenchLayout();
    const first = bench.activeBoard;
    const second = bench.add(first.item, { x: -0.5, z: 0.2 });
    const battery = bench.add({ kind: 'battery', pack: '2aa' }, { x: -0.5, z: -0.2 });
    assert.equal(first.board.parts.length, 1);
    assert.equal(second.board.parts.length, 0);
    assert.equal(bench.link(second, bench.sourceFor(first)), false);
    assert.ok(bench.link(second, battery));
    connectSupply(second.board, 'A2', 'A4');
    bench.activate(second);

    const restored = createBenchLayout();
    assert.equal(restored.activeBoard.id, second.id);
    assert.deepEqual(restored.boards.map(entry => entry.board.parts.length), [1, 0]);
    assert.deepEqual(restored.boards.map(entry => entry.board.leads.positive.label), ['A1', 'A2']);
    assert.equal(restored.link(restored.boards[0], restored.sources[1]), false);
    assert.ok(restored.link(restored.boards[1]));
    assert.deepEqual(Object.values(restored.boards[1].board.leads).filter(Boolean), []);
    assert.ok(restored.link(restored.boards[0], restored.sources[1]));
    assert.equal(restored.boardFor(restored.sources[1]), restored.boards[0]);
  } finally {
    delete globalThis.window;
  }
});

test('stores the last board and its supply without losing the circuit or reviving the starter setup', () => {
  const records = new Map();
  globalThis.window = { localStorage: {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  } };
  try {
    const bench = createBenchLayout();
    const board = bench.activeBoard;
    const source = bench.sourceFor(board);
    place(board.board, { kind: 'resistor', ohms: 220 }, 'B1', 'B3');
    connectSupply(board.board, 'A1', 'A3');
    Object.assign(source.settings, { enabled: true, voltage: 6.3, currentLimit: 20 });
    assert.equal(bench.store(source).owner, board);
    assert.equal(bench.link(board, source), false);
    assert.equal(bench.store(board).owner, board);

    const restored = createBenchLayout();
    assert.equal(restored.activeBoard, undefined);
    assert.equal(restored.sources.length, 0);
    const [packedSource, packedBoard] = restored.stored;
    assert.deepEqual(packedSource.settings, { enabled: false, voltage: 6.3, currentLimit: 20 });
    assert.equal(packedBoard.board.parts.length, 1);
    assert.equal(packedBoard.sourceId, undefined);
    assert.deepEqual(Object.values(packedBoard.board.leads).filter(Boolean), []);
    const extra = restored.add(board.item, { x: -0.4, z: 0 });
    assert.notEqual(extra.id, packedBoard.id);
    assert.equal(restored.restoreEquipment(packedBoard, extra.position), false);
    assert.ok(restored.restoreEquipment(packedBoard, { x: 0.5, z: 0 }));
    assert.equal(restored.stored.length, 1);
    assert.equal(restored.boards.length, 2);
  } finally {
    delete globalThis.window;
  }
});
