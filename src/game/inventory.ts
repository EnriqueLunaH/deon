import type { BreadboardId } from './breadboard';
import { tr } from './locale';

export const partColors = {
  red: { name: 'Red', es: 'rojo', hex: '#ef5754' },
  blue: { name: 'Blue', es: 'azul', hex: '#509af0' },
  green: { name: 'Green', es: 'verde', hex: '#45b774' },
  yellow: { name: 'Yellow', es: 'amarillo', hex: '#f1cb54' },
  orange: { name: 'Orange', es: 'naranja', hex: '#f59648' },
  purple: { name: 'Purple', es: 'morado', hex: '#b77ae6' },
  black: { name: 'Black', es: 'negro', hex: '#30363e' },
  white: { name: 'White', es: 'blanco', hex: '#f7f3e8' },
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
export type SoilSensorType = 'resistive' | 'capacitive';
export type DeviceItem =
  | { readonly kind: 'switch' }
  | { readonly kind: 'potentiometer' }
  | { readonly kind: 'rgb-led' }
  | { readonly kind: 'buzzer'; readonly drive: 'active' | 'passive' }
  | { readonly kind: 'lamp'; readonly volts: 5 | 9 | 12 }
  | { readonly kind: 'motor' }
  | { readonly kind: 'pump' }
  | { readonly kind: 'soil-sensor'; readonly technology: SoilSensorType }
  | { readonly kind: 'mosfet' }
  | { readonly kind: 'relay' }
  | { readonly kind: 'battery'; readonly pack: '9v' | '2aa' }
  | { readonly kind: 'regulator' }
  | { readonly kind: 'op-amp' }
  | { readonly kind: 'timer' };

export type PlaceableItem =
  | { readonly kind: 'jumper'; readonly color: PartColor; readonly dupont?: true }
  | { readonly kind: 'led'; readonly color: PartColor }
  | { readonly kind: 'resistor'; readonly ohms: Resistance }
  | { readonly kind: 'pushbutton' }
  | { readonly kind: 'diode'; readonly model?: 'NTE116' }
  | { readonly kind: 'capacitor'; readonly microfarads: number; readonly kit?: 'electrolytic' | 'ceramic' }
  | { readonly kind: 'transistor'; readonly model?: 'P2N2222A' }
  | { readonly kind: 'sensor'; readonly sensor: SensorType }
  | DeviceItem;
export type WorkbenchTool = PlaceableItem | { readonly kind: 'supply' };
export type InventoryItem = WorkbenchTool | { readonly kind: 'breadboard'; readonly model: BreadboardId };

export const inventoryItems: readonly InventoryItem[] = [
  { kind: 'breadboard', model: '400' },
  { kind: 'breadboard', model: '830' },
  { kind: 'breadboard', model: '840' },
  ...colors.filter(color => color !== 'white').map(color => ({ kind: 'jumper' as const, color })),
  { kind: 'jumper', color: 'orange', dupont: true },
  ...colors.map(color => ({ kind: 'led' as const, color })),
  { kind: 'rgb-led' },
  ...resistanceValues.map(ohms => ({ kind: 'resistor' as const, ohms })),
  { kind: 'pushbutton' },
  { kind: 'switch' },
  { kind: 'potentiometer' },
  { kind: 'diode' },
  { kind: 'diode', model: 'NTE116' },
  ...legacyCapacitances.map(microfarads => ({ kind: 'capacitor' as const, microfarads })),
  ...electrolyticValues.map(microfarads => ({ kind: 'capacitor' as const, microfarads, kit: 'electrolytic' as const })),
  ...ceramicPicofarads.map(pf => ({ kind: 'capacitor' as const, microfarads: pf / 1e6, kit: 'ceramic' as const })),
  { kind: 'transistor' },
  { kind: 'transistor', model: 'P2N2222A' },
  { kind: 'sensor', sensor: 'light' },
  { kind: 'sensor', sensor: 'temperature' },
  { kind: 'soil-sensor', technology: 'resistive' },
  { kind: 'soil-sensor', technology: 'capacitive' },
  { kind: 'mosfet' },
  { kind: 'relay' },
  { kind: 'buzzer', drive: 'active' },
  { kind: 'buzzer', drive: 'passive' },
  ...([5, 9, 12] as const).map(volts => ({ kind: 'lamp' as const, volts })),
  { kind: 'motor' },
  { kind: 'pump' },
  { kind: 'battery', pack: '9v' },
  { kind: 'battery', pack: '2aa' },
  { kind: 'regulator' },
  { kind: 'timer' },
  { kind: 'op-amp' },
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
    case 'breadboard': return tr(`${item.model}-point breadboard`, `Protoboard de ${item.model} puntos`);
    case 'supply': return tr('Power supply', 'Fuente de alimentación');
    case 'pushbutton': return tr('Pushbutton', 'Pulsador');
    case 'switch': return tr('SPDT slide switch', 'Interruptor deslizante SPDT');
    case 'potentiometer': return tr('10 kΩ linear potentiometer', 'Potenciómetro lineal de 10 kΩ');
    case 'resistor': return tr(`${resistanceLabel(item.ohms)} resistor`, `Resistencia de ${resistanceLabel(item.ohms)}`);
    case 'diode': return item.model ? tr('NTE116 rectifier diode', 'Diodo rectificador NTE116') : tr('1N4148 diode', 'Diodo 1N4148');
    case 'capacitor': return tr(`${capacitanceLabel(item.microfarads)} ${item.kit ?? 'electrolytic'} capacitor${item.kit ? '' : ' · ideal'}`, `Capacitor ${item.kit === 'ceramic' ? 'cerámico' : 'electrolítico'} de ${capacitanceLabel(item.microfarads)}${item.kit ? '' : ' · ideal'}`);
    case 'transistor': return tr(`${item.model ?? '2N3904'} NPN transistor`, `Transistor NPN ${item.model ?? '2N3904'}`);
    case 'sensor': return item.sensor === 'light' ? tr('LDR light sensor', 'Sensor de luz LDR') : tr('10 kΩ NTC thermistor', 'Termistor NTC de 10 kΩ');
    case 'soil-sensor': return item.technology === 'resistive' ? tr('Resistive soil moisture sensor', 'Sensor resistivo de humedad del suelo') : tr('Capacitive soil moisture sensor', 'Sensor capacitivo de humedad del suelo');
    case 'jumper': return item.dupont ? tr('Dupont M–M jumper', 'Cable Dupont M–M') : tr(`${partColors[item.color].name} jumper`, `Cable ${partColors[item.color].es}`);
    case 'led': return tr(`${partColors[item.color].name} 5 mm LED`, `LED ${partColors[item.color].es} de 5 mm`);
    case 'rgb-led': return tr('5 mm RGB LED · common cathode', 'LED RGB de 5 mm · cátodo común');
    case 'buzzer': return tr(`5 V ${item.drive} buzzer`, `Zumbador ${item.drive === 'active' ? 'activo' : 'pasivo'} de 5 V`);
    case 'lamp': return tr(`${item.volts} V incandescent lamp`, `Foco incandescente de ${item.volts} V`);
    case 'motor': return tr('5 V TT gearmotor with wheel', 'Motorreductor TT de 5 V con rueda');
    case 'pump': return tr('5 V submersible water pump', 'Bomba de agua sumergible de 5 V');
    case 'mosfet': return tr('FQP30N06L N-channel MOSFET', 'MOSFET de canal N FQP30N06L');
    case 'relay': return tr('5 V SPDT relay (SRD-05VDC-SL-C)', 'Relevador SPDT de 5 V (SRD-05VDC-SL-C)');
    case 'battery': return item.pack === '9v' ? tr('9 V NiMH battery with snap adapter', 'Batería NiMH de 9 V con conector') : tr('Rechargeable AA pair with holder', 'Dos pilas AA recargables con portapilas');
    case 'regulator': return tr('LM7805 linear regulator', 'Regulador lineal LM7805');
    case 'timer': return tr('NE555 timer · DIP-8', 'Temporizador NE555 · DIP-8');
    case 'op-amp': return tr('LM358 dual op-amp · DIP-8', 'Amplificador operacional doble LM358 · DIP-8');
  }
}

