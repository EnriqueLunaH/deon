export const cableColors = {
  red: { name: 'Red', hex: '#ef5754' },
  blue: { name: 'Blue', hex: '#509af0' },
  green: { name: 'Green', hex: '#45b774' },
  yellow: { name: 'Yellow', hex: '#f1cb54' },
  orange: { name: 'Orange', hex: '#f59648' },
  purple: { name: 'Purple', hex: '#b77ae6' },
  black: { name: 'Black', hex: '#30363e' },
} as const;

export type CableColor = keyof typeof cableColors;
export const cableSlots = Object.keys(cableColors) as readonly CableColor[];

const startingQuantity = 64;

export class CableInventory {
  private activeSlot = 0;
  private quantities = new Map(cableSlots.map(color => [color, startingQuantity]));
  private listeners = new Set<() => void>();

  get selectedColor(): CableColor {
    return cableSlots[this.activeSlot];
  }

  count(color: CableColor): number {
    return this.quantities.get(color)!;
  }

  select(slot: number): void {
    if (slot === this.activeSlot || cableSlots[slot] === undefined) return;
    this.activeSlot = slot;
    this.notify();
  }

  cycle(direction: number): void {
    this.select((this.activeSlot + Math.sign(direction) + cableSlots.length) % cableSlots.length);
  }

  take(color: CableColor): boolean {
    const quantity = this.count(color);
    if (!quantity) return false;
    this.quantities.set(color, quantity - 1);
    this.notify();
    return true;
  }

  restore(color: CableColor): void {
    this.quantities.set(color, this.count(color) + 1);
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
