import { partContacts, type Breadboard, type CircuitBranch, type CircuitDevice, type Contact, type DynamicState } from './breadboard';
import { elementCurrent, solveCircuit, type CircuitElement } from './circuit-solver';
import { dynamicState, stampPart, timerLatch, type ModeledPart } from './component-models';

export interface SupplySettings {
  enabled: boolean;
  voltage: number;
  currentLimit: number; // mA
}

export interface SupplyReadback {
  mode: 'Off' | 'CV' | 'CC' | 'EXT';
  voltage: number;
  current: number; // mA
  shorted: boolean;
  converged: boolean;
  nodeVoltages: ReadonlyMap<string, number>;
  nodeReferences: ReadonlyMap<string, 'supply' | number>;
  branchCurrents: ReadonlyMap<CircuitBranch, number>; // mA from first terminal to second
  pinCurrents: ReadonlyMap<CircuitDevice, readonly number[]>; // mA entering each pin
  transientActive: boolean;
}

export interface VoltageProbe { red: Contact; black: Contact }

export const defaultSupplySettings: Readonly<SupplySettings> = { enabled: false, voltage: 5, currentLimit: 10 };
export const currentLimitRange = { min: 1, max: 1500, step: 1 };
export const voltmeterOhms = 10e6;

export function measureVoltage(board: Breadboard, readback: SupplyReadback, red: Contact, black: Contact): number | undefined {
  if (!readback.converged) return;
  const redVoltage = readback.nodeVoltages.get(red.strip);
  const blackVoltage = readback.nodeVoltages.get(black.strip);
  if (redVoltage !== undefined && blackVoltage !== undefined &&
      readback.nodeReferences.get(red.strip) === readback.nodeReferences.get(black.strip)) {
    return redVoltage - blackVoltage;
  }
  if (board.connectedStrips(red).has(black.strip)) return 0;
}

