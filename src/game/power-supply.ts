import { partContacts, type Breadboard, type CircuitBranch, type Contact, type Transistor } from './breadboard';
import { elementCurrent, solveCircuit, type CircuitElement } from './circuit-solver';
import { sensorResistance, type CircuitEnvironment } from './component-models';
import type { PartColor } from './inventory';

export interface SupplySettings {
  enabled: boolean;
  voltage: number;
  currentLimit: number; // mA
}

export interface SupplyReadback {
  mode: 'Off' | 'CV' | 'CC';
  voltage: number;
  current: number; // mA
  shorted: boolean;
  nodeVoltages: ReadonlyMap<string, number>;
  nodeReferences: ReadonlyMap<string, 'supply' | number>;
  branchCurrents: ReadonlyMap<CircuitBranch, number>; // mA from first terminal to second
  transistorCurrents: ReadonlyMap<Transistor, readonly [number, number, number]>; // mA entering E, B, C
  capacitorsMoving: boolean;
}

export const defaultSupplySettings: Readonly<SupplySettings> = { enabled: false, voltage: 5, currentLimit: 10 };
export const currentLimitRange = { min: 1, max: 100, step: 1 };

export function measureVoltage(board: Breadboard, readback: SupplyReadback, red: Contact, black: Contact): number | undefined {
  const redVoltage = readback.nodeVoltages.get(red.strip);
  const blackVoltage = readback.nodeVoltages.get(black.strip);
  if (redVoltage !== undefined && blackVoltage !== undefined &&
      readback.nodeReferences.get(red.strip) === readback.nodeReferences.get(black.strip)) {
    return redVoltage - blackVoltage;
  }
  if (board.connectedStrips(red).has(black.strip)) return 0;
}

// Black is a lens tint. Knee voltages model the typical forward region.
const kneeVoltage: Record<PartColor, number> = {
  red: 1.7, blue: 2.7, green: 2, yellow: 1.9, orange: 1.8, purple: 2.8, black: 1.8,
};
const currentFloor = 1e-6;

type Graph = Map<number, Set<number>>;
type Reference = 'supply' | number;
interface CircuitStamp {
  part: CircuitBranch | Transistor;
  terminals: number[];
  elements: CircuitElement[];
}

function link(graph: Graph, first: number, second: number): void {
  if (first === second) return;
  if (!graph.has(first)) graph.set(first, new Set());
  if (!graph.has(second)) graph.set(second, new Set());
  graph.get(first)!.add(second);
  graph.get(second)!.add(first);
}

function reachable(roots: readonly number[], graph: Graph): Set<number> {
  const visited = new Set(roots);
  for (const node of visited) {
    for (const next of graph.get(node) ?? []) visited.add(next);
  }
  return visited;
}

function twoTerminalElement(part: CircuitBranch, from: number, to: number, environment: CircuitEnvironment,
  historyVoltage: number, seconds: number): CircuitElement {
  switch (part.kind) {
    case 'led': return { from, to, conductance: 40, knee: kneeVoltage[part.color] };
    case 'diode': return { from, to, conductance: 70, knee: 0.62 };
    case 'resistor': return { from, to, conductance: 1000 / part.ohms };
    case 'sensor': return { from, to, conductance: 1000 / sensorResistance(part.sensor, environment) };
    case 'capacitor': return { from, to, conductance: part.microfarads / (1000 * seconds), historyVoltage };
  }
}

function transistorElements(emitter: number, base: number, collector: number): CircuitElement[] {
  // Piecewise-linear Ebers–Moll approximation. The two junctions drive
  // transport currents in opposite directions, including in saturation.
  const knee = 0.65;
  const forwardAlpha = 100 / 101;
  const reverseAlpha = 2 / 3;
  const forwardSlope = 100;
  const reverseSlope = forwardSlope * forwardAlpha / reverseAlpha;
  return [
    { from: base, to: emitter, knee, conductance: forwardSlope * (1 - forwardAlpha) },
    { from: base, to: collector, knee, conductance: reverseSlope * (1 - reverseAlpha) },
    { from: collector, to: emitter, control: [base, emitter], knee, conductance: forwardSlope * forwardAlpha },
    { from: emitter, to: collector, control: [base, collector], knee, conductance: reverseSlope * reverseAlpha },
  ];
}

