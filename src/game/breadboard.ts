import { environmentRanges, relayThrow } from './component-models';
import { tr } from './locale';
import type { DeviceItem, PartColor, Resistance, PlaceableItem } from './inventory';

export interface Contact {
  readonly label: string;
  readonly esLabel?: string;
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
        esLabel: `Riel ${rail.sign} ${rail.side === 'Top' ? 'superior' : 'inferior'}, contacto ${index + 1}${section && ` (mitad ${half === 'left' ? 'izquierda' : 'derecha'})`}`,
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

export function contactLabel(contact: Contact): string {
  return tr(contact.label, contact.esLabel ?? contact.label);
}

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
  readonly dupont?: true;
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

type TwoLeadPart<K extends PlaceableItem['kind']> = Extract<PlaceableItem, { kind: K }> & {
  readonly from: Contact;
  readonly to: Contact;
};
export type Diode = Extract<PlaceableItem, { kind: 'diode' }> & { readonly anode: Contact; readonly cathode: Contact };
export type Capacitor = TwoLeadPart<'capacitor'>;
export type Sensor = TwoLeadPart<'sensor'>;
export type Transistor = Extract<PlaceableItem, { kind: 'transistor' }> & {
  readonly emitter: Contact;
  readonly base: Contact;
  readonly collector: Contact;
};

type MountedDevice<T extends DeviceItem = DeviceItem> = T extends DeviceItem
  ? T & { readonly pins: readonly Contact[] }
  : never;
export type CircuitBranch = Led | Resistor | Diode | Capacitor | Sensor;
export type CircuitDevice = Transistor | MountedDevice;
export type BoardPart = Jumper | Pushbutton | CircuitBranch | CircuitDevice;
export type TerminalIndex = number;
export type SupplyTerminal = 'positive' | 'negative';
export interface SupplyLeads {
  readonly positive?: Contact;
  readonly negative?: Contact;
}

export function partContacts(part: BoardPart): readonly Contact[] {
  if ('pins' in part) return part.pins;
  if (part.kind === 'transistor') return [part.emitter, part.base, part.collector];
  if (part.kind === 'led' || part.kind === 'diode') return [part.anode, part.cathode];
  return [part.from, part.to];
}

export function terminalRoles(item: PlaceableItem): readonly string[] {
  switch (item.kind) {
    case 'led':
    case 'diode': return [tr('anode (+)', 'ánodo (+)'), tr('cathode (−)', 'cátodo (−)')];
    case 'capacitor': if (item.kit !== 'ceramic') return [tr('positive (+) terminal', 'terminal positivo (+)'), tr('negative (−) terminal', 'terminal negativo (−)')]; break;
    case 'transistor': {
      const [emitter, collector] = item.model === 'P2N2222A' ? [3, 1] : [1, 3];
      return [tr(`emitter (E), pin ${emitter}`, `emisor (E), pin ${emitter}`), tr('base (B), pin 2', 'base (B), pin 2'),
        tr(`collector (C), pin ${collector}`, `colector (C), pin ${collector}`)];
    }
    case 'switch': return [tr('throw 1', 'contacto 1'), tr('common', 'común'), tr('throw 2', 'contacto 2')];
    case 'potentiometer': return [tr('end 1', 'extremo 1'), tr('wiper', 'cursor'), tr('end 2', 'extremo 2')];
    case 'rgb-led': return [tr('red anode', 'ánodo rojo'), tr('common cathode', 'cátodo común'), tr('green anode', 'ánodo verde'), tr('blue anode', 'ánodo azul')];
    case 'battery': return [tr('positive (+) lead', 'cable positivo (+)'), tr('negative (−) lead', 'cable negativo (−)')];
    case 'pump': return [tr('positive (+) lead', 'cable positivo (+)'), tr('negative (−) lead', 'cable negativo (−)')];
    case 'soil-sensor': return ['VCC (+)', tr('ground (−)', 'tierra (−)'), tr('analog output (AOUT)', 'salida analógica (AOUT)')];
    case 'mosfet': return [tr('gate (G)', 'compuerta (G)'), tr('drain (D)', 'drenador (D)'), tr('source (S)', 'surtidor (S)')];
    case 'relay': return [tr('coil 1', 'bobina 1'), tr('coil 2', 'bobina 2'), tr('common (COM)', 'común (COM)'), tr('normally open (NO)', 'normalmente abierto (NO)'), tr('normally closed (NC)', 'normalmente cerrado (NC)')];
    case 'buzzer': if (item.drive === 'active') return [tr('positive (+) terminal', 'terminal positivo (+)'), tr('negative (−) terminal', 'terminal negativo (−)')]; break;
    case 'regulator': return [tr('input', 'entrada'), tr('ground', 'tierra'), tr('output', 'salida')];
    case 'timer': return ['1 GND', '2 TRIG', '3 OUT', '4 RESET', '5 CONT', '6 THRES', '7 DISCH', '8 VCC'];
    case 'op-amp': return ['1 OUT A', '2 IN− A', '3 IN+ A', '4 V−', '5 IN+ B', '6 IN− B', '7 OUT B', '8 V+'];
  }
  return [tr('first terminal', 'primer terminal'), tr('second terminal', 'segundo terminal')];
}

export function createPart(item: PlaceableItem, pins: readonly Contact[]): BoardPart | undefined {
  if (pins.length !== terminalRoles(item).length) return;
  const [first, second, third] = pins;
  switch (item.kind) {
    case 'transistor': return { ...item, emitter: first, base: second, collector: third };
    case 'led':
    case 'diode': return { ...item, anode: first, cathode: second };
    case 'jumper':
    case 'pushbutton':
    case 'resistor':
    case 'capacitor':
    case 'sensor': return { ...item, from: first, to: second };
    default: return { ...item, pins: [...pins] };
  }
}

export function withTerminal(part: BoardPart, terminal: TerminalIndex, contact: Contact): BoardPart {
  return createPart(part, partContacts(part).map((pin, index) => index === terminal ? contact : pin))!;
}

export function dip8Pins(layout: BreadboardLayout, anchor: Contact): Contact[] | undefined {
  const top = layout.upperTerminals[4];
  const bottom = layout.lowerTerminals[0];
  const column = top.indexOf(anchor);
  if (column >= 0 && column + 3 < top.length) {
    return [...top.slice(column, column + 4), ...bottom.slice(column, column + 4).reverse()];
  }
  const opposite = bottom.indexOf(anchor);
  if (opposite >= 3) {
    return [...bottom.slice(opposite - 3, opposite + 1).reverse(), ...top.slice(opposite - 3, opposite + 1)];
  }
}

export function placementFits(item: PlaceableItem, pins: readonly Contact[], layout: BreadboardLayout): boolean {
  if (new Set(pins).size !== pins.length) return false;
  const [first, second] = pins;
  if (!second) return true;
  switch (item.kind) {
    case 'jumper':
    case 'battery':
    case 'motor':
    case 'pump':
    case 'lamp': return true;
    case 'soil-sensor':
    case 'relay': return pins.every((pin, index) => pins.slice(index + 1).every(other => resistorFits(pin, other)));
    case 'timer':
    case 'op-amp': {
      const expected = dip8Pins(layout, first);
      return expected !== undefined && pins.every((pin, index) => pin === expected[index]);
    }
    case 'pushbutton': return pushbuttonFits(first, second);
    case 'resistor':
    case 'diode': return resistorFits(first, second);
    default: return pins.every((pin, index) => pins.slice(index + 1).every(other => ledFits(pin, other)));
  }
}

export function partFits(part: BoardPart, layout: BreadboardLayout): boolean {
  return placementFits(part, partContacts(part), layout);
}

export function isDip8(item?: PlaceableItem): boolean {
  return item?.kind === 'timer' || item?.kind === 'op-amp';
}

export type AdjustablePart = Extract<BoardPart, { kind: 'switch' | 'potentiometer' }>;
export function isAdjustable(part: BoardPart): part is AdjustablePart {
  return part.kind === 'switch' || part.kind === 'potentiometer';
}

export interface DynamicState {
  voltage: number;
  current: number;
  value: number;
  switchTime?: number; // seconds beyond the relay pickup or dropout threshold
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

export class Breadboard {
  private placedParts: BoardPart[] = [];
  private connections: SupplyLeads = {};
  private pressedButtons = new Set<Pushbutton>();
  private dynamic = new WeakMap<BoardPart, DynamicState>();
  private positions = new WeakMap<AdjustablePart, number>();
  readonly environment = {
    lux: environmentRanges.lux.initial, celsius: environmentRanges.celsius.initial,
    soilMoisture: environmentRanges.soilMoisture.initial,
  };