export function itemKey(item: InventoryItem): string {
  switch (item.kind) {
    case 'breadboard': return `breadboard-${item.model}`;
    case 'resistor': return `resistor-${item.ohms}`;
    case 'capacitor': return `capacitor-${item.kit ? `${item.kit}-` : ''}${item.microfarads}`;
    case 'sensor': return `sensor-${item.sensor}`;
    case 'soil-sensor': return `soil-sensor-${item.technology}`;
    case 'diode': return item.model ? 'diode-nte116' : item.kind;
    case 'led': return `led-${item.color}`;
    case 'jumper': return item.dupont ? 'jumper-dupont' : `jumper-${item.color}`;
    case 'transistor': return item.model ?? item.kind;
    case 'buzzer': return `buzzer-${item.drive}`;
    case 'lamp': return `lamp-${item.volts}`;
    case 'battery': return `battery-${item.pack}`;
    default: return item.kind;
  }
}

export const inventoryGroups = [
  { name: 'Electrolytic capacitors', es: 'Capacitores electrolíticos', includes: (item: InventoryItem) => item.kind === 'capacitor' && item.kit === 'electrolytic' },
  { name: 'Ceramic capacitors', es: 'Capacitores cerámicos', includes: (item: InventoryItem) => item.kind === 'capacitor' && item.kit === 'ceramic' },
];
