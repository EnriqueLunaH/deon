import type { BoardPart, Breadboard, Capacitor, CircuitBranch, CircuitDevice, DynamicState } from './breadboard';
import type { CircuitElement } from './circuit-solver';
import type { PartColor, SoilSensorType } from './inventory';
import { diode, ledJunction, npn, rectifierDiode, switchingDiode } from './semiconductor-models';

export const environmentRanges = {
  lux: { min: 1, max: 1000, initial: 10 },
  celsius: { min: 0, max: 80, initial: 25 },
  soilMoisture: { min: 0, max: 100, initial: 35 },
};

export type CircuitEnvironment = Record<keyof typeof environmentRanges, number>;
export const environmentKeys = ['lux', 'celsius', 'soilMoisture'] as const;

export function sensorResistance(sensor: 'light' | 'temperature', environment: CircuitEnvironment): number {
  if (sensor === 'light') return 10000 * (10 / environment.lux) ** 0.65;
  return 10000 * Math.exp(3977 * (1 / (environment.celsius + 273.15) - 1 / 298.15));
}

export function formatResistance(ohms: number): string {
  if (ohms < 1000) return `${Math.round(ohms)} Ω`;
  return `${(ohms / 1000).toPrecision(3)} kΩ`;
}

export function capacitorRatedVoltage(part: Capacitor): number {
  return part.kit === 'ceramic' ? 50 : 25;
}

export type ModeledPart = CircuitBranch | CircuitDevice;

const ledAt10mA: Record<PartColor, number> = {
  red: 1.9, blue: 3.1, green: 2.1, yellow: 2, orange: 2, purple: 3.15, black: 1.95, white: 3.1,
};
const branch = (from: number, to: number, ohms: number, historyVoltage = 0): CircuitElement =>
  ({ from, to, conductance: 1000 / ohms, historyVoltage });
const junction = (from: number, to: number, knee: number, ohms: number): CircuitElement =>
  ({ from, to, conductance: 1000 / ohms, knee });

function capacitance(part: BoardPart): { farads: number; series: number; leakage: number } | undefined {
  if (part.kind === 'buzzer' && part.drive === 'passive') return { farads: 12e-9, series: 15, leakage: 10e6 };
  if (part.kind !== 'capacitor') return;
  const farads = part.microfarads * 1e-6;
  if (part.kit === 'ceramic') return { farads, series: 0.15, leakage: 1e9 };
  if (!part.kit) return { farads, series: 0, leakage: Infinity };
  return { farads, series: Math.max(0.12, 12 / part.microfarads), leakage: 25 / Math.max(3e-6, 0.01 * 25 * farads) };
}

// Representative fit to the unloaded 4.5 V and 6 V measurements for the Adafruit TT motor.
const motor = { resistance: 4, inductance: 0.0005, mechanicalTime: 2.4, dragOhms: 296, frictionAmps: 0.142, rpmPerVolt: 250 / 5.36 };
const pump = { resistance: 7.5, inductance: 0.001, mechanicalTime: 0.24, dragOhms: 14.7 };
const relay = { coilOhms: 70, inductance: 0.22, contactOhms: 0.1, pickupVolts: 3.75, releaseVolts: 0.5,
  operateSeconds: 0.004, releaseSeconds: 0.002 };
const mosfetCapacitance = { gateSource: 750e-12, gateDrain: 50e-12, drainSource: 220e-12 };
const lampRatedAmps = 0.06;
export const batterySpecs = { '9v': { voltage: 8.4, ohms: 1.1 }, '2aa': { voltage: 2.4, ohms: 0.16 } };

export const activeBuzzerHz = 3500;

export function motorRpm(state: DynamicState): number {
  return state.value * motor.rpmPerVolt;
}

export function pumpFlow(state: DynamicState): number {
  const ratedBackEmf = 5 * pump.dragOhms / (pump.resistance + pump.dragOhms);
  return Math.max(0, Math.min(100 / 60, 1.5 * (state.value - 0.8) / (ratedBackEmf - 0.8)));
}

export function relayThrow(state: DynamicState): 3 | 4 {
  return state.value === 1 ? 3 : 4;
}

