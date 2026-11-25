import type { PartColor, Resistance } from './inventory';

export interface Contact {
  readonly label: string;
  readonly strip: string;
  readonly x: number;
  readonly y: number;
}

const pitch = 16;

function terminalRows(letters: string, columns: number, x: number, y: number): Contact[][] {
  return Array.from(letters, (letter, row) =>
    Array.from({ length: columns }, (_, column) => ({
      label: `${letter}${column + 1}`,
      strip: `${letters}-${column + 1}`,
      x: x + column * pitch,
      y: y + row * pitch,
    })),
  );
}

export const breadboardIds = ['830', '400', '840'] as const;
export type BreadboardId = typeof breadboardIds[number];
export const defaultBreadboardId: BreadboardId = '830';

interface BreadboardSpec {
  size: { width: number; depth: number; height: number };
  face: { width: number; height: number };
  columns: number;
  railLength: number;
  splitRails?: boolean;
}

function makeLayout(id: BreadboardId, { size, face, columns, railLength, splitRails = false }: BreadboardSpec) {
  const terminalOffset = (face.height - 344) / 2;
  const firstColumn = (face.width - (columns - 1) * pitch) / 2;
  const railOffset = (index: number) => (index + Math.floor(index / 5) + (splitRails && index >= 25 ? 3 : 0)) * pitch;
  // Existing saves address the 830-point board's contacts by row order and index.
  const firstRailContact = id === '830' ? 56 : (face.width - railOffset(railLength - 1)) / 2;
  const upperTerminals = terminalRows('ABCDE', columns, firstColumn, 84 + terminalOffset);
  const lowerTerminals = terminalRows('FGHIJ', columns, firstColumn, 196 + terminalOffset);
  const rails = [
    { side: 'Top', sign: '+', color: '#ab392e', y: 25 },
    { side: 'Top', sign: '−', color: '#344a5e', y: 44 },
    { side: 'Bottom', sign: '+', color: '#ab392e', y: face.height - 44 },
    { side: 'Bottom', sign: '−', color: '#344a5e', y: face.height - 25 },
  ].map(rail => ({
    ...rail,
    contacts: Array.from({ length: railLength }, (_, index): Contact => {
      const half = index < 25 ? 'left' : 'right';
      const section = splitRails ? ` ${half} half` : '';
      return {
        label: `${rail.side} ${rail.sign} rail, contact ${index + 1}${section && ` (${half} half)`}`,
        strip: `${rail.side.toLowerCase()}${rail.sign}${section}`,
        x: firstRailContact + railOffset(index),
        y: rail.y,
      };
    }),
  }));
  const contactRows = [rails[0].contacts, rails[1].contacts, ...upperTerminals, ...lowerTerminals,
    rails[2].contacts, rails[3].contacts];
  return { id, size, face, terminalOffset, splitRails, rails, upperTerminals, lowerTerminals,
    contactRows, contacts: contactRows.flat() };
}

export type BreadboardLayout = ReturnType<typeof makeLayout>;

export const breadboardLayouts: Record<BreadboardId, BreadboardLayout> = {
  '400': makeLayout('400', {
    size: { width: 0.084, depth: 0.0543, height: 0.0085 },
    face: { width: 528, height: 344 },
    columns: 30,
    railLength: 25,
  }),
  '830': makeLayout('830', {
    size: { width: 0.1651, depth: 0.0546, height: 0.0085 },
    face: { width: 1040, height: 344 },
    columns: 63,
    railLength: 50,
  }),
  '840': makeLayout('840', {
    size: { width: 0.172, depth: 0.065, height: 0.01 },
    face: { width: 1088, height: 408 },
    columns: 64,
    railLength: 50,
    splitRails: true,
  }),
};

export interface Jumper {
  readonly kind: 'jumper';
  readonly from: Contact;
  readonly to: Contact;
  readonly color: PartColor;
}

export interface Led {
  readonly kind: 'led';
  readonly anode: Contact;
  readonly cathode: Contact;
  readonly color: PartColor;
}

export interface Resistor {
  readonly kind: 'resistor';
  readonly ohms: Resistance;
  readonly from: Contact;
  readonly to: Contact;
}

export interface Pushbutton {
  readonly kind: 'pushbutton';
  readonly from: Contact;
  readonly to: Contact;
}

export type CircuitBranch = Led | Resistor;
export type BoardPart = Jumper | Pushbutton | CircuitBranch;
export type TerminalIndex = 0 | 1;
export type SupplyTerminal = 'positive' | 'negative';
export interface SupplyLeads {
  readonly positive?: Contact;
  readonly negative?: Contact;
}

