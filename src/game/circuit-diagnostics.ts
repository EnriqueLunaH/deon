import { Breadboard, isAdjustable, partContacts, type Contact, type Led, type Pushbutton } from './breadboard';
import { capacitorRatedVoltage, relayThrow } from './component-models';
import { itemLabel } from './inventory';
import { measureVoltage, readSupply, type SupplyReadback, type SupplySettings } from './power-supply';

export interface CircuitDiagnostic {
  readonly code: string;
  readonly severity: 'error' | 'warning' | 'info' | 'pass';
  readonly title: string;
  readonly detail: string;
  readonly contacts: readonly Contact[];
}

type Edge = readonly [Contact, Contact];
type Graph = Map<string, Edge[]>;

function addEdge(graph: Graph, from: Contact, to: Contact): void {
  const edges = graph.get(from.strip) ?? [];
  edges.push([from, to]);
  graph.set(from.strip, edges);
}

function trace(graph: Graph, start: Contact, finish: Contact): Contact[] | undefined {
  const visited = new Map<string, Edge | undefined>([[start.strip, undefined]]);
  for (const strip of visited.keys()) {
    if (strip === finish.strip) {
      const path: Contact[] = [finish];
      let previous = visited.get(strip);
      while (previous) {
        path.push(previous[1], previous[0]);
        previous = visited.get(previous[0].strip);
      }
      return [...new Set([...path, start].reverse())];
    }
    for (const edge of graph.get(strip) ?? []) {
      if (!visited.has(edge[1].strip)) visited.set(edge[1].strip, edge);
    }
  }
}

function wires(board: Breadboard, includePressed: boolean, includeSwitches = true): Graph {
  const graph: Graph = new Map();
  for (const part of board.parts) {
    if (includeSwitches && part.kind === 'switch') {
      const from = part.pins[1];
      const to = part.pins[board.position(part) === 0 ? 0 : 2];
      addEdge(graph, from, to);
      addEdge(graph, to, from);
    }
    if (includeSwitches && part.kind === 'relay') {
      const from = part.pins[2];
      const to = part.pins[relayThrow(board.state(part))];
      addEdge(graph, from, to);
      addEdge(graph, to, from);
    }
    if (part.kind === 'jumper' || (includePressed && part.kind === 'pushbutton' && board.isPressed(part))) {
      addEdge(graph, part.from, part.to);
      addEdge(graph, part.to, part.from);
    }
  }
  return graph;
}

function wiredNets(graph: Graph) {
  const nets = new Map<string, string>();
  const contacts = new Map<string, Set<Contact>>();
  return {
    contacts,
    of(contact: Contact): string {
      const known = nets.get(contact.strip);
      if (known !== undefined) return known;
      const net = contact.strip;
      const seen = new Set([net]);
      const ends = new Set<Contact>();
      for (const strip of seen) {
        nets.set(strip, net);
        for (const [from, to] of graph.get(strip) ?? []) {
          ends.add(from);
          ends.add(to);
          seen.add(to.strip);
        }
      }
      contacts.set(net, ends);
      return net;
    },
  };
}