function soilSensorElements(technology: SoilSensorType, moisture: number, input: number, ground: number,
  output: number): CircuitElement[] {
  const wetness = moisture / 100;
  const capacitive = technology === 'capacitive';
  const railLimit = capacitive ? 3.3 : 5;
  const ratio = (capacitive ? 2.85 - 1.55 * wetness : 0.22 + 3.9 * wetness) / railLimit;
  const slope = 1000 / (capacitive ? 330 : 470);
  const drivers = [true, false].map<CircuitElement>(source => ({
    from: source ? input : output, to: source ? output : ground, conductance: 0,
    law(volts) {
      const supply = volts[input] - volts[ground];
      const drive = Math.max(0, Math.min(supply, railLimit));
      const target = volts[ground] + ratio * drive;
      const sign = source ? 1 : -1;
      const current = sign * slope * (target - volts[output]);
      if (current < 0 || (!source && current === 0)) return { current: 0, derivatives: [] };
      const gain = supply > 0 && supply < railLimit ? ratio : 0;
      return { current, derivatives: [[input, sign * slope * gain], [ground, sign * slope * (1 - gain)],
        [output, -sign * slope]] };
    },
  }));
  return [junction(input, ground, 0.65, capacitive ? 900 : 150), branch(output, ground, 10e6), ...drivers];
}

function mosfetChannel(gate: number, drain: number, source: number): CircuitElement {
  const threshold = 1.75;
  const beta = 1000 / (0.035 * (5 - threshold));
  return {
    from: drain, to: source, conductance: 0,
    law(volts) {
      const reversed = volts[drain] < volts[source];
      const high = reversed ? source : drain;
      const low = reversed ? drain : source;
      const overdrive = volts[gate] - volts[low] - threshold;
      if (overdrive <= 0) return { current: 0, derivatives: [] };
      const voltage = Math.min(overdrive, volts[high] - volts[low]);
      const gain = (reversed ? -1 : 1) * beta;
      return {
        current: gain * voltage * (overdrive - voltage / 2),
        derivatives: [[gate, gain * voltage], [high, gain * (overdrive - voltage)], [low, -gain * overdrive]],
      };
    },
  };
}

function motorElement(from: number, to: number, state: DynamicState, seconds: number): CircuitElement {
  const inductive = motor.inductance / seconds;
  const ratio = seconds / motor.mechanicalTime;
  const series = motor.resistance + inductive;
  const coupled = motor.dragOhms * ratio / (1 + ratio);
  const memory = state.value / (1 + ratio);
  const friction = coupled * motor.frictionAmps;
  return { from, to, conductance: 0, law(volts) {
    const drive = volts[from] - volts[to] + inductive * state.current / 1000;
    const motion = memory + coupled * drive / series;
    const moving = Math.abs(motion) > friction;
    const slope = 1000 / (moving ? series + coupled : series);
    const current = slope * (moving ? drive - memory + Math.sign(motion) * friction : drive);
    return { current, derivatives: [[from, slope], [to, -slope]] };
  } };
}

function passElement(input: number, ground: number, output: number, setpoint: number, dropout: number,
  ohms: number, limit: number): CircuitElement {
  const slope = 1000 / ohms;
  return {
    from: input, to: output, conductance: 0,
    law(volts) {
      const available = volts[input] - volts[ground] - dropout;
      const target = Math.min(setpoint, available);
      const demand = slope * (volts[ground] + target - volts[output]);
      if (available <= 0 || demand <= 0) return { current: 0, derivatives: [] };
      if (demand >= limit) return { current: limit, derivatives: [] };
      return { current: demand, derivatives: [[available < setpoint ? input : ground, slope], [output, -slope]] };
    },
  };
}

function biasCurrent(from: number, to: number, milliamps: number, fullVoltage: number): CircuitElement {
  return { from, to, conductance: 0, law(volts) {
    const voltage = volts[from] - volts[to];
    if (voltage <= 0) return { current: 0, derivatives: [] };
    if (voltage >= fullVoltage) return { current: milliamps, derivatives: [] };
    const slope = milliamps / fullVoltage;
    return { current: slope * voltage, derivatives: [[from, slope], [to, -slope]] };
  } };
}

const amplifierGain = 100000;
const amplifierPole = 2 * Math.PI * 700000 / amplifierGain;
const amplifierSlewRate = 300000; // V/s, LM358 at unity gain

function amplifierTarget(supply: number, difference: number, previous: number, seconds: number, smoothing = 1e-6) {
  const interval = amplifierPole * seconds;
  const gain = Math.min(amplifierGain * interval / (1 + interval), 1 / (8 * smoothing));
  const raw = previous / (1 + interval) + gain * difference;
  const reachable = Math.max(previous - amplifierSlewRate * seconds, Math.min(previous + amplifierSlewRate * seconds, raw));
  const high = supply - 1.5;
  const target = Math.max(0.02, Math.min(high, reachable));
  return { target, highClipped: reachable >= high, sensitivity: raw === reachable && target === reachable ? gain : 0 };
}

