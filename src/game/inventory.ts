import type { BreadboardId } from './breadboard';

export const partColors = {
  red: { name: 'Red', hex: '#ef5754' },
  blue: { name: 'Blue', hex: '#509af0' },
  green: { name: 'Green', hex: '#45b774' },
  yellow: { name: 'Yellow', hex: '#f1cb54' },
  orange: { name: 'Orange', hex: '#f59648' },
  purple: { name: 'Purple', hex: '#b77ae6' },
  black: { name: 'Black', hex: '#30363e' },
  white: { name: 'White', hex: '#f7f3e8' },
} as const;

export type PartColor = keyof typeof partColors;
const colors = Object.keys(partColors) as PartColor[];
const resistanceValues = [220, 330, 1000, 10000] as const;
const legacyCapacitances = [100, 1000];
const electrolyticValues = [1, 2.2, 3.3, 4.7, 10, 22, 33, 47, 100, 220, 470, 1000];
const ceramicPicofarads = [10, 15, 22, 33, 47, 68, 100, 150, 220, 330, 470, 680, 1000, 1500, 2200, 3300, 4700, 6800,
  10000, 15000, 22000, 33000, 47000, 68000, 100000];

export type Resistance = typeof resistanceValues[number];
export type SensorType = 'light' | 'temperature';
export type DeviceItem =
  | { readonly kind: 'switch' }
  | { readonly kind: 'potentiometer' }
  | { readonly kind: 'rgb-led' }
  | { readonly kind: 'buzzer'; readonly drive: 'active' | 'passive' }
  | { readonly kind: 'lamp'; readonly volts: 5 | 9 | 12 }
  | { readonly kind: 'motor' }
  | { readonly kind: 'battery'; readonly pack: '9v' | '2aa' }
  | { readonly kind: 'regulator' }
  | { readonly kind: 'op-amp' }
  | { readonly kind: 'timer' };

export type StockItem =
  | { readonly kind: 'jumper'; readonly color: PartColor; readonly dupont?: true }
  | { readonly kind: 'led'; readonly color: PartColor }
  | { readonly kind: 'resistor'; readonly ohms: Resistance }
  | { readonly kind: 'pushbutton' }
  | { readonly kind: 'diode' }
  | { readonly kind: 'capacitor'; readonly microfarads: number; readonly kit?: 'electrolytic' | 'ceramic' }
  | { readonly kind: 'transistor'; readonly model?: 'P2N2222A' }
  | { readonly kind: 'sensor'; readonly sensor: SensorType }
  | DeviceItem;
export type WorkbenchTool = StockItem | { readonly kind: 'supply' };
export type InventoryItem = WorkbenchTool | { readonly kind: 'breadboard'; readonly model: BreadboardId };

const stockItems: readonly StockItem[] = [
  ...colors.filter(color => color !== 'white').map(color => ({ kind: 'jumper' as const, color })),
  { kind: 'jumper', color: 'orange', dupont: true },
  ...colors.map(color => ({ kind: 'led' as const, color })),
  { kind: 'rgb-led' },
  ...resistanceValues.map(ohms => ({ kind: 'resistor' as const, ohms })),
  { kind: 'pushbutton' },
  { kind: 'switch' },
  { kind: 'potentiometer' },
  { kind: 'diode' },
  ...legacyCapacitances.map(microfarads => ({ kind: 'capacitor' as const, microfarads })),
  ...electrolyticValues.map(microfarads => ({ kind: 'capacitor' as const, microfarads, kit: 'electrolytic' as const })),
  ...ceramicPicofarads.map(pf => ({ kind: 'capacitor' as const, microfarads: pf / 1e6, kit: 'ceramic' as const })),
  { kind: 'transistor' },
  { kind: 'transistor', model: 'P2N2222A' },
  { kind: 'sensor', sensor: 'light' },
  { kind: 'sensor', sensor: 'temperature' },
  { kind: 'buzzer', drive: 'active' },
  { kind: 'buzzer', drive: 'passive' },
  ...([5, 9, 12] as const).map(volts => ({ kind: 'lamp' as const, volts })),
  { kind: 'motor' },
  { kind: 'battery', pack: '9v' },
  { kind: 'battery', pack: '2aa' },
  { kind: 'regulator' },
  { kind: 'timer' },
  { kind: 'op-amp' },
];