export function checkCircuit(board: Breadboard, settings: SupplySettings, power: SupplyReadback): CircuitDiagnostic[] {
  const issues: CircuitDiagnostic[] = [];
  const { positive, negative } = board.leads;
  if (board.parts.length === 0 && !positive && !negative) return issues;
  const fixedWires = wires(board, false, false);
  const fixedShort = positive && negative ? trace(fixedWires, positive, negative) : undefined;
  const activeShort = !fixedShort && positive && negative
    ? trace(wires(board, true), positive, negative) : undefined;
  const short = fixedShort ?? activeShort;
  if (short) {
    issues.push({
      code: 'PWR001', severity: 'error', title: 'Supply leads are shorted',
      detail: fixedShort ? 'The positive and negative leads share a wired path. Separate the highlighted connections.'
        : 'A closed switch or relay joins the positive and negative leads. Check the highlighted path.',
      contacts: short,
    });
  }
  if ((!positive || !negative) && (positive || negative || !board.parts.some(part => part.kind === 'battery'))) {
    issues.push({
      code: 'PWR002', severity: 'warning', title: 'Supply connection incomplete',
      detail: !positive && !negative ? 'Connect both output leads to the circuit.'
        : `Connect the ${positive ? 'negative' : 'positive'} output lead to complete the supply connection.`,
      contacts: positive ? [positive] : negative ? [negative] : [],
    });
  }

  const parts = board.parts.filter(part => part.kind !== 'jumper');
  const nets = wiredNets(fixedWires);
  const terminalCounts = new Map<string, number>();
  function count(contact: Contact): void {
    const net = nets.of(contact);
    terminalCounts.set(net, (terminalCounts.get(net) ?? 0) + 1);
  }
  if (positive) count(positive);
  if (negative) count(negative);
  for (const part of parts) {
    for (const contact of partContacts(part)) count(contact);
  }

  for (const part of parts) {
    const ends = partContacts(part);
    const name = itemLabel(part);
    const shared = ends.flatMap((first, index) => ends.slice(index + 1)
      .filter((second, offset) => {
        const other = index + offset + 1;
        if (part.kind === 'timer' && !(index === 0 && other === 7)) return false;
        if (part.kind === 'op-amp' && !(index === 3 && other === 7)) return false;
        if (part.kind === 'rgb-led' && index !== 1 && other !== 1) return false;
        if (part.kind === 'potentiometer' && (index === 1 || other === 1)) return false;
        if (part.kind === 'relay' && (index !== 0 || other !== 1)) return false;
        return nets.of(first) === nets.of(second);
      }).map(second => [first, second] as const));
    if (shared.length) {
      const [first, second] = shared[0];
      issues.push({
        code: 'NET001', severity: part.kind === 'battery' ? 'error' : 'warning',
        title: `${name} has ${ends.length > 2 ? 'pins' : 'both terminals'} on the same node`,
        detail: 'Use separate strips or remove the jumper path joining the terminals.',
        contacts: trace(fixedWires, first, second) ?? ends,
      });
      continue;
    }
    const loose = ends.filter((contact, index) => {
      if (part.kind === 'timer' && index === 4) return false;
      if (part.kind === 'switch' && index === (board.position(part) === 0 ? 2 : 0)) return false;
      if (part.kind === 'relay' && index >= 3) return false;
      if (part.kind === 'rgb-led' && index !== 1) return false;
      if (part.kind === 'op-amp' && index !== 3 && index !== 7) return false;
      return terminalCounts.get(nets.of(contact)) === 1;
    });
    if (loose.length) {
      const path = [...new Set(loose.flatMap(contact => [contact, ...(nets.contacts.get(nets.of(contact)) ?? [])]))];
      issues.push({
        code: 'NET002', severity: 'warning', title: `${name} has ${loose.length === 1 ? 'an isolated terminal' : 'isolated terminals'}`,
        detail: `${loose.map(contact => contact.label).join(' and ')} leads to no other component or supply lead. Check the jumper endpoints.`,
        contacts: path,
      });
    }
    if (part.kind === 'led' || part.kind === 'diode') {
      const drop = measureVoltage(board, power, part.anode, part.cathode);
      if (drop !== undefined && drop < -0.001) {
        issues.push({
          code: part.kind === 'led' ? 'LED001' : 'DIO001',
          severity: part.kind === 'led' ? 'warning' : 'info', title: `${name} is reverse-biased`,
          detail: 'Its cathode is at a higher voltage than its anode. The junction is blocking current.',
          contacts: ends,
        });
      }
    }
    if (part.kind === 'capacitor') {
      const drop = measureVoltage(board, power, part.from, part.to);
      if (part.kit !== 'ceramic' && drop !== undefined && drop < -0.05) {
        issues.push({
          code: 'CAP001', severity: 'warning', title: `${name} has reversed polarity`,
          detail: 'Connect the positive terminal to the higher potential. Reverse voltage can damage an electrolytic capacitor.',
          contacts: ends,
        });
      }
      if (drop !== undefined && Math.abs(drop) > capacitorRatedVoltage(part)) {
        issues.push({
          code: 'CAP002', severity: 'warning', title: `${name} exceeds its voltage rating`,
          detail: `The measured voltage is ${drop.toFixed(2)} V. Use a capacitor rated above the applied voltage.`,
          contacts: ends,
        });
      }
    }
  }
  if (!settings.enabled && positive && negative) {
    issues.push({
      code: 'PWR003', severity: 'info', title: 'Supply output is off',
      detail: 'Enable the output when you are ready to measure the live circuit.', contacts: [positive, negative],
    });
  } else if (power.mode === 'CC' && !power.shorted) {
    issues.push({
      code: 'PWR004', severity: 'info', title: 'Supply is limiting current',
      detail: `The output is adjusting its voltage to stay within ${settings.currentLimit} mA.`,
      contacts: [positive, negative].filter(contact => contact !== undefined),
    });
  }
  return issues;
}