function amplifierElements(positive: number, ground: number, noninverting: number, inverting: number,
  output: number, previous: number, seconds: number): CircuitElement[] {
  const slope = 1000 / 35;
  return [true, false].map(source => ({
    from: source ? positive : output, to: source ? output : ground, conductance: 0,
    continuation: true,
    law(volts, smoothing) {
      const supply = volts[positive] - volts[ground];
      if (supply < 3) return { current: 0, derivatives: [] };
      const { target, highClipped, sensitivity } = amplifierTarget(supply, volts[noninverting] - volts[inverting], previous, seconds, smoothing);
      const demand = (volts[ground] + target - volts[output]) * slope;
      const sign = source ? 1 : -1;
      const current = sign * demand;
      if (current < 0 || (!source && current === 0)) return { current: 0, derivatives: [] };
      const sink = 0.05 + Math.max(0, volts[output] - volts[ground] - 0.55) * 35;
      const limit = source ? 30 : Math.min(20, sink);
      const limitedSlope = sign * slope * (limit / (limit + current)) ** 2;
      const derivatives: [number, number][] = [[output, -limitedSlope]];
      derivatives.push([highClipped ? positive : ground, limitedSlope]);
      if (sensitivity) {
        derivatives.push([noninverting, limitedSlope * sensitivity], [inverting, -limitedSlope * sensitivity]);
      }
      if (!source && sink > 0.05 && sink < 20) {
        const sinkSlope = 35 * (current / (limit + current)) ** 2;
        derivatives.push([output, sinkSlope], [ground, -sinkSlope]);
      }
      return { current: limit * current / (limit + current), derivatives };
    },
  }));
}

export function stampPart(part: ModeledPart, pins: readonly number[], board: Breadboard, state: DynamicState,
  seconds: number): CircuitElement[] {
  const [a, b, c, d, control, , discharge, supply] = pins;
  const { celsius } = board.environment;
  const cap = capacitance(part);
  if (cap) {
    return [
      branch(a, b, cap.series + seconds / cap.farads, state.voltage),
      branch(a, b, cap.leakage),
    ];
  }

  switch (part.kind) {
    case 'led': return [ledJunction(a, b, ledAt10mA[part.color], celsius)];
    case 'diode': return [diode(a, b, part.model === 'NTE116' ? rectifierDiode : switchingDiode, celsius)];
    case 'resistor': return [branch(a, b, part.ohms)];
    case 'sensor': return [branch(a, b, sensorResistance(part.sensor, board.environment))];
    case 'soil-sensor': return soilSensorElements(part.technology, board.environment.soilMoisture, a, b, c);
    case 'capacitor': return [];
    case 'transistor': return npn(a, b, c, part.model === 'P2N2222A', celsius);
    case 'switch': return [branch(b, board.position(part) === 0 ? a : c, 0.1)];
    case 'mosfet': return [
      branch(a, c, seconds / mosfetCapacitance.gateSource, state.voltage),
      branch(a, b, seconds / mosfetCapacitance.gateDrain, state.value),
      branch(b, c, seconds / mosfetCapacitance.drainSource, state.voltage - state.value),
      branch(a, c, 1e9), mosfetChannel(a, b, c), diode(c, b, rectifierDiode, celsius),
    ];
    case 'relay': {
      const l = relay.inductance / seconds;
      return [branch(a, b, relay.coilOhms + l, -l * state.current / 1000),
        branch(c, pins[relayThrow(state)], relay.contactOhms)];
    }
    case 'potentiometer': {
      const position = board.position(part);
      return [branch(a, b, Math.max(1, 10000 * position)), branch(b, c, Math.max(1, 10000 * (1 - position)))];
    }
    case 'rgb-led': return [ledJunction(a, b, ledAt10mA.red, celsius),
      ledJunction(c, b, 3, celsius), ledJunction(d, b, ledAt10mA.blue, celsius)];
    case 'battery': {
      const { voltage, ohms } = batterySpecs[part.pack];
      return [branch(a, b, ohms, voltage)];
    }
    case 'buzzer': return [junction(a, b, 3, 1000 * 2 / 15)];
    case 'lamp': {
      const ratedOhms = part.volts / lampRatedAmps;
      return [branch(a, b, ratedOhms * (0.1 + 0.9 * state.value))];
    }
    case 'motor': return [motorElement(a, b, state, seconds)];
    case 'pump': {
      const l = pump.inductance / seconds;
      const ratio = seconds / pump.mechanicalTime;
      return [branch(a, b, pump.resistance + l + pump.dragOhms * ratio / (1 + ratio),
        state.value / (1 + ratio) - l * state.current / 1000)];
    }
    case 'regulator': return [biasCurrent(a, b, 6.5, 6), passElement(a, b, c, 5, 2, 0.03, 1500),
      diode(c, a, switchingDiode, celsius)];
    case 'op-amp': return [
      biasCurrent(supply, d, 0.7, 3),
      ...[b, c, control, pins[5]].map(pin => branch(pin, d, 10e6)),
      ...amplifierElements(supply, d, c, b, a, state.voltage, seconds),
      ...amplifierElements(supply, d, control, pins[5], discharge, state.value, seconds),
    ];
    case 'timer': {
      // The divider contributes VCC / 15 kΩ to the supply current.
      const high = state.value === 1;
      const elements = [branch(supply, control, 5000), branch(control, a, 10000),
        branch(b, a, 10e6), branch(d, a, 1e6), branch(pins[5], a, 10e6),
        junction(supply, a, high ? 1.5 / (0.7 - 1 / 15) : 0.5 / (0.7 - 1 / 15), 1000 / (0.7 - 1 / 15))];
      if (high) {
        elements.push(passElement(supply, a, c, Infinity, 1.2, 5, 200));
      } else if (state.value === -1) {
        elements.push(branch(c, a, 20), branch(discharge, a, 18.75));
      }
      return elements;
    }
  }
}

