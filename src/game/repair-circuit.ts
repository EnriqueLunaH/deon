import { Breadboard, createPart, partContacts, type BreadboardLayout } from './breadboard';
import { motorRpm } from './component-models';
import { itemKey, type DeviceItem, type PlaceableItem } from './inventory';
import { measureVoltage, type SupplyReadback, type SupplySettings } from './power-supply';

export const repairKinds = ['lamp', 'chime', 'fan', 'pumpkin'] as const;
export type RepairKind = typeof repairKinds[number];

type RepairCopy = Record<'name' | 'briefing' | 'hint' | 'goal' | 'working' | 'tool', [string, string]>;
export const repairDetails: Record<RepairKind, { item: DeviceItem | Extract<PlaceableItem, { kind: 'led' }> } & RepairCopy> = {
  lamp: {
    item: { kind: 'lamp', volts: 5 },
    name: ['Porch lamp', 'Lámpara de la entrada'],
    briefing: ['The porch lamp went dark after a wire came loose. Can you get it to light at 5 V?',
      'La lámpara de la entrada se apagó después de que se soltó un cable. ¿Puedes encenderla a 5 V?'],
    hint: ['A5 and B5 share a strip, as do B8 and C8. Equip a jumper and click B5, then C8 to reconnect the return path.',
      'A5 y B5 comparten una tira, igual que B8 y C8. Equipa un cable y elige B5 y luego C8 para reconectar el retorno.'],
    goal: ['Reconnect the open return path to light the 5 V bulb.', 'Reconecta el retorno abierto para encender el foco de 5 V.'],
    working: ['The porch lamp is on.', 'La lámpara de la entrada volvió a encender.'],
    tool: ['Equip jumper', 'Equipar cable'],
  },
  chime: {
    item: { kind: 'buzzer', drive: 'active' },
    name: ['Door chime', 'Timbre de la puerta'],
    briefing: ['The door chime stopped sounding after the leads were reconnected. The buzzer needs the right polarity at 5 V.',
      'El timbre dejó de sonar desde que reconectaron los cables. El zumbador necesita 5 V con la polaridad correcta.'],
    hint: ['Turn the supply off. Choose the positive lead and move it to C2, then move the negative lead to C4. Turn the supply back on.',
      'Apaga la fuente. Selecciona el cable positivo y muévelo a C2. Luego mueve el negativo a C4 y vuelve a encender la fuente.'],
    goal: ['Correct the polarity to sound the 5 V buzzer.', 'Corrige la polaridad para hacer sonar el zumbador de 5 V.'],
    working: ['The door chime works again.', 'El timbre volvió a sonar.'],
    tool: ['Open power source', 'Abrir la fuente'],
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
    tool: ['Adjust current limit', 'Ajustar límite de corriente'],
  },
  pumpkin: {
    item: { kind: 'led', color: 'orange' },
    name: ['Jack-o’-lantern', 'Calabaza de Halloween'],
    briefing: ['The jack-o’-lantern went dark after someone pulled the resistor beside its LED. Put one back so it glows without burning out.',
      'La calabaza se apagó cuando alguien quitó la resistencia de su LED. Pon una para que brille sin quemarse.'],
    hint: ['An LED needs a resistor to limit its current. Equip the 330 Ω resistor and place it from C4 to C9, between the cathode and the negative lead.',
      'Un LED necesita una resistencia que limite su corriente. Equipa la de 330 Ω y colócala de C4 a C9, entre el cátodo y el negativo.'],
    goal: ['Light the orange LED with 5 to 20 mA.', 'Enciende el LED naranja con 5 a 20 mA.'],
    working: ['The jack-o’-lantern is glowing.', 'La calabaza volvió a brillar.'],
    tool: ['Equip 330 Ω resistor', 'Equipar resistencia de 330 Ω'],
  },
};

/** LED current window for the jack-o'-lantern, in milliamps. 220 Ω and 330 Ω pass at 5 V. */
export const pumpkinCurrent = { min: 5, max: 20 } as const;

export function createRepairCircuit(kind: RepairKind, layout: BreadboardLayout) {
  const board = new Breadboard(layout);
  const [rowA, rowB] = layout.upperTerminals;
  if (kind === 'pumpkin') {
    // The LED's cathode at A4 has no path to the negative lead at B9 until a resistor bridges C4 and C9.
    board.insertPart(createPart(repairDetails.pumpkin.item, [rowA[1], rowA[3]])!);
    board.connectLead('positive', rowB[1]);
    board.connectLead('negative', rowB[8]);
    return { board, settings: { enabled: true, voltage: 5, currentLimit: 60 } satisfies SupplySettings };
  }
  board.insertPart(createPart(repairDetails[kind].item, [rowA[1], rowA[kind === 'chime' ? 3 : 4]])!);
  board.connectLead('positive', rowB[kind === 'chime' ? 3 : 1]);
  board.connectLead('negative', rowB[kind === 'lamp' ? 7 : kind === 'chime' ? 1 : 4]);
  // The intact lamp must also pass while its filament is cold.
  const settings: SupplySettings = { enabled: true, voltage: 5, currentLimit: kind === 'fan' ? 25 : kind === 'lamp' ? 650 : 40 };
  return { board, settings };
}

