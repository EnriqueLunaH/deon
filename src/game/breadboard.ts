import type { CableColor } from './inventory';

export const breadboardSize = { width: 0.1651, depth: 0.0546, height: 0.0085 };
export const breadboardFace = { width: 1040, height: 344 };

export interface Contact {
  readonly label: string;
  readonly strip: string;
  readonly x: number;
  readonly y: number;
}

const pitch = 16;
const columns = 63;

function terminalRows(letters: string, y: number): Contact[][] {
  return Array.from(letters, (letter, row) =>
    Array.from({ length: columns }, (_, column) => ({
      label: `${letter}${column + 1}`,
      strip: `${letters}-${column + 1}`,
      x: 24 + column * pitch,
      y: y + row * pitch,
    })),
  );
}

export const powerRails = [
  { side: 'top', sign: '+', color: '#ab392e', y: 25 },
  { side: 'top', sign: '−', color: '#344a5e', y: 44 },
  { side: 'bottom', sign: '+', color: '#ab392e', y: 300 },
  { side: 'bottom', sign: '−', color: '#344a5e', y: 319 },
].map(rail => ({
  ...rail,
  contacts: Array.from({ length: 50 }, (_, index): Contact => ({
    label: `${rail.side === 'top' ? 'Top' : 'Bottom'} ${rail.sign} rail, contact ${index + 1}`,
    strip: `${rail.side}${rail.sign}`,
    x: 56 + (index + Math.floor(index / 5)) * pitch,
    y: rail.y,
  })),
}));

export const upperTerminals = terminalRows('ABCDE', 84);
export const lowerTerminals = terminalRows('FGHIJ', 196);
export const contactRows: readonly (readonly Contact[])[] = [
  powerRails[0].contacts, powerRails[1].contacts,
  ...upperTerminals, ...lowerTerminals,
  powerRails[2].contacts, powerRails[3].contacts,
];

export interface Jumper {
  readonly from: Contact;
  readonly to: Contact;
  readonly color: CableColor;
}

export class Breadboard {
  private wires: Jumper[] = [];

  get jumpers(): readonly Jumper[] {
    return this.wires;
  }

  jumperAt(contact: Contact): Jumper | undefined {
    return this.wires.find(wire => wire.from === contact || wire.to === contact);
  }

  insertJumper(from: Contact, to: Contact, color: CableColor): boolean {
    if (from === to || this.jumperAt(from) || this.jumperAt(to)) return false;
    this.wires.push({ from, to, color });
    return true;
  }

  removeJumper(wire: Jumper): boolean {
    const index = this.wires.indexOf(wire);
    if (index === -1) return false;
    this.wires.splice(index, 1);
    return true;
  }

  connectedStrips(contact: Contact): ReadonlySet<string> {
    const links = new Map<string, Set<string>>();
    const link = (from: string, to: string) => {
      const neighbors = links.get(from) ?? new Set<string>();
      neighbors.add(to);
      links.set(from, neighbors);
    };
    for (const wire of this.wires) {
      link(wire.from.strip, wire.to.strip);
      link(wire.to.strip, wire.from.strip);
    }

    const connected = new Set([contact.strip]);
    for (const strip of connected) {
      for (const neighbor of links.get(strip) ?? []) connected.add(neighbor);
    }
    return connected;
  }
}