export function readSupply(board: Breadboard, settings: SupplySettings, elapsedSeconds?: number): SupplyReadback {
  const seconds = elapsedSeconds ?? 1 / 60;
  const topology: Graph = new Map();
  const nodesByStrip = new Map<string, number>();
  let nodeCount = 0;
  function nodeOf(contact: Contact): number {
    const known = nodesByStrip.get(contact.strip);
    if (known !== undefined) return known;
    const node = nodeCount++;
    for (const strip of board.connectedStrips(contact)) nodesByStrip.set(strip, node);
    return node;
  }
  const { positive, negative } = board.leads;
  const high = positive ? nodeOf(positive) : nodeCount++;
  const low = negative ? nodeOf(negative) : nodeCount++;
  const stamps = board.parts.flatMap<CircuitStamp>(part => {
    if (part.kind === 'jumper' || part.kind === 'pushbutton') return [];
    const terminals = partContacts(part).map(nodeOf);
    const [first, second, third] = terminals;
    link(topology, first, second);
    if (part.kind === 'transistor') {
      link(topology, first, third);
      return [{ part, terminals, elements: transistorElements(first, second, third) }];
    }
    const charge = part.kind === 'capacitor' ? board.chargeVoltage(part) : 0;
    return [{ part, terminals, elements: [twoTerminalElement(part, first, second, board.environment, charge, seconds)] }];
  });

  const capacitorStamps = stamps.filter(stamp => stamp.part.kind === 'capacitor');
  const elements = stamps.flatMap(stamp => stamp.elements).filter(element => element.from !== element.to);
  const sourceNodes = settings.enabled ? [high, low] : [];
  const referenced = reachable(sourceNodes, topology);
  // A charged capacitor can power an island with the supply disconnected.
  // Fix an arbitrary reference inside each floating island that has a cap.
  const fixed = new Map<number, number>();
  for (const node of sourceNodes) fixed.set(node, 0);
  for (const { terminals } of capacitorStamps) {
    const [first, second] = terminals;
    if (referenced.has(first)) continue;
    fixed.set(second, 0);
    for (const node of reachable([second], topology)) referenced.add(node);
  }
  for (let node = 0; node < nodeCount; node++) {
    if (!referenced.has(node)) fixed.set(node, 0);
  }

  function measure(voltage: number, initial?: Float64Array) {
    if (settings.enabled) fixed.set(high, voltage);
    const potentials = solveCircuit(elements, nodeCount, fixed, initial);
    let current = 0;
    if (settings.enabled && high !== low) {
      for (const element of elements) {
        if (element.from === high) current += elementCurrent(element, potentials);
        if (element.to === high) current -= elementCurrent(element, potentials);
      }
    }
    return { voltage, current: Math.max(0, current), potentials };
  }

  const shorted = settings.enabled && high === low && settings.voltage > 0;
  let sample = measure(settings.enabled && !shorted ? settings.voltage : 0);
  const limited = shorted || sample.current > settings.currentLimit + currentFloor;
  if (limited && !shorted) {
    let minimum = 0;
    let maximum = sample.voltage;
    let initial = sample.potentials;
    for (let step = 0; step < 24; step++) {
      const attempt = measure((minimum + maximum) / 2, initial);
      initial = attempt.potentials;
      if (attempt.current > settings.currentLimit) maximum = attempt.voltage;
      else minimum = attempt.voltage;
    }
    sample = measure(minimum, initial);
  }

  const branchCurrents = new Map<CircuitBranch, number>();
  const transistorCurrents = new Map<Transistor, readonly [number, number, number]>();
  const conducting: Graph = new Map();
  let capacitorsMoving = false;
  for (const { part, terminals, elements } of stamps) {
    const [first, second, third] = terminals;
    const currents = elements.map(element => element.from === element.to ? 0 : elementCurrent(element, sample.potentials));
    if (part.kind === 'transistor') {
      const [be, bc, forward, reverse] = currents;
      const transport = forward - reverse;
      transistorCurrents.set(part, [-be - transport, be + bc, transport - bc]);
      if (be > currentFloor) link(conducting, first, second);
      if (bc > currentFloor) link(conducting, second, third);
      if (Math.abs(transport) > currentFloor) link(conducting, first, third);
      continue;
    }

    const current = Math.abs(currents[0]) < currentFloor ? 0 : currents[0];
    branchCurrents.set(part, current);
    if (part.kind !== 'led' && part.kind !== 'diode' || current > 0) link(conducting, first, second);
    if (part.kind === 'capacitor') {
      const voltage = sample.potentials[first] - sample.potentials[second];
      if (Math.abs(voltage - board.chargeVoltage(part)) > 1e-6) capacitorsMoving = true;
      if (elapsedSeconds !== undefined) board.setChargeVoltage(part, voltage);
    }
  }

  const references = new Map<number, Reference>();
  for (const node of reachable(sourceNodes, conducting)) references.set(node, 'supply');
  for (const { terminals: [first, second] } of capacitorStamps) {
    if (references.has(first)) continue;
    for (const node of reachable([first], conducting)) references.set(node, second);
  }
  const nodeVoltages = new Map<string, number>();
  const nodeReferences = new Map<string, Reference>();
  for (const [strip, node] of nodesByStrip) {
    const reference = references.get(node);
    if (reference === undefined) continue;
    nodeReferences.set(strip, reference);
    nodeVoltages.set(strip, sample.potentials[node] - sample.potentials[reference === 'supply' ? low : reference]);
  }
  return {
    mode: !settings.enabled ? 'Off' : limited ? 'CC' : 'CV',
    voltage: sample.voltage,
    current: shorted ? settings.currentLimit : sample.current,
    shorted, nodeVoltages, nodeReferences, branchCurrents, transistorCurrents, capacitorsMoving,
  };
}
