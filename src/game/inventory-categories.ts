import type { InventoryItem } from './inventory';

export const inventoryCategories = [
  { id: 'breadboard', label: 'Boards', title: 'Breadboards', esLabel: 'Placas', esTitle: 'Protoboards', tone: 'mist' },
  { id: 'jumper', label: 'Wires', title: 'Wires', esLabel: 'Cables', esTitle: 'Cables', tone: 'celadon' },
  { id: 'led', label: 'LEDs', title: 'LEDs', esLabel: 'LEDs', esTitle: 'LEDs', tone: 'coral' },
  { id: 'resistor', label: 'Resistors', title: 'Resistors', esLabel: 'Resistencias', esTitle: 'Resistencias', tone: 'amber' },
  { id: 'diode', label: 'Diodes', title: 'Diodes', esLabel: 'Diodos', esTitle: 'Diodos', tone: 'amber' },
  { id: 'capacitor', label: 'Capacitors', title: 'Capacitors', esLabel: 'Capacitores', esTitle: 'Capacitores', tone: 'mist' },
  { id: 'transistor', label: 'Transistors', title: 'Transistors & MOSFETs', esLabel: 'Transistores', esTitle: 'Transistores y MOSFET', tone: 'wisteria' },
  { id: 'sensor', label: 'Sensors', title: 'Sensors', esLabel: 'Sensores', esTitle: 'Sensores', tone: 'celadon' },
  { id: 'pushbutton', label: 'Switches', title: 'Switches & relays', esLabel: 'Interruptores', esTitle: 'Interruptores y relevadores', tone: 'coral' },
  { id: 'potentiometer', label: 'Pots', title: 'Potentiometers', esLabel: 'Potenciómetros', esTitle: 'Potenciómetros', tone: 'amber' },
  { id: 'ic', label: 'ICs', title: 'Integrated circuits', esLabel: 'Integrados', esTitle: 'Circuitos integrados', tone: 'wisteria' },
  { id: 'load', label: 'Loads', title: 'Buzzers & loads', esLabel: 'Cargas', esTitle: 'Zumbadores y cargas', tone: 'coral' },
  { id: 'supply', label: 'Power', title: 'Power', esLabel: 'Alimentación', esTitle: 'Alimentación', tone: 'celadon' },
] as const;

type CategoryId = typeof inventoryCategories[number]['id'];
type CategoryItemKind = Exclude<InventoryItem['kind'], CategoryId>;

const groupedKinds: Record<CategoryItemKind, CategoryId> = {
  'rgb-led': 'led', switch: 'pushbutton', regulator: 'ic', timer: 'ic', 'op-amp': 'ic',
  battery: 'supply', lamp: 'load', motor: 'load', buzzer: 'load', pump: 'load',
  'soil-sensor': 'sensor', mosfet: 'transistor', relay: 'pushbutton',
};

export function inventoryCategory(item: InventoryItem): CategoryId {
  const group = groupedKinds[item.kind as CategoryItemKind];
  return group ?? item.kind as CategoryId;
}

const marks: Record<CategoryId, readonly (readonly number[])[]> = {
  breadboard: [[2, 5, 18, 5, 18, 15, 2, 15, 2, 5], [3, 10, 17, 10],
    [6, 7, 6.5, 7], [10, 7, 10.5, 7], [14, 7, 14.5, 7], [6, 13, 6.5, 13], [10, 13, 10.5, 13], [14, 13, 14.5, 13]],
  jumper: [[3, 16, 3, 8, 6, 4, 14, 4, 17, 8, 17, 16], [1, 13, 5, 13], [15, 13, 19, 13]],
  led: [[2, 13, 6, 13, 6, 9, 13, 13, 6, 17, 6, 13], [13, 9, 13, 17], [13, 13, 18, 13],
    [9, 7, 12, 4, 10, 4], [12, 4, 12, 6], [14, 7, 17, 4, 15, 4], [17, 4, 17, 6]],
  resistor: [[1, 10, 4, 10, 6, 6, 8, 14, 10, 6, 12, 14, 14, 6, 16, 10, 19, 10]],
  diode: [[2, 10, 6, 10, 6, 5, 13, 10, 6, 15, 6, 10], [13, 5, 13, 15], [13, 10, 18, 10]],
  capacitor: [[2, 10, 8, 10], [8, 4, 8, 16], [12, 4, 12, 16], [12, 10, 18, 10]],
  transistor: [[2, 10, 8, 10], [8, 5, 8, 15], [8, 8, 15, 4, 15, 2], [8, 12, 15, 16, 15, 18], [11, 16, 15, 16, 13, 13]],
  sensor: [[3, 13, 6, 9, 9, 13, 12, 9, 15, 13, 18, 9], [5, 5, 8, 5], [13, 4, 15, 6], [10, 3, 10, 6]],
  pushbutton: [[2, 14, 6, 14], [14, 14, 18, 14], [6, 13, 6, 15], [14, 13, 14, 15], [5, 10, 15, 10], [10, 10, 10, 5], [7, 5, 13, 5]],
  potentiometer: [[2, 12, 5, 12, 6, 9, 8, 15, 10, 9, 12, 15, 14, 9, 15, 12, 18, 12], [15, 3, 10, 8, 10, 5], [10, 8, 13, 8]],
  ic: [[6, 4, 14, 4, 14, 16, 6, 16, 6, 4], [3, 6, 6, 6], [3, 10, 6, 10], [3, 14, 6, 14],
    [14, 6, 17, 6], [14, 10, 17, 10], [14, 14, 17, 14], [9, 6, 11, 6]],
  load: [[2, 8, 6, 8, 10, 4, 10, 16, 6, 12, 2, 12, 2, 8], [13, 7, 15, 10, 13, 13], [16, 4, 19, 10, 16, 16]],
  supply: [[2, 10, 7, 10], [7, 4, 7, 16], [11, 6, 11, 14], [11, 10, 18, 10], [2, 4, 5, 4], [3.5, 2.5, 3.5, 5.5]],
};

export function createCategoryMark(category: CategoryId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'inventory-mark';
  canvas.width = canvas.height = 40;
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d')!;
  context.scale(2, 2);
  context.strokeStyle = '#68463a';
  context.lineWidth = 1.35;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  for (const [x, y, ...points] of marks[category]) {
    context.moveTo(x, y);
    for (let index = 0; index < points.length; index += 2) context.lineTo(points[index], points[index + 1]);
  }
  context.stroke();
  return canvas;
}