export function testPushbutton(board: Breadboard, settings: SupplySettings, button: Pushbutton, led: Led): CircuitDiagnostic {
  const { positive, negative } = board.leads;
  const contacts = [...partContacts(button), ...partContacts(led)];
  if (!positive || !negative || settings.voltage <= 0) {
    return {
      code: 'SW001', severity: 'info', title: 'Set up the supply to run this test',
      detail: 'Connect both supply leads and set a voltage above 0 V.', contacts,
    };
  }
  // The test owns a separate switch state and uses the configured setpoints.
  const copy = new Breadboard(board.layout);
  Object.assign(copy.environment, board.environment);
  for (const part of board.parts) {
    copy.insertPart(part);
    copy.setState(part, board.state(part));
    if (isAdjustable(part)) copy.setPosition(part, board.position(part));
  }
  copy.connectLead('positive', positive);
  copy.connectLead('negative', negative);
  const testSettings = { ...settings, enabled: true };
  const released = readSupply(copy, testSettings);
  copy.setPressed(button, true);
  const pressed = readSupply(copy, testSettings);
  if (released.shorted || pressed.shorted) {
    if (released.shorted) copy.setPressed(button, false);
    return {
      code: 'SW002', severity: 'error', title: released.shorted ? 'Supply is shorted with the button released' : 'Pressing the button shorts the supply',
      detail: 'Separate the highlighted path between the supply leads before testing the LED.',
      contacts: trace(wires(copy, true), positive, negative) ?? contacts,
    };
  }
  const off = released.branchCurrents.get(led) ?? 0;
  const on = pressed.branchCurrents.get(led) ?? 0;
  const readings = `Released ${off.toFixed(3)} mA · Pressed ${on.toFixed(3)} mA.`;
  if (off > 0) {
    const path = wires(copy, false);
    for (const [part, current] of released.branchCurrents) {
      const [first, second] = partContacts(part);
      if (current > 0) addEdge(path, first, second);
      if (current < 0) addEdge(path, second, first);
    }
    for (const [part, [emitter, , collector]] of released.pinCurrents) {
      if (part.kind === 'transistor' && collector > 0 && emitter < 0) addEdge(path, part.collector, part.emitter);
    }
    const supplyPath = trace(path, positive, led.anode);
    return {
      code: 'SW003', severity: 'warning', title: 'LED is already on with the button released',
      detail: `${readings} ${supplyPath
        ? 'A powered path bypasses this button. Check where the button connects to the LED path.'
        : 'Check for stored charge or another path feeding the LED while the button is released.'}`,
      contacts: [...new Set([...partContacts(led), ...(supplyPath ?? []),
        ...(trace(path, led.cathode, negative) ?? []), ...partContacts(button)])],
    };
  }
  if (on <= 0) {
    return {
      code: 'SW004', severity: 'warning', title: 'LED stays off when the button is pressed',
      detail: `${readings} Check the circuit path, LED polarity, and voltage setpoint.`, contacts,
    };
  }
  return {
    code: 'SW005', severity: 'pass', title: 'LED follows the pushbutton',
    detail: `${readings} The LED is off when released and on when pressed.`, contacts,
  };
}
