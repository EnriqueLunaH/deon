import type { BoardPart, Breadboard, Capacitor, CircuitBranch, CircuitDevice, DynamicState } from './breadboard';
import type { CircuitElement } from './circuit-solver';
import type { PartColor } from './inventory';

export const environmentRanges = {
  lux: { min: 1, max: 1000, initial: 10 },
  celsius: { min: 0, max: 80, initial: 25 },
};

export interface CircuitEnvironment {
  lux: number;
  celsius: number;
}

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

const kneeVoltage: Record<PartColor, number> = {
  red: 1.7, blue: 2.7, green: 2, yellow: 1.9, orange: 1.8, purple: 2.8, black: 1.8, white: 2.7,
};
const branch = (from: number, to: number, ohms: number, historyVoltage = 0): CircuitElement =>
  ({ from, to, conductance: 1000 / ohms, historyVoltage });
const junction = (from: number, to: number, knee: number, ohms: number, control?: readonly [number, number]): CircuitElement =>
  ({ from, to, conductance: 1000 / ohms, knee, control });

function capacitance(part: BoardPart): { farads: number; series: number; leakage: number } | undefined {
  if (part.kind === 'buzzer' && part.drive === 'passive') return { farads: 12e-9, series: 15, leakage: 10e6 };
  if (part.kind !== 'capacitor') return;
  const farads = part.microfarads * 1e-6;
  if (part.kit === 'ceramic') return { farads, series: 0.15, leakage: 1e9 };
  if (!part.kit) return { farads, series: 0, leakage: Infinity };
  return { farads, series: Math.max(0.12, 12 / part.microfarads), leakage: 25 / Math.max(3e-6, 0.01 * 25 * farads) };
}

const motor = { resistance: 4, inductance: 0.0005, mechanicalTime: 0.32, dragOhms: 33.5, rpmPerVolt: 250 / 5.36 };
const lampRatedAmps = 0.06;
export const activeBuzzerHz = 3500;

