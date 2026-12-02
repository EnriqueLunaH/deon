import { breadboardLayouts } from './breadboard';
import type { Furniture } from './furniture';
import type { InventoryItem } from './inventory';

export type ItemArt = InventoryItem | { kind: Furniture };

export interface Dimensions {
  width: number;
  depth: number;
  height: number;
}

const dimensions = (width: number, depth: number, height: number): Dimensions => ({ width, depth, height });

export const tableSize = dimensions(2.82, 1.18, 0.99);
export const tableLegX = tableSize.width / 2 - 0.195;
export const tableFastenerDiameter = 0.035;
const matClearance = 0.045;
export const matSize = dimensions(2 * (tableLegX - matClearance) - tableFastenerDiameter, 0.87, 0.006);
export const supplySize = dimensions(0.21, 0.15, 0.105);

export const batterySizes = {
  '9v': dimensions(0.0485, 0.0265, 0.0175),
  '2aa': dimensions(0.0582, 0.032, 0.0154),
};

export function toMillimeters({ width, depth, height }: Dimensions): Dimensions {
  return dimensions(width * 1000, depth * 1000, height * 1000);
}

// Nominal package dimensions. Leads and flexible cables are shown bent or trimmed.
export function itemDimensions(item: ItemArt): Dimensions {
  switch (item.kind) {
    case 'table': return toMillimeters(tableSize);
    case 'mat': return toMillimeters(matSize);
    case 'supply': return toMillimeters(supplySize);
    case 'battery': return toMillimeters(batterySizes[item.pack]);
    case 'breadboard': return toMillimeters(breadboardLayouts[item.model].size);
    case 'jumper': return dimensions(item.dupont ? 150 : 100, 1.4, 1.4); // Cable length and insulation diameter.
    case 'resistor': return dimensions(6.5, 2.5, 2.5); // Vishay MRS25.
    case 'diode': return item.model ? dimensions(5.2, 2.7, 2.7) : dimensions(4.25, 1.85, 1.85);
    case 'led':
    case 'rgb-led': return dimensions(5.9, 5.9, 8.6); // 5 mm lens, including the mounting flange.
    case 'capacitor': {
      if (item.kit === 'ceramic') return item.microfarads >= 0.047 ? dimensions(6, 2.5, 6) : dimensions(4.5, 2, 4.5);
      if (item.microfarads >= 1000) return dimensions(10, 10, 16);
      if (item.microfarads >= 470) return dimensions(8, 8, 12);
      if (item.microfarads >= 100) return dimensions(6.3, 6.3, 11);
      if (item.microfarads >= 22) return dimensions(5, 5, 9);
      return dimensions(4, 4, 7);
    }
    case 'pushbutton': return dimensions(6, 6, 5);
    case 'switch': return dimensions(8.6, 4.3, 7);
    case 'potentiometer': return dimensions(9.5, 9.5, 16);
    case 'transistor': return dimensions(4.8, 4, 4.8);
    case 'sensor': return item.sensor === 'light' ? dimensions(5.2, 5.2, 2.3) : dimensions(4, 2.5, 4);
    case 'soil-sensor': return item.technology === 'resistive' ? dimensions(60, 20, 5) : dimensions(98, 23, 5);
    case 'mosfet':
    case 'regulator': return dimensions(10.2, 15.7, 4.5); // TO-220 body lying flat.
    case 'relay': return dimensions(19.2, 15.5, 15.3);
    case 'timer':
    case 'op-amp': return dimensions(9.81, 6.35, 3.3); // PDIP body, excluding formed pins.
    case 'buzzer': return dimensions(12, 12, item.drive === 'active' ? 9.5 : 7.5);
    case 'lamp': return dimensions(10, 10, 18);
    case 'motor': return dimensions(72, 40, 65); // Assembly with 65 mm wheel.
    case 'pump': return dimensions(43, 24, 30);
  }
}
