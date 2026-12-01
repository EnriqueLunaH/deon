import type { InventoryItem } from './inventory';

export const inventoryCategories = [
  { id: 'breadboard', title: 'Breadboards', esTitle: 'Protoboards' },
  { id: 'jumper', title: 'Wires', esTitle: 'Cables' },
  { id: 'led', title: 'LEDs', esTitle: 'LEDs' },
  { id: 'resistor', title: 'Resistors', esTitle: 'Resistencias' },
  { id: 'diode', title: 'Diodes', esTitle: 'Diodos' },
  { id: 'capacitor', title: 'Capacitors', esTitle: 'Capacitores' },
  { id: 'transistor', title: 'Transistors & MOSFETs', esTitle: 'Transistores y MOSFET' },
  { id: 'sensor', title: 'Sensors', esTitle: 'Sensores' },
  { id: 'pushbutton', title: 'Switches & relays', esTitle: 'Interruptores y relevadores' },
  { id: 'potentiometer', title: 'Potentiometers', esTitle: 'Potenciómetros' },
  { id: 'ic', title: 'Integrated circuits', esTitle: 'Circuitos integrados' },
  { id: 'load', title: 'Buzzers & loads', esTitle: 'Zumbadores y cargas' },
  { id: 'supply', title: 'Power', esTitle: 'Alimentación' },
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