export function partContacts(part: BoardPart): readonly [Contact, Contact] {
  return part.kind === 'led' ? [part.anode, part.cathode] : [part.from, part.to];
}

export function withTerminal(part: BoardPart, terminal: TerminalIndex, contact: Contact): BoardPart {
  if (part.kind === 'led') {
    return terminal === 0 ? { ...part, anode: contact } : { ...part, cathode: contact };
  }
  return terminal === 0 ? { ...part, from: contact } : { ...part, to: contact };
}

export function ledFits(anode: Contact, cathode: Contact): boolean {
  return anode !== cathode && Math.hypot(anode.x - cathode.x, anode.y - cathode.y) <= 3 * pitch;
}

export function resistorFits(first: Contact, second: Contact): boolean {
  return first !== second && Math.hypot(first.x - second.x, first.y - second.y) <= 6 * pitch;
}

export function pushbuttonFits(first: Contact, second: Contact): boolean {
  const span = Math.hypot(first.x - second.x, first.y - second.y);
  return span >= 2 * pitch && span <= 6 * pitch;
}

export function partFits(part: BoardPart): boolean {
  const [first, second] = partContacts(part);
  switch (part.kind) {
    case 'led': return ledFits(first, second);
    case 'resistor': return resistorFits(first, second);
    case 'pushbutton': return pushbuttonFits(first, second);
    case 'jumper': return first !== second;
  }
}

export class Breadboard {
  private placedParts: BoardPart[] = [];
  private connections: SupplyLeads = {};
  private pressedButtons = new Set<Pushbutton>();

  constructor(readonly layout = breadboardLayouts[defaultBreadboardId]) {}

  get parts(): readonly BoardPart[] {
    return this.placedParts;
  }

  get leads(): SupplyLeads {
    return this.connections;
  }

  terminalAt(contact: Contact): SupplyTerminal | undefined {
    if (this.connections.positive === contact) return 'positive';
    if (this.connections.negative === contact) return 'negative';
  }

  connectLead(terminal: SupplyTerminal, contact?: Contact): boolean {
    if (contact && (this.partAt(contact) || this.terminalAt(contact))) return false;
    this.connections = { ...this.connections, [terminal]: contact };
    return true;
  }

  partAt(contact: Contact): BoardPart | undefined {
    return this.placedParts.find(part => partContacts(part).includes(contact));
  }

  placementIssue(part: BoardPart, replacing?: BoardPart): 'same-contact' | 'occupied' | 'span' | undefined {
    const ends = partContacts(part);
    if (ends[0] === ends[1]) return 'same-contact';
    for (const contact of ends) {
      const existing = this.partAt(contact);
      if ((existing && existing !== replacing) || this.terminalAt(contact)) return 'occupied';
    }
    if (!partFits(part)) return 'span';
  }

  insertPart(part: BoardPart, index = this.placedParts.length): boolean {
    if (this.placementIssue(part)) return false;
    this.placedParts.splice(index, 0, part);
    return true;
  }

  replacePart(part: BoardPart, replacement: BoardPart): boolean {
    const index = this.placedParts.indexOf(part);
    if (index === -1 || this.placementIssue(replacement, part)) return false;
    this.placedParts[index] = replacement;
    if (part.kind === 'pushbutton') this.pressedButtons.delete(part);
    return true;
  }

  removePart(part: BoardPart): boolean {
    const index = this.placedParts.indexOf(part);
    if (index === -1) return false;
    this.placedParts.splice(index, 1);
    if (part.kind === 'pushbutton') this.pressedButtons.delete(part);
    return true;
  }

  isPressed(part: Pushbutton): boolean {
    return this.pressedButtons.has(part);
  }

  setPressed(part: Pushbutton, pressed: boolean): boolean {
    if (!pressed) return this.pressedButtons.delete(part);
    if (!this.placedParts.includes(part) || this.pressedButtons.has(part)) return false;
    this.pressedButtons.add(part);
    return true;
  }

  connectedStrips(contact: Contact): ReadonlySet<string> {
    const links = new Map<string, Set<string>>();
    const link = (from: string, to: string) => {
      const neighbors = links.get(from) ?? new Set<string>();
      neighbors.add(to);
      links.set(from, neighbors);
    };
    for (const part of this.placedParts) {
      if (part.kind !== 'jumper' && (part.kind !== 'pushbutton' || !this.isPressed(part))) continue;
      link(part.from.strip, part.to.strip);
      link(part.to.strip, part.from.strip);
    }

    const connected = new Set([contact.strip]);
    for (const strip of connected) {
      for (const neighbor of links.get(strip) ?? []) connected.add(neighbor);
    }
    return connected;
  }
}
