import { Breadboard, breadboardLayouts, createPart, defaultBreadboardId, type BoardPart, type BreadboardLayout, type Contact } from './breadboard';
import type { PlaceableItem } from './inventory';
import type { SupplySettings } from './power-supply';

export interface BoardCircuit {
  board: Breadboard;
  settings: SupplySettings;
}

export const demoSettings: Readonly<SupplySettings> = { enabled: true, voltage: 5, currentLimit: 20 };

export function terminal(layout: BreadboardLayout, label: string): Contact {
  const contact = layout.contacts.find(candidate => candidate.label === label);
  if (!contact) throw new Error(`No contact ${label} on the ${layout.id}-point board`);
  return contact;
}

export function placeOn(board: Breadboard, item: PlaceableItem, ...labels: string[]): BoardPart {
  const part = createPart(item, labels.map(label => terminal(board.layout, label)));
  if (!part || !board.insertPart(part)) throw new Error(`Cannot place ${item.kind} at ${labels.join(', ')}`);
  return part;
}

export function connectLeads(board: Breadboard, positive: string, negative: string): void {
  board.connectLead('positive', terminal(board.layout, positive));
  board.connectLead('negative', terminal(board.layout, negative));
}

// + → C1 ─330 Ω─ C5 = throw 1 · common B6 → LED C6/C9 → −
// Position 1 (throw 1) closes the loop; position 2 leaves throw 2 (B7) unconnected.
export function createDemoBoard(layout: BreadboardLayout = breadboardLayouts[defaultBreadboardId]): BoardCircuit {
  const board = new Breadboard(layout);
  connectLeads(board, 'A1', 'A9');
  placeOn(board, { kind: 'resistor', ohms: 330 }, 'C1', 'C5');
  const toggle = placeOn(board, { kind: 'switch' }, 'B5', 'B6', 'B7');
  if (toggle.kind === 'switch') board.setPosition(toggle, 0);
  placeOn(board, { kind: 'led', color: 'red' }, 'C6', 'C9');
  return { board, settings: { ...demoSettings } };
}
