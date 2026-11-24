import type { Breadboard, Contact, Led } from './breadboard';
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
  ledCurrents: ReadonlyMap<Led, number>;
}

export const defaultSupplySettings: Readonly<SupplySettings> = { enabled: false, voltage: 5, currentLimit: 10 };

// Piecewise-linear approximation for the simulated LEDs. Black is a lens tint.
const kneeVoltage: Record<PartColor, number> = {
  red: 1.7, blue: 2.7, green: 2, yellow: 1.9, orange: 1.8, purple: 2.8, black: 1.8,
};
const conductance = 40; // mA/V above the knee (25 ohms)

interface DiodeBranch {
  led: Led;
  anode: string;
  cathode: string;
}

function reachableNets(start: string, links: ReadonlyMap<string, readonly string[]>): Set<string> {
  const reached = new Set([start]);
  for (const net of reached) {
    for (const next of links.get(net) ?? []) reached.add(next);
  }
  return reached;
}

export function readSupply(board: Breadboard, settings: SupplySettings): SupplyReadback {
  const open: SupplyReadback = {
    mode: settings.enabled ? 'CV' : 'Off',
    voltage: settings.enabled ? settings.voltage : 0,
    current: 0,
    shorted: false,
    ledCurrents: new Map(),
  };
  const { positive, negative } = board.leads;
  if (!settings.enabled || !positive || !negative) return open;

  const nets = new Map<string, string>();
  function netOf(contact: Contact): string {
    const known = nets.get(contact.strip);
    if (known !== undefined) return known;
    for (const strip of board.connectedStrips(contact)) nets.set(strip, contact.strip);
    return contact.strip;
  }

  const high = netOf(positive);
  const low = netOf(negative);
  if (high === low && settings.voltage > 0) {
    return { ...open, mode: 'CC', voltage: 0, current: settings.currentLimit, shorted: true };
  }
  if (settings.voltage === 0) return open;

  const branches: DiodeBranch[] = [];
  const forward = new Map<string, string[]>();
  const reverse = new Map<string, string[]>();
  for (const led of board.parts) {
    if (led.kind !== 'led') continue;
    const anode = netOf(led.anode);
    const cathode = netOf(led.cathode);
    if (anode === cathode) continue;
    branches.push({ led, anode, cathode });
    forward.set(anode, [...(forward.get(anode) ?? []), cathode]);
    reverse.set(cathode, [...(reverse.get(cathode) ?? []), anode]);
  }
  const fromPositive = reachableNets(high, forward);
  if (!fromPositive.has(low)) return open;
  const toNegative = reachableNets(low, reverse);
  const load = branches.filter(branch => fromPositive.has(branch.anode) && toNegative.has(branch.cathode));

  type Neighbor = { net: string; knee: number; outgoing: boolean };
  const neighbors = new Map<string, Neighbor[]>();
  function addNeighbor(net: string, neighbor: Neighbor): void {
    if (net === high || net === low) return;
    const existing = neighbors.get(net) ?? [];
    existing.push(neighbor);
    neighbors.set(net, existing);
  }
  for (const { anode, cathode, led } of load) {
    const knee = kneeVoltage[led.color];
    addNeighbor(anode, { net: cathode, knee, outgoing: true });
    addNeighbor(cathode, { net: anode, knee, outgoing: false });
  }

  function measure(voltage: number) {
    const potentials = new Map([[high, voltage], [low, 0]]);
    const potential = (net: string) => potentials.get(net) ?? 0;
    // Solve Kirchhoff's current law at each internal node. Its imbalance
    // increases monotonically with its voltage, so bisection is stable.
    for (let pass = 0; pass < 96; pass++) {
      let maxChange = 0;
      for (const [net, adjacent] of neighbors) {
        let lower = 0;
        let upper = voltage;
        for (let step = 0; step < 20; step++) {
          const v = (lower + upper) / 2;
          let imbalance = 0;
          for (const { net: other, knee, outgoing } of adjacent) {
            const delta = v - potential(other);
            imbalance += outgoing ? Math.max(0, delta - knee) : -Math.max(0, -delta - knee);
          }
          if (imbalance > 0) upper = v;
          else lower = v;
        }
        const v = (lower + upper) / 2;
        maxChange = Math.max(maxChange, Math.abs(v - potential(net)));
        potentials.set(net, v);
      }
      if (maxChange < 0.00002) break;
    }
    let current = 0;
    const ledCurrents = new Map<Led, number>();
    for (const { led, anode, cathode } of load) {
      const milliamps = Math.max(0, (potential(anode) - potential(cathode) - kneeVoltage[led.color]) * conductance);
      if (milliamps >= 0.001) ledCurrents.set(led, milliamps);
      if (anode === high) current += milliamps;
    }
    return { voltage, current, ledCurrents };
  }

  const requested = measure(settings.voltage);
  if (requested.current <= settings.currentLimit) return { ...open, ...requested };
  let limited = measure(0);
  let ceiling = settings.voltage;
  for (let step = 0; step < 22; step++) {
    const attempt = measure((limited.voltage + ceiling) / 2);
    if (attempt.current > settings.currentLimit) ceiling = attempt.voltage;
    else limited = attempt;
  }
  return { ...open, ...limited, mode: 'CC' };
}
