import type { BreadboardId } from './breadboard';

export const partColors = {
  red: { name: 'Red', hex: '#ef5754' },
  blue: { name: 'Blue', hex: '#509af0' },
  green: { name: 'Green', hex: '#45b774' },
  yellow: { name: 'Yellow', hex: '#f1cb54' },
  orange: { name: 'Orange', hex: '#f59648' },
  purple: { name: 'Purple', hex: '#b77ae6' },
  black: { name: 'Black', hex: '#30363e' },
} as const;

export type PartColor = keyof typeof partColors;
const colors = Object.keys(partColors) as PartColor[];
const resistanceValues = [330, 1000, 10000] as const;
const capacitanceValues = [100, 1000] as const;
export type Resistance = typeof resistanceValues[number];
export type Capacitance = typeof capacitanceValues[number];
export type SensorType = 'light' | 'temperature';
export type StockItem =
  | { readonly kind: 'jumper'; readonly color: PartColor }
  | { readonly kind: 'led'; readonly color: PartColor }
  | { readonly kind: 'resistor'; readonly ohms: Resistance }
  | { readonly kind: 'pushbutton' }
  | { readonly kind: 'diode' }
  | { readonly kind: 'capacitor'; readonly microfarads: Capacitance }
  | { readonly kind: 'transistor' }
  | { readonly kind: 'sensor'; readonly sensor: SensorType };
export type WorkbenchTool = StockItem | { readonly kind: 'supply' };
export type InventoryItem = WorkbenchTool | { readonly kind: 'breadboard'; readonly model: BreadboardId };

const stockItems: readonly StockItem[] = [
  ...colors.map(color => ({ kind: 'jumper' as const, color })),
  ...colors.map(color => ({ kind: 'led' as const, color })),
  ...resistanceValues.map(ohms => ({ kind: 'resistor' as const, ohms })),
  { kind: 'pushbutton' },
  { kind: 'diode' },
  ...capacitanceValues.map(microfarads => ({ kind: 'capacitor' as const, microfarads })),
  { kind: 'transistor' },
  { kind: 'sensor', sensor: 'light' },
  { kind: 'sensor', sensor: 'temperature' },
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

export function itemLabel(item: InventoryItem): string {
  if (item.kind === 'breadboard') return `${item.model}-point breadboard`;
  if (item.kind === 'supply') return 'Power supply';
  if (item.kind === 'pushbutton') return 'Pushbutton';
  if (item.kind === 'resistor') return `${resistanceLabel(item.ohms)} resistor`;
  if (item.kind === 'diode') return '1N4148 diode';
  if (item.kind === 'capacitor') return `${item.microfarads} µF capacitor`;
  if (item.kind === 'transistor') return '2N3904 NPN transistor';
  if (item.kind === 'sensor') return item.sensor === 'light' ? 'LDR light sensor' : '10 kΩ NTC thermistor';
  return `${partColors[item.color].name} ${item.kind === 'led' ? 'LED' : 'jumper'}`;
}

export function itemKey(item: InventoryItem): string {
  if (item.kind === 'breadboard') return `breadboard-${item.model}`;
  if (item.kind === 'resistor') return `resistor-${item.ohms}`;
  if (item.kind === 'capacitor') return `capacitor-${item.microfarads}`;
  if (item.kind === 'sensor') return `sensor-${item.sensor}`;
  if (item.kind === 'led' || item.kind === 'jumper') return `${item.kind}-${item.color}`;
  return item.kind;
}

export class PartInventory {
  private stock = new Map(stockItems.map(item => [itemKey(item), 64]));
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
