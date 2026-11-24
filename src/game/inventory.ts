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
export const colorSlots = Object.keys(partColors) as readonly PartColor[];
export const partNames = { jumper: 'jumper', led: 'LED' } as const;
export type PartKind = keyof typeof partNames;

function makeStock() {
  return new Map(colorSlots.map(color => [color, 64]));
}

export class PartInventory {
  private activeSlot = 0;
  private activeKind: PartKind = 'jumper';
  private stock = { jumper: makeStock(), led: makeStock() };
  private listeners = new Set<() => void>();

  get selectedColor(): PartColor {
    return colorSlots[this.activeSlot];
  }

  get selectedKind(): PartKind {
    return this.activeKind;
  }

  selectKind(kind: PartKind): void {
    if (kind === this.activeKind) return;
    this.activeKind = kind;
    this.notify();
  }

  count(kind: PartKind, color: PartColor): number {
    return this.stock[kind].get(color)!;
  }

  select(slot: number): void {
    if (slot === this.activeSlot || colorSlots[slot] === undefined) return;
    this.activeSlot = slot;
    this.notify();
  }

  cycle(direction: number): void {
    this.select((this.activeSlot + Math.sign(direction) + colorSlots.length) % colorSlots.length);
  }

  take(kind: PartKind, color: PartColor): boolean {
    const quantity = this.count(kind, color);
    if (!quantity) return false;
    this.stock[kind].set(color, quantity - 1);
    this.notify();
    return true;
  }

  restore(kind: PartKind, color: PartColor): void {
    this.stock[kind].set(color, this.count(kind, color) + 1);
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