export function motorRpm(state: DynamicState): number {
  return state.value * motor.rpmPerVolt;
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

function amplifierElements(positive: number, ground: number, noninverting: number, inverting: number,
  output: number): CircuitElement[] {
  const slope = 1000 / 35;
  return [true, false].map(source => ({
    from: source ? positive : output, to: source ? output : ground, conductance: 0,
    law(volts, smoothing) {
      // Raise the open-loop gain between Newton stages so the feedback loop
      // enters its narrow linear region without starting at full gain.
      const gain = Math.min(20000, 1 / (8 * smoothing));
      const supply = volts[positive] - volts[ground];
      if (supply < 3) return { current: 0, derivatives: [] };
      const raw = (volts[noninverting] - volts[inverting]) * gain;
      const low = 0.02;
      const high = supply - 1.5;
      const target = Math.max(low, Math.min(high, raw));
      const demand = (volts[ground] + target - volts[output]) * slope;
      const sign = source ? 1 : -1;
      const current = sign * demand;
      const limit = source ? 30 : 20;
      if (current < 0 || (!source && current === 0)) return { current: 0, derivatives: [] };
      const limitedSlope = sign * slope * (limit / (limit + current)) ** 2;
      const derivatives: [number, number][] = [[output, -limitedSlope]];
      derivatives.push([raw >= high ? positive : ground, limitedSlope]);
      if (raw > low && raw < high) {
        derivatives.push([noninverting, limitedSlope * gain], [inverting, -limitedSlope * gain]);
      }
      return { current: limit * current / (limit + current), derivatives };
    },
  }));
}

export function stampPart(part: ModeledPart, pins: readonly number[], board: Breadboard, state: DynamicState,
  seconds: number): CircuitElement[] {
  const [a, b, c, d, control, , discharge, supply] = pins;
  const cap = capacitance(part);
  if (cap) {
    return [
      branch(a, b, cap.series + seconds / cap.farads, state.voltage),
      branch(a, b, cap.leakage),
    ];
  }

  switch (part.kind) {
    case 'led': return [junction(a, b, kneeVoltage[part.color], 25)];
    case 'diode': return [junction(a, b, 0.62, 1000 / 70)];
    case 'resistor': return [branch(a, b, part.ohms)];
    case 'sensor': return [branch(a, b, sensorResistance(part.sensor, board.environment))];
    case 'capacitor': return [];
    case 'transistor': {
      // Piecewise Ebers–Moll, with forward and reverse base transport.
      const forwardBeta = part.model ? 150 : 100;
      const alpha = forwardBeta / (forwardBeta + 1);
      const transport = (part.model ? 150 : 100) * alpha;
      const knee = part.model ? 0.67 : 0.65;
      return [
        junction(b, a, knee, 1000 * forwardBeta / transport),
        junction(b, c, knee, 2000 / transport),
        junction(c, a, knee, 1000 / transport, [b, a]),
        junction(a, c, knee, 1000 / transport, [b, c]),
      ];
    }
    case 'switch': return [branch(b, board.position(part) === 0 ? a : c, 0.1)];
    case 'potentiometer': {
      const position = board.position(part);
      return [branch(a, b, Math.max(1, 10000 * position)), branch(b, c, Math.max(1, 10000 * (1 - position)))];
    }
    case 'rgb-led': return [junction(a, b, 1.75, 22), junction(c, b, 2.65, 27), junction(d, b, 2.75, 27)];
    case 'battery': {
      const [voltage, resistance] = part.pack === '9v' ? [8.4, 1.1] : [2.4, 0.16];
      return [branch(a, b, resistance, voltage)];
    }
    case 'buzzer': return [junction(a, b, 3, 1000 * 2 / 15)];
    case 'lamp': {
      const ratedOhms = part.volts / lampRatedAmps;
      return [branch(a, b, ratedOhms * (0.1 + 0.9 * state.value))];
    }
    case 'motor': {
      const l = motor.inductance / seconds;
      const ratio = seconds / motor.mechanicalTime;
      return [branch(a, b, motor.resistance + l + motor.dragOhms * ratio / (1 + ratio),
        state.value / (1 + ratio) - l * state.current / 1000)];
    }
    case 'regulator': return [junction(a, b, 1, 1600), passElement(a, b, c, 5, 2, 0.12, 1500)];
    case 'op-amp': return [
      junction(supply, d, 1.5, 5000),
      ...[b, c, control, pins[5]].map(pin => branch(pin, d, 10e6)),
      ...amplifierElements(supply, d, c, b, a),
      ...amplifierElements(supply, d, control, pins[5], discharge),
    ];
    case 'timer': {
      const elements = [branch(supply, control, 5000), branch(control, a, 10000),
        branch(b, a, 10e6), branch(d, a, 1e6), branch(pins[5], a, 10e6),
        junction(supply, a, 2, 2200)];
      if (state.value === 1) {
        elements.push(passElement(supply, a, c, Infinity, 1.45, 25, 200));
      } else if (state.value === -1) {
        elements.push(branch(c, a, 18), branch(discharge, a, 15));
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

export function dynamicState(part: ModeledPart, previous: DynamicState, terminalVoltage: number,
  current: number, seconds: number): DynamicState | undefined {
  const cap = capacitance(part);
  if (cap) return { voltage: terminalVoltage - cap.series * current / 1000, current, value: 0 };
  if (part.kind === 'motor') {
    const ratio = seconds / motor.mechanicalTime;
    return { voltage: terminalVoltage, current, value: (previous.value + ratio * motor.dragOhms * current / 1000) / (1 + ratio) };
  }
  if (part.kind === 'lamp') {
    const heat = Math.abs(terminalVoltage * current) / (1000 * part.volts * lampRatedAmps);
    const ratio = seconds / 0.08;
    const value = Math.min(2, (previous.value + ratio * heat) / (1 + ratio));
    return { voltage: terminalVoltage, current, value };
  }
}
