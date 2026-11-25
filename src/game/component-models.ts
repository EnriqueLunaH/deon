import type { SensorType } from './inventory';

export const environmentRanges = {
  lux: { min: 1, max: 1000, initial: 10 },
  celsius: { min: 0, max: 80, initial: 25 },
};

export interface CircuitEnvironment {
  lux: number;
  celsius: number;
}

export const capacitorRatedVoltage = 25;

export function sensorResistance(sensor: SensorType, environment: CircuitEnvironment): number {
  if (sensor === 'light') return 10000 * (10 / environment.lux) ** 0.65;
  return 10000 * Math.exp(3977 * (1 / (environment.celsius + 273.15) - 1 / 298.15));
}

export function formatResistance(ohms: number): string {
  if (ohms < 1000) return `${Math.round(ohms)} Ω`;
  return `${(ohms / 1000).toPrecision(3)} kΩ`;
}