export const inventoryItems: readonly InventoryItem[] = [
  { kind: 'breadboard', model: '400' },
  { kind: 'breadboard', model: '830' },
  { kind: 'breadboard', model: '840' },
  ...stockItems,
  { kind: 'supply' },
];

export function resistanceLabel(ohms: Resistance): string {
  return ohms >= 1000 ? `${ohms / 1000} kΩ` : `${ohms} Ω`;
}

export function capacitanceLabel(microfarads: number): string {
  if (microfarads >= 1) return `${microfarads} µF`;
  const picofarads = Math.round(microfarads * 1e6);
  return picofarads >= 1000 ? `${picofarads / 1000} nF` : `${picofarads} pF`;
}

export function itemLabel(item: InventoryItem): string {
  switch (item.kind) {
    case 'breadboard': return `${item.model}-point breadboard`;
    case 'supply': return 'Power supply';
    case 'pushbutton': return 'Pushbutton';
    case 'switch': return 'SPDT slide switch';
    case 'potentiometer': return '10 kΩ linear potentiometer';
    case 'resistor': return `${resistanceLabel(item.ohms)} resistor`;
    case 'diode': return '1N4148 diode';
    case 'capacitor': return `${capacitanceLabel(item.microfarads)} ${item.kit ?? 'electrolytic'} capacitor`;
    case 'transistor': return `${item.model ?? '2N3904'} NPN transistor`;
    case 'sensor': return item.sensor === 'light' ? 'LDR light sensor' : '10 kΩ NTC thermistor';
    case 'jumper': return item.dupont ? 'Dupont M–M jumper' : `${partColors[item.color].name} jumper`;
    case 'led': return `${partColors[item.color].name} 5 mm LED`;
    case 'rgb-led': return '5 mm RGB LED · common cathode';
    case 'buzzer': return `5 V ${item.drive} buzzer`;
    case 'lamp': return `${item.volts} V incandescent lamp`;
    case 'motor': return '5 V TT gearmotor with wheel';
    case 'battery': return item.pack === '9v' ? '9 V NiMH battery with snap adapter' : '2 × rechargeable AA with holder';
    case 'regulator': return 'LM7805 linear regulator';
    case 'timer': return 'NE555 timer · DIP-8';
    case 'op-amp': return 'LM358 dual op-amp · DIP-8';
  }
}

export function itemKey(item: InventoryItem): string {
  switch (item.kind) {
    case 'breadboard': return `breadboard-${item.model}`;
    case 'resistor': return `resistor-${item.ohms}`;
    case 'capacitor': return `capacitor-${item.kit ? `${item.kit}-` : ''}${item.microfarads}`;
    case 'sensor': return `sensor-${item.sensor}`;
    case 'led': return `led-${item.color}`;
    case 'jumper': return item.dupont ? 'jumper-dupont' : `jumper-${item.color}`;
    case 'transistor': return item.model ?? item.kind;
    case 'buzzer': return `buzzer-${item.drive}`;
    case 'lamp': return `lamp-${item.volts}`;
    case 'battery': return `battery-${item.pack}`;
    default: return item.kind;
  }
}

export const inventoryPacks = [
  { name: '40 Dupont M–M jumpers', quantity: 40, includes: (item: InventoryItem) => item.kind === 'jumper' && item.dupont === true },
  { name: '120 electrolytic capacitors', quantity: 10, includes: (item: InventoryItem) => item.kind === 'capacitor' && item.kit === 'electrolytic' },
  { name: '250 ceramic capacitors', quantity: 10, includes: (item: InventoryItem) => item.kind === 'capacitor' && item.kit === 'ceramic' },
  { name: '10 P2N2222A transistors', quantity: 10, includes: (item: InventoryItem) => item.kind === 'transistor' && item.model === 'P2N2222A' },
];

export class PartInventory {
  private stock = new Map(stockItems.map(item => [itemKey(item),
    inventoryPacks.find(pack => pack.includes(item))?.quantity ?? (item.kind === 'battery' ? 1 : 64)]));
  private listeners = new Set<() => void>();

  count(item: StockItem): number {
    return this.stock.get(itemKey(item)) ?? 0;
  }

  take(item: StockItem): boolean {
    const quantity = this.count(item);
    if (!quantity) return false;
    this.stock.set(itemKey(item), quantity - 1);
    this.notify();
    return true;
  }

  restore(item: StockItem): void {
    this.stock.set(itemKey(item), this.count(item) + 1);
    this.notify();
  }

  onChange(listener: () => void): void {
    this.listeners.add(listener);
    listener();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
