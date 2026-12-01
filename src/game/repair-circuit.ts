import { Breadboard, createPart, partContacts, type BreadboardLayout } from './breadboard';
import { motorRpm } from './component-models';
import { itemKey, type DeviceItem } from './inventory';
import { measureVoltage, type SupplyReadback, type SupplySettings } from './power-supply';

export const repairKinds = ['lamp', 'chime', 'fan'] as const;
export type RepairKind = typeof repairKinds[number];

type RepairCopy = Record<'name' | 'briefing' | 'hint' | 'goal' | 'working', [string, string]>;
export const repairDetails: Record<RepairKind, { item: DeviceItem } & RepairCopy> = {
  lamp: {
    item: { kind: 'lamp', volts: 5 },
    name: ['Porch lamp', 'Lámpara de la entrada'],
    briefing: ['The porch lamp went dark after a wire came loose. Can you get it to light at 5 V?',
      'La lámpara de la entrada se apagó después de que se soltó un cable. ¿Puedes encenderla a 5 V?'],
    hint: ['Check continuity from the lamp’s return at A5 to the negative lead at B8. A jumper can bridge those two strips.',
      'Comprueba la continuidad entre el retorno de la lámpara en A5 y el negativo en B8. Un cable puede unir esas dos tiras.'],
    goal: ['Light the 5 V bulb.', 'Enciende el foco de 5 V.'],
    working: ['The porch lamp is on.', 'La lámpara de la entrada volvió a encender.'],
  },
  chime: {
    item: { kind: 'buzzer', drive: 'active' },
    name: ['Door chime', 'Timbre de la puerta'],
    briefing: ['The door chime stopped sounding after the leads were reconnected. The buzzer needs the right polarity at 5 V.',
      'El timbre dejó de sonar desde que reconectaron los cables. El zumbador necesita 5 V con la polaridad correcta.'],
    hint: ['The buzzer has + at A2 and − at A4. Use the voltmeter and check where the supply leads are connected.',
      'El zumbador tiene + en A2 y − en A4. Usa el voltímetro y revisa dónde están conectados los cables de la fuente.'],
    goal: ['Sound the 5 V buzzer.', 'Haz sonar el zumbador de 5 V.'],
    working: ['The door chime works again.', 'El timbre volvió a sonar.'],
  },
  fan: {
    item: { kind: 'motor' },
    name: ['Desk fan', 'Ventilador de mesa'],
    briefing: ['The desk fan barely turns after a change to the power supply. It should run steadily at 5 V.',
      'El ventilador de mesa apenas gira desde que ajustaron la fuente. Debería girar de forma estable a 5 V.'],
    hint: ['Check the supply’s CC reading. Keep 5 V and raise the current limit so the motor can start. Try around 800 mA.',
      'Revisa la lectura CC de la fuente. Conserva los 5 V y sube el límite de corriente para que arranque el motor. Prueba con unos 800 mA.'],
    goal: ['Run the fan in the forward direction at 5 V.', 'Haz girar el ventilador hacia adelante a 5 V.'],
    working: ['The desk fan is spinning again.', 'El ventilador de mesa volvió a girar.'],
  },
};

export function createRepairCircuit(kind: RepairKind, layout: BreadboardLayout) {
  const board = new Breadboard(layout);
  const [rowA, rowB] = layout.upperTerminals;
  board.insertPart(createPart(repairDetails[kind].item, [rowA[1], rowA[kind === 'chime' ? 3 : 4]])!);
  board.connectLead('positive', rowB[kind === 'chime' ? 3 : 1]);
  board.connectLead('negative', rowB[kind === 'lamp' ? 7 : kind === 'chime' ? 1 : 4]);
  const settings: SupplySettings = { enabled: true, voltage: 5, currentLimit: kind === 'fan' ? 25 : kind === 'lamp' ? 220 : 40 };
  return { board, settings };
}

export function checkRepair(kind: RepairKind, board: Breadboard, power: SupplyReadback): 'off' | 'short' | 'fault' | 'pass' {
  if (power.mode === 'Off') return 'off';
  if (power.shorted) return 'short';
  if (!power.converged || power.mode === 'EXT') return 'fault';
  const expected = itemKey(repairDetails[kind].item);
  for (const part of board.parts) {
    if (itemKey(part) !== expected) continue;
    const [positive, negative] = partContacts(part);
    const measured = measureVoltage(board, power, positive, negative);
    if (measured === undefined) continue;
    const voltage = kind === 'lamp' ? Math.abs(measured) : measured;
    if (voltage < 4.5 || voltage > 5.5) continue;
    if (part.kind === 'lamp' && Math.abs(power.pinCurrents.get(part)?.[0] ?? 0) >= 45) return 'pass';
    if (part.kind === 'buzzer' && (power.pinCurrents.get(part)?.[0] ?? 0) >= 10) return 'pass';
    if (part.kind === 'motor' && motorRpm(board.state(part)) >= 135) return 'pass';
  }
  return 'fault';
}