  constructor(readonly layout = breadboardLayouts[defaultBreadboardId]) {}

  get parts(): readonly BoardPart[] {
    return this.placedParts;
  }

  get leads(): SupplyLeads {
    return this.connections;
  }

  state(part: BoardPart): DynamicState {
    return this.dynamic.get(part) ?? { voltage: 0, current: 0, value: 0 };
  }

  setState(part: BoardPart, state: DynamicState): void {
    this.dynamic.set(part, state);
  }

  chargeVoltage(part: Capacitor): number {
    return this.state(part).voltage;
  }

  position(part: AdjustablePart): number {
    return this.positions.get(part) ?? (part.kind === 'potentiometer' ? 0.5 : 0);
  }

  setPosition(part: AdjustablePart, position: number): void {
    this.positions.set(part, position);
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
    if (new Set(ends).size < ends.length) return 'same-contact';
    for (const contact of ends) {
      const existing = this.partAt(contact);
      if ((existing && existing !== replacing) || this.terminalAt(contact)) return 'occupied';
    }
    if (!partFits(part, this.layout)) return 'span';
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
    this.setState(replacement, this.state(part));
    if (isAdjustable(part) && isAdjustable(replacement)) this.setPosition(replacement, this.position(part));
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

  connectedStrips(contact: Contact, includeSwitches = true): ReadonlySet<string> {
    const links = new Map<string, Set<string>>();
    const link = (from: string, to: string) => {
      const neighbors = links.get(from) ?? new Set<string>();
      neighbors.add(to);
      links.set(from, neighbors);
    };
    for (const part of this.placedParts) {
      if (includeSwitches && part.kind === 'switch') {
        const common = part.pins[1].strip;
        const active = part.pins[this.position(part) === 0 ? 0 : 2].strip;
        link(common, active);
        link(active, common);
      }
      if (includeSwitches && part.kind === 'relay') {
        const common = part.pins[2].strip;
        const active = part.pins[relayThrow(this.state(part))].strip;
        link(common, active);
        link(active, common);
      }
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
