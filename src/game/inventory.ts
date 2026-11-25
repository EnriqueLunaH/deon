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
const resistanceValues = [330, 1000] as const;
export type Resistance = typeof resistanceValues[number];
export type StockItem =
  | { readonly kind: 'jumper'; readonly color: PartColor }
  | { readonly kind: 'led'; readonly color: PartColor }
  | { readonly kind: 'resistor'; readonly ohms: Resistance }
  | { readonly kind: 'pushbutton' };
export type WorkbenchTool = StockItem | { readonly kind: 'supply' };
export type InventoryItem = WorkbenchTool | { readonly kind: 'breadboard'; readonly model: BreadboardId };

const stockItems: readonly StockItem[] = [
  ...colors.map(color => ({ kind: 'jumper' as const, color })),
  ...colors.map(color => ({ kind: 'led' as const, color })),
  ...resistanceValues.map(ohms => ({ kind: 'resistor' as const, ohms })),
  { kind: 'pushbutton' },
];
export const inventoryItems: readonly InventoryItem[] = [
  { kind: 'breadboard', model: '400' },
  { kind: 'breadboard', model: '830' },
  { kind: 'breadboard', model: '840' },
  ...stockItems,
  { kind: 'supply' },
];

export function resistanceLabel(ohms: Resistance): string {
  return ohms === 1000 ? '1 kΩ' : `${ohms} Ω`;
}

export function itemLabel(item: InventoryItem): string {
  if (item.kind === 'breadboard') return `${item.model}-point breadboard`;
  if (item.kind === 'supply') return 'Power supply';
  if (item.kind === 'pushbutton') return 'Pushbutton';
  if (item.kind === 'resistor') return `${resistanceLabel(item.ohms)} resistor`;
  return `${partColors[item.color].name} ${item.kind === 'led' ? 'LED' : 'jumper'}`;
}

export function itemKey(item: InventoryItem): string {
  if (item.kind === 'breadboard') return `breadboard-${item.model}`;
  if (item.kind === 'supply' || item.kind === 'pushbutton') return item.kind;
  return `${item.kind}-${item.kind === 'resistor' ? item.ohms : item.color}`;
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
