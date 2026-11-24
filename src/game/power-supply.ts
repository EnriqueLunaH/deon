import { partContacts, type Breadboard, type CircuitBranch, type Contact } from './breadboard';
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
  nodeVoltages: ReadonlyMap<string, number>; // by breadboard strip, relative to the negative output
  branchCurrents: ReadonlyMap<CircuitBranch, number>; // mA from first terminal to second
}

export const defaultSupplySettings: Readonly<SupplySettings> = { enabled: false, voltage: 5, currentLimit: 10 };
export const currentLimitRange = { min: 1, max: 100, step: 1 };

export function measureVoltage(board: Breadboard, readback: SupplyReadback, red: Contact, black: Contact): number | undefined {
  const redVoltage = readback.nodeVoltages.get(red.strip);
  const blackVoltage = readback.nodeVoltages.get(black.strip);
  if (redVoltage !== undefined && blackVoltage !== undefined) return redVoltage - blackVoltage;
  if (board.connectedStrips(red).has(black.strip)) return 0;
}

// Piecewise-linear approximation for the simulated LEDs. Black is a lens tint.
const kneeVoltage: Record<PartColor, number> = {
  red: 1.7, blue: 2.7, green: 2, yellow: 1.9, orange: 1.8, purple: 2.8, black: 1.8,
};

interface Branch {
  part: CircuitBranch;
  from: number;
  to: number;
  conductance: number; // mA/V
  knee?: number;
}

function overdrive(branch: Branch, potentials: Float64Array): number {
  const drop = potentials[branch.from] - potentials[branch.to];
  return branch.knee === undefined ? drop : Math.max(0, drop - branch.knee);
}

function link<T>(graph: Map<T, T[]>, a: T, b: T): void {
  const adjacent = graph.get(a) ?? [];
  adjacent.push(b);
  graph.set(a, adjacent);
}

function reachable<T>(roots: readonly T[], graph: ReadonlyMap<T, readonly T[]>): Set<T> {
  const visited = new Set(roots);
  for (const node of visited) {
    for (const next of graph.get(node) ?? []) visited.add(next);
  }
  return visited;
}

function solveSymmetric(matrix: Float64Array[], rhs: Float64Array): Float64Array {
  // Factor the symmetric positive-definite matrix in place with Cholesky.
  for (let i = 0; i < rhs.length; i++) {
    for (let j = 0; j <= i; j++) {
      let entry = matrix[i][j];
      for (let k = 0; k < j; k++) entry -= matrix[i][k] * matrix[j][k];
      matrix[i][j] = i === j ? Math.sqrt(entry) : entry / matrix[j][j];
    }
    for (let j = 0; j < i; j++) rhs[i] -= matrix[i][j] * rhs[j];
    rhs[i] /= matrix[i][i];
  }
  for (let i = rhs.length - 1; i >= 0; i--) {
    for (let j = i + 1; j < rhs.length; j++) rhs[i] -= matrix[j][i] * rhs[j];
    rhs[i] /= matrix[i][i];
  }
  return rhs;
}

function solveVoltages(branches: readonly Branch[], nodeCount: number, voltage: number): Float64Array {
  let potentials = new Float64Array(nodeCount);
  if (voltage === 0) return potentials;
  potentials.fill(voltage / 2, 2);
  potentials[0] = voltage;

  const size = nodeCount - 2;
  const energy = (values: Float64Array) => branches.reduce((sum, branch) =>
    sum + 0.5 * branch.conductance * overdrive(branch, values) ** 2, 0);

  // The gradient is the net current leaving each internal node. A small
  // diagonal term stabilizes the Newton step when an LED cuts off an island.
  for (let iteration = 0; iteration < 96 && size > 0; iteration++) {
    const imbalance = new Float64Array(size);
    const matrix = Array.from({ length: size }, (_, i) => {
      const row = new Float64Array(size);
      row[i] = 1e-7;
      return row;
    });
    for (const branch of branches) {
      const drop = overdrive(branch, potentials);
      if (branch.knee !== undefined && drop === 0) continue;
      const from = branch.from - 2;
      const to = branch.to - 2;
      const g = branch.conductance;
      if (from >= 0) {
        imbalance[from] += g * drop;
        matrix[from][from] += g;
      }
      if (to >= 0) {
        imbalance[to] -= g * drop;
        matrix[to][to] += g;
      }
      if (from >= 0 && to >= 0) {
        matrix[from][to] -= g;
        matrix[to][from] -= g;
      }
    }
    if (imbalance.every(value => Math.abs(value) <= 1e-7)) break;

    const direction = solveSymmetric(matrix, imbalance.map(value => -value));
    const before = energy(potentials);
    const slope = imbalance.reduce((sum, value, i) => sum + value * direction[i], 0);
    for (let fraction = 1; fraction >= 2 ** -40; fraction /= 2) {
      const candidate = potentials.map((value, i) => i < 2 ? value : value + fraction * direction[i - 2]);
      if (energy(candidate) <= before + 0.0001 * fraction * slope) {
        potentials = candidate;
        break;
      }
    }
  }
  return potentials;
}

