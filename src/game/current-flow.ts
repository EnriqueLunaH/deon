import { partContacts, type Breadboard, type Contact } from './breadboard';
import { measureVoltage, voltmeterOhms, type SupplyReadback, type VoltageProbe } from './power-supply';

interface Conductor {
  from: Contact;
  to: Contact;
  curved: boolean;
}

export interface ConductorCurrent extends Conductor {
  milliamps: number; // Signed from the first contact to the second.
}

export const visibleCurrent = 0.001; // mA

export function readConductorCurrents(board: Breadboard, power: SupplyReadback, probe?: VoltageProbe) {
  const conductors: ConductorCurrent[] = [];
  let ambiguous = false;
  if (!power.converged) return { conductors, ambiguous };

  const injections = new Map<Contact, number>();
  function inject(contact: Contact, milliamps: number): void {
    injections.set(contact, (injections.get(contact) ?? 0) + milliamps);
  }

  const edges = new Map<Contact, Conductor[]>();
  function connect(from: Contact, to: Contact, curved = false): void {
    const edge = { from, to, curved };
    for (const contact of [from, to]) {
      const neighbors = edges.get(contact);
      if (neighbors) neighbors.push(edge);
      else edges.set(contact, [edge]);
    }
  }

  const { positive, negative } = board.leads;
  if (positive) inject(positive, power.current);
  if (negative) inject(negative, -power.current);
  for (const part of board.parts) {
    if (part.kind === 'jumper' || part.kind === 'pushbutton') {
      inject(part.from, 0);
      inject(part.to, 0);
      if (part.kind === 'jumper' || board.isPressed(part)) connect(part.from, part.to, part.kind === 'jumper');
    } else if ('pins' in part || part.kind === 'transistor') {
      const currents = power.pinCurrents.get(part);
      partContacts(part).forEach((contact, pin) => inject(contact, -(currents?.[pin] ?? 0)));
    } else {
      const current = power.branchCurrents.get(part) ?? 0;
      const [from, to] = partContacts(part);
      inject(from, -current);
      inject(to, current);
    }
  }
  if (probe) {
    const current = (measureVoltage(board, power, probe.red, probe.black) ?? 0) * 1000 / voltmeterOhms;
    inject(probe.red, -current);
    inject(probe.black, current);
  }

  // Contact order follows each physical strip, including separate halves of split rails.
  const lastOnStrip = new Map<string, Contact>();
  for (const contact of board.layout.contacts) {
    if (!injections.has(contact)) continue;
    const previous = lastOnStrip.get(contact.strip);
    if (previous) connect(previous, contact);
    lastOnStrip.set(contact.strip, contact);
  }

  // Kirchhoff's junction rule determines a conductor's current when removing
  // that edge separates its node into two sides. Ideal parallel paths have no unique split.
  const visited = new Map<Contact, number>();
  let active = false;
  let cycle = false;
  function visit(contact: Contact, parent?: Conductor): { total: number; low: number } {
    const index = visited.size;
    visited.set(contact, index);
    let total = injections.get(contact) ?? 0;
    let low = index;
    active ||= Math.abs(total) >= visibleCurrent;
    for (const edge of edges.get(contact) ?? []) {
      if (edge === parent) continue;
      const next = edge.from === contact ? edge.to : edge.from;
      const seen = visited.get(next);
      if (seen !== undefined) {
        cycle = true;
        low = Math.min(low, seen);
        continue;
      }
      const child = visit(next, edge);
      total += child.total;
      low = Math.min(low, child.low);
      if (child.low > index && Math.abs(child.total) >= visibleCurrent) {
        conductors.push({ ...edge, milliamps: edge.from === next ? child.total : -child.total });
      }
    }
    return { total, low };
  }
  for (const contact of edges.keys()) {
    if (visited.has(contact)) continue;
    active = cycle = false;
    visit(contact);
    ambiguous ||= active && cycle;
  }
  return { conductors, ambiguous };
}