export function timerLatch(pins: readonly number[], potential: Float64Array, previous: number): number {
  const [ground, trigger, , reset, control, threshold, , supply] = pins;
  const v = (node: number) => potential[node] - potential[ground];
  if (v(supply) < 4.5) return 0;
  if (v(reset) < 0.7) return -1;
  if (v(trigger) < v(control) / 2) return 1;
  if (v(threshold) > v(control)) return -1;
  return previous || -1;
}

export function dynamicState(part: ModeledPart, previous: DynamicState, pins: readonly number[], potentials: Float64Array,
  current: number, seconds: number): DynamicState | undefined {
  const voltage = (a: number, b: number) => potentials[pins[a]] - potentials[pins[b]];
  const terminalVoltage = voltage(0, 1);
  const cap = capacitance(part);
  if (cap) return { voltage: terminalVoltage - cap.series * current / 1000, current, value: 0 };
  if (part.kind === 'motor' || part.kind === 'pump') {
    const drive = part.kind === 'motor' ? motor : pump;
    const ratio = seconds / drive.mechanicalTime;
    const unconstrained = previous.value + ratio * drive.dragOhms * current / 1000;
    const friction = part.kind === 'motor' ? ratio * motor.dragOhms * motor.frictionAmps : 0;
    return { voltage: terminalVoltage, current, value: Math.sign(unconstrained) * Math.max(0, Math.abs(unconstrained) - friction) / (1 + ratio) };
  }
  if (part.kind === 'mosfet') return { voltage: voltage(0, 2), current: 0, value: voltage(0, 1) };
  if (part.kind === 'relay') {
    const threshold = previous.value === 1 ? relay.releaseVolts : relay.pickupVolts;
    const requested = Number(Math.abs(current) * relay.coilOhms / 1000 >= threshold);
    const switchTime = requested !== previous.value ? (previous.switchTime ?? 0) + seconds : 0;
    const delay = requested ? relay.operateSeconds : relay.releaseSeconds;
    return switchTime >= delay ? { voltage: terminalVoltage, current, value: requested }
      : { voltage: terminalVoltage, current, value: previous.value, switchTime };
  }
  if (part.kind === 'lamp') {
    const heat = Math.abs(terminalVoltage * current) / (1000 * part.volts * lampRatedAmps);
    const ratio = seconds / 0.08;
    const value = Math.min(2, (previous.value + ratio * heat) / (1 + ratio));
    return { voltage: terminalVoltage, current, value };
  }
  if (part.kind === 'op-amp') {
    const supply = voltage(7, 3);
    if (supply < 3) return { voltage: 0, current: 0, value: 0 };
    return { voltage: amplifierTarget(supply, voltage(2, 1), previous.voltage, seconds).target, current: 0,
      value: amplifierTarget(supply, voltage(4, 5), previous.value, seconds).target };
  }
}