export function readSupply(board: Breadboard, settings: SupplySettings): SupplyReadback {
  const open: SupplyReadback = {
    mode: settings.enabled ? 'CV' : 'Off',
    voltage: settings.enabled ? settings.voltage : 0,
    current: 0,
    shorted: false,
    nodeVoltages: new Map(),
    branchCurrents: new Map(),
  };
  const parts = board.parts.filter(part => part.kind === 'led' || part.kind === 'resistor');
  const { positive, negative } = board.leads;
  if (!settings.enabled || (!positive && !negative)) {
    return { ...open, branchCurrents: new Map(parts.map(part => [part, 0])) };
  }

  const nets = new Map<string, string>();
  function netOf(contact: Contact): string {
    const known = nets.get(contact.strip);
    if (known !== undefined) return known;
    for (const strip of board.connectedStrips(contact)) nets.set(strip, contact.strip);
    return contact.strip;
  }

  const high = positive ? netOf(positive) : 'open-positive';
  const low = negative ? netOf(negative) : 'open-negative';
  const graph = new Map<string, string[]>();
  const connections = parts.map(part => {
    const [first, second] = partContacts(part);
    const from = netOf(first);
    const to = netOf(second);
    link(graph, from, to);
    link(graph, to, from);
    return { part, from, to };
  });
  const relevant = reachable([high, low], graph);
  const indices = new Map<string, number>([[high, 0], [low, 1]]);
  let nodeCount = 2;
  for (const net of relevant) {
    if (!indices.has(net)) indices.set(net, nodeCount++);
  }
  const branches: Branch[] = [];
  for (const { part, from, to } of connections) {
    if (from === to || !relevant.has(from)) continue;
    branches.push({
      part, from: indices.get(from)!, to: indices.get(to)!,
      conductance: part.kind === 'led' ? 40 : 1000 / part.ohms,
      knee: part.kind === 'led' ? kneeVoltage[part.color] : undefined,
    });
  }

  function measure(voltage: number) {
    const potentials = solveVoltages(branches, nodeCount, voltage);
    const currents = branches.map(branch => branch.conductance * overdrive(branch, potentials));
    let current = 0;
    for (let i = 0; i < branches.length; i++) {
      if (branches[i].from === 0) current += currents[i];
      if (branches[i].to === 0) current -= currents[i];
    }
    return { voltage, current: Math.max(0, current), potentials, currents };
  }

  let sample = measure(high === low ? 0 : settings.voltage);
  const shorted = high === low && settings.voltage > 0;
  const limited = shorted || sample.current > settings.currentLimit;
  if (limited && !shorted) {
    let ceiling = sample.voltage;
    sample = measure(0);
    for (let step = 0; step < 24; step++) {
      const attempt = measure((sample.voltage + ceiling) / 2);
      if (attempt.current > settings.currentLimit) ceiling = attempt.voltage;
      else sample = attempt;
    }
  }

  const branchCurrents = new Map<CircuitBranch, number>(parts.map(part => [part, 0]));
  const conducting = new Map<number, number[]>();
  for (let i = 0; i < branches.length; i++) {
    const { part, from, to } = branches[i];
    const current = Math.abs(sample.currents[i]) < 1e-6 ? 0 : sample.currents[i];
    branchCurrents.set(part, current);
    if (part.kind === 'resistor' || current > 0) {
      link(conducting, from, to);
      link(conducting, to, from);
    }
  }
  const referenced = reachable([0, 1], conducting);
  const nodeVoltages = new Map<string, number>();
  for (const [strip, net] of nets) {
    const index = indices.get(net);
    if (index !== undefined && referenced.has(index)) nodeVoltages.set(strip, sample.potentials[index]);
  }
  return {
    mode: limited ? 'CC' : 'CV',
    voltage: sample.voltage,
    current: shorted ? settings.currentLimit : sample.current,
    shorted, nodeVoltages, branchCurrents,
  };
}