const currentFloor = 1e-6;
const previewSeconds = 1 / 60;
const minimumStep = 1e-9;
const maximumStep = 1 / 30;
type Graph = Map<number, Set<number>>;
type Reference = 'supply' | number;
type States = ReadonlyMap<ModeledPart, DynamicState>;
interface CircuitStamp {
  part: ModeledPart;
  terminals: number[];
  state: DynamicState;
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

function solveStep(board: Breadboard, settings: SupplySettings, seconds: number, before?: States, probe?: VoltageProbe,
  warm?: SupplyReadback, batteryOhms?: number) {
  const topology: Graph = new Map();
  const nodesByStrip = new Map<string, number>();
  let nodeCount = 0;
  function nodeOf(contact: Contact): number {
    const known = nodesByStrip.get(contact.strip);
    if (known !== undefined) return known;
    const node = nodeCount++;
    for (const strip of board.connectedStrips(contact, false)) nodesByStrip.set(strip, node);
    return node;
  }

  const { positive, negative } = board.leads;
  const high = positive ? nodeOf(positive) : nodeCount++;
  const low = negative ? nodeOf(negative) : nodeCount++;
  const stamps = board.parts.flatMap<CircuitStamp>(part => {
    if (part.kind === 'jumper' || part.kind === 'pushbutton') return [];
    const terminals = partContacts(part).map(nodeOf);
    const state = before?.get(part) ?? board.state(part);
    const elements = stampPart(part, terminals, board, state, seconds);
    for (const element of elements) link(topology, element.from, element.to);
    return [{ part, terminals, state, elements }];
  });

  const energized = stamps.filter(({ part }) => part.kind === 'capacitor' || part.kind === 'battery' ||
    part.kind === 'motor' || part.kind === 'pump' || part.kind === 'relay' || part.kind === 'mosfet' ||
    (part.kind === 'buzzer' && part.drive === 'passive'));
  const elements = stamps.flatMap(stamp => stamp.elements).filter(element => element.from !== element.to);
  const battery = settings.enabled && batteryOhms !== undefined
    ? { from: high, to: low, conductance: 1000 / batteryOhms, historyVoltage: settings.voltage } : undefined;
  if (battery && high !== low) {
    elements.push(battery);
    link(topology, high, low);
  }
  let meterElement: CircuitElement | undefined;
  if (probe) {
    const from = nodeOf(probe.red), to = nodeOf(probe.black);
    if (from !== to) {
      meterElement = { from, to, conductance: 1000 / voltmeterOhms };
      elements.push(meterElement);
      link(topology, from, to);
    }
  }
  const sourceNodes = settings.enabled ? [high, low] : [];
  const referenced = reachable(sourceNodes, topology);
  const fixed = new Map<number, number>();
  for (const node of sourceNodes) fixed.set(node, 0);
  for (const { terminals: [first, second] } of energized) {
    if (referenced.has(first)) continue;
    fixed.set(second, 0);
    for (const node of reachable([second], topology)) referenced.add(node);
  }
  for (let node = 0; node < nodeCount; node++) {
    if (!referenced.has(node)) fixed.set(node, 0);
  }
  let initial: Float64Array | undefined;
  if (warm?.converged) {
    initial = new Float64Array(nodeCount);
    for (const [strip, node] of nodesByStrip) initial[node] = warm.nodeVoltages.get(strip) ?? initial[node];
  }

  function measure(setpoint: number | undefined, initial?: Float64Array) {
    if (settings.enabled && !battery) {
      if (setpoint === undefined) fixed.delete(high);
      else fixed.set(high, setpoint);
    }
    if (battery && high !== low) fixed.delete(high);
    const { potentials, converged } = solveCircuit(elements, nodeCount, fixed, initial);
    let current = 0;
    if (battery) current = -elementCurrent(battery, potentials);
    else if (settings.enabled && high !== low) {
      for (const element of elements) {
        if (element.from === high) current += elementCurrent(element, potentials);
        if (element.to === high) current -= elementCurrent(element, potentials);
      }
    }
    return { voltage: settings.enabled ? potentials[high] - potentials[low] : 0, current, potentials, converged };
  }

  const shorted = settings.enabled && high === low && settings.voltage > 0;
  const setpoint = settings.enabled && !shorted ? settings.voltage : 0;
  function limitedSample(initial?: Float64Array) {
    let sample = measure(setpoint, initial);
    if (battery) return { mode: 'CV' as const, sample };
    // This source has reverse protection. It cannot sink current to hold its setpoint.
    if (sample.current < -currentFloor) return { mode: 'EXT' as const, sample: measure(undefined, sample.potentials) };
    if (!shorted && sample.current > settings.currentLimit + currentFloor) {
      let minimum = 0;
      let maximum = sample.voltage;
      const atZero = measure(minimum, sample.potentials);
      if (atZero.current > settings.currentLimit + currentFloor) {
        return { mode: 'EXT' as const, sample: measure(undefined, atZero.potentials) };
      }
      for (let step = 0; step < 22; step++) {
        const candidate = measure((minimum + maximum) / 2, sample.potentials);
        sample = candidate;
        if (candidate.current > settings.currentLimit) maximum = candidate.voltage;
        else minimum = candidate.voltage;
      }
      return { mode: 'CC' as const, sample: measure(minimum, sample.potentials) };
    }
    return { mode: shorted ? 'CC' as const : 'CV' as const, sample };
  }

  let { mode, sample } = limitedSample(initial);
  if (initial && !sample.converged) ({ mode, sample } = limitedSample());
  const next = new Map<ModeledPart, DynamicState>();
  let switched = false;
  for (const { part, terminals, state } of stamps) {
    if (part.kind !== 'timer') continue;
    const value = timerLatch(terminals, sample.potentials, state.value);
    next.set(part, { ...state, value });
    if (value !== state.value) switched = true;
  }

  const branchCurrents = new Map<CircuitBranch, number>();
  const pinCurrents = new Map<CircuitDevice, readonly number[]>();
  const conducting: Graph = new Map();
  if (meterElement) link(conducting, meterElement.from, meterElement.to);
  let transientActive = switched;
  for (const { part, terminals, state, elements } of stamps) {
    for (const element of elements) {
      if (element.from === element.to) continue;
      const current = elementCurrent(element, sample.potentials);
      if ((element.knee === undefined && !element.law && element.conductance > 0) || Math.abs(current) > currentFloor) {
        link(conducting, element.from, element.to);
      }
    }
    const entering = terminals.map(() => 0);
    const shared = new Set(terminals).size !== terminals.length;
    // Distinct pins sharing a board node still have distinct device currents.
    const pinElements = shared ? stampPart(part, terminals.map((_, index) => index), board, state, seconds)
      : elements;
    const voltages = shared ? Float64Array.from(terminals, node => sample.potentials[node]) : sample.potentials;
    for (const element of pinElements) {
      const current = elementCurrent(element, voltages);
      entering[shared ? element.from : terminals.indexOf(element.from)] += current;
      entering[shared ? element.to : terminals.indexOf(element.to)] -= current;
    }
    for (let index = 0; index < entering.length; index++) {
      if (Math.abs(entering[index]) < currentFloor) entering[index] = 0;
    }
    if ('pins' in part || part.kind === 'transistor') pinCurrents.set(part, entering);
    else branchCurrents.set(part, entering[0]);

    const chargeElement = elements[0];
    if (!chargeElement) continue;
    const current = elementCurrent(chargeElement, sample.potentials);
    const updated = dynamicState(part, state, terminals, sample.potentials, current, seconds);
    if (updated) {
      next.set(part, updated);
      const scale = Math.min(1, seconds / previewSeconds);
      if (Math.abs(updated.voltage - state.voltage) > 1e-6 * scale ||
          Math.abs(updated.value - state.value) > 1e-6 * scale || Math.abs(updated.current - state.current) > 1e-3 * scale ||
          (updated.switchTime ?? 0) > 0) transientActive = true;
    }
  }

  const references = new Map<number, Reference>();
  for (const node of reachable(sourceNodes, conducting)) references.set(node, 'supply');
  for (const { terminals: [first, second] } of energized) {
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
  const power: SupplyReadback = {
    mode: settings.enabled ? mode : 'Off',
    voltage: sample.voltage,
    current: battery ? sample.current : shorted ? settings.currentLimit : mode === 'EXT' ? 0 : Math.max(0, sample.current),
    shorted, converged: sample.converged, nodeVoltages, nodeReferences,
    branchCurrents: sample.converged ? branchCurrents : new Map(),
    pinCurrents: sample.converged ? pinCurrents : new Map(), transientActive,
  };
  return { power, next };
}

function acceptStep(board: Breadboard, states: States): void {
  for (const [part, state] of states) board.setState(part, state);
}

export function readSupply(board: Breadboard, settings: SupplySettings, elapsedSeconds?: number, probe?: VoltageProbe,
  batteryOhms?: number): SupplyReadback {
  const step = solveStep(board, settings, elapsedSeconds ?? previewSeconds, undefined, probe, undefined, batteryOhms);
  if (elapsedSeconds !== undefined && step.power.converged) acceptStep(board, step.next);
  return step.power;
}

export function advanceSupply(board: Breadboard, settings: SupplySettings, power: SupplyReadback, duration: number,
  suggestedStep: number, onStep: (sample: SupplyReadback, seconds: number) => void = () => {}, budgetMs = Infinity,
  probe?: VoltageProbe, batteryOhms?: number) {
  let remaining = duration;
  const started = performance.now();
  // Compare one implicit step with two half steps, retaining the more
  // accurate result. Limit work per frame without taking unresolved steps.
  // A floating-point leftover below the minimum step can change no state at
  // double precision, which would falsely report a finished transient.
  for (let attempt = 0; attempt < 96 && remaining >= minimumStep && power.transientActive; attempt++) {
    if (attempt > 0 && performance.now() - started > budgetMs) break;
    const seconds = Math.min(remaining, suggestedStep);
    const coarse = solveStep(board, settings, seconds, undefined, probe, power, batteryOhms);
    const middle = solveStep(board, settings, seconds / 2, undefined, probe, power, batteryOhms);
    const fine = solveStep(board, settings, seconds / 2, middle.next, probe, middle.power, batteryOhms);
    if (!coarse.power.converged || !middle.power.converged || !fine.power.converged) {
      if (seconds > minimumStep) {
        suggestedStep = Math.max(minimumStep, seconds / 2);
        continue;
      }
      power = { ...fine.power, converged: false, transientActive: false };
      break;
    }
    let error = 0;
    for (const [part, state] of fine.next) {
      const other = coarse.next.get(part)!;
      const chargeError = Math.abs(state.voltage - other.voltage) / (0.002 + 0.002 * Math.abs(state.voltage));
      const edgeStep = part.kind === 'timer' ? 2e-6 : part.kind === 'relay' ? 2e-5 : undefined;
      const stateError = Math.abs(state.value - other.value) / (edgeStep ? 0.5 : 0.002);
      const delayError = Math.abs((state.switchTime ?? 0) - (other.switchTime ?? 0)) / 50e-6;
      error = Math.max(error, chargeError, stateError, delayError);
      if (edgeStep && state.value !== middle.next.get(part)?.value) {
        // Resolve the edge before the switched output feeds another component.
        error = Math.max(error, seconds / edgeStep);
      }
    }
    if (error > 1 && seconds > minimumStep) {
      suggestedStep = Math.max(minimumStep, seconds / 2);
      continue;
    }
    acceptStep(board, fine.next);
    power = fine.power;
    remaining -= seconds;
    onStep(middle.power, seconds / 2);
    onStep(power, seconds / 2);
    suggestedStep = Math.min(maximumStep, seconds * (error < 0.12 ? 2 : 1));
  }
  return { power, suggestedStep, simulated: duration - remaining };
}