export const repairFeedback = {
  off: ['Turn on the power supply and try again.', 'Enciende la fuente y vuelve a probar.'],
  short: ['The output is shorted. Check for a direct connection between the positive and negative leads.', 'La salida está en corto. Revisa si los cables positivo y negativo quedaron conectados entre sí.'],
  unstable: ['No stable reading. Check the wiring and try again.', 'Sin lectura estable. Revisa el cableado y vuelve a probar.'],
  external: ['External voltage is driving the output. Check the other power sources.', 'Hay voltaje externo en la salida. Revisa las otras fuentes.'],
  missing: ['The device is missing from the board. Undo its removal or put it back.', 'El dispositivo no está en la protoboard. Deshaz la eliminación o vuelve a colocarlo.'],
  disconnected: ['The device has no voltage across it. Check the path from each terminal to the supply.', 'No hay voltaje entre los terminales del dispositivo. Revisa la conexión de cada terminal con la fuente.'],
  reversed: ['The polarity is reversed. Check which device terminal is connected to each supply lead.', 'La polaridad está invertida. Revisa a qué terminal del dispositivo llega cada cable de la fuente.'],
  limited: ['The supply is in CC (current limit) and the device needs more voltage. Check the current limit.', 'La fuente está en CC (límite de corriente) y el dispositivo necesita más voltaje. Revisa el límite de corriente.'],
  voltage: ['The device needs between 4.5 and 5.5 V across its terminals. Check the supply setting and wiring.', 'El dispositivo necesita entre 4.5 y 5.5 V entre sus terminales. Revisa el ajuste de la fuente y el cableado.'],
  weak: ['The device has voltage but still runs below its target. Check the circuit and test again.', 'El dispositivo recibe voltaje, pero aún no alcanza el rendimiento esperado. Revisa el circuito y vuelve a probar.'],
  unlit: ['The LED has no current path. Connect its cathode back to the negative lead through a resistor.', 'El LED no tiene por dónde cerrar el circuito. Conecta su cátodo al negativo a través de una resistencia.'],
  overcurrent: ['Too much current: the supply is limiting the LED. An LED needs a series resistor, not a plain wire.', 'Demasiada corriente: la fuente está limitando al LED. Un LED necesita una resistencia en serie, no un cable directo.'],
  dim: ['The LED glows too dimly. A smaller resistor lets more current through. Try 330 Ω.', 'El LED brilla muy poco. Una resistencia menor deja pasar más corriente. Prueba con 330 Ω.'],
} satisfies Record<string, [string, string]>;

type RepairResult = keyof typeof repairFeedback | 'pass';

export function checkRepair(kind: RepairKind, board: Breadboard, power: SupplyReadback): RepairResult {
  if (power.mode === 'Off') return 'off';
  if (power.shorted) return 'short';
  if (power.mode === 'EXT') return 'external';
  if (!power.converged) return 'unstable';
  const expected = itemKey(repairDetails[kind].item);
  let result: RepairResult = 'missing';
  for (const part of board.parts) {
    if (itemKey(part) !== expected) continue;
    const [positive, negative] = partContacts(part);
    const measured = measureVoltage(board, power, positive, negative) ?? 0;
    const voltage = Math.abs(measured);
    if (part.kind === 'led') {
      const current = power.branchCurrents.get(part) ?? 0;
      if (measured < -0.5) result = 'reversed';
      else if (Math.abs(current) < 0.05) result = 'unlit';
      else if (current > pumpkinCurrent.max || power.mode === 'CC') result = 'overcurrent';
      else if (current < pumpkinCurrent.min) result = 'dim';
      else return 'pass';
      continue;
    }
    if (voltage < 0.02) result = 'disconnected';
    else if (kind !== 'lamp' && measured < 0) result = 'reversed';
    else if (voltage < 4.5 && power.mode === 'CC') result = 'limited';
    else if (voltage < 4.5 || voltage > 5.5) result = 'voltage';
    else {
      if (part.kind === 'lamp' && Math.abs(power.pinCurrents.get(part)?.[0] ?? 0) >= 45) return 'pass';
      if (part.kind === 'buzzer' && (power.pinCurrents.get(part)?.[0] ?? 0) >= 10) return 'pass';
      if (part.kind === 'motor' && motorRpm(board.state(part)) >= 135) return 'pass';
      result = 'weak';
    }
  }
  return result;
}
