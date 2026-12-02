import { tr } from './locale';

// What each part does, for tooltips.
export function componentHelp(kind: string): { name: string; summary: string; uses: string } | undefined {
  const help: Record<string, [[string, string], [string, string], [string, string]]> = {
    led: [['LED', 'LED'], ['Emits light when current flows from anode (+) to cathode (−).', 'Emite luz cuando la corriente va del ánodo (+) al cátodo (−).'],
      ['Indicators, status lights.', 'Indicadores, luces de estado.']],
    resistor: [['Resistor', 'Resistencia'], ['Limits current: I = V / R.', 'Limita la corriente: I = V / R.'],
      ['LED current limiting, voltage dividers.', 'Limitar la corriente de un LED, divisores de voltaje.']],
    switch: [['Slide switch', 'Interruptor deslizante'], ['Latching SPDT switch: connects the common pin to one of two throws.', 'Interruptor SPDT con retención: une el pin común a uno de dos contactos.'],
      ['Power on/off, mode selection.', 'Encender y apagar, elegir modos.']],
    pushbutton: [['Pushbutton', 'Pulsador'], ['Momentary contact that connects only while held.', 'Contacto momentáneo que solo conecta mientras se sostiene.'],
      ['Doorbells, user input.', 'Timbres, entradas del usuario.']],
    jumper: [['Jumper wire', 'Cable puente'], ['Connects two strips with almost no resistance.', 'Une dos tiras casi sin resistencia.'], ['Wiring between rows and rails.', 'Cablear entre filas y rieles.']],
    diode: [['Diode', 'Diodo'], ['Lets current pass from anode to the banded cathode only.', 'Deja pasar la corriente solo del ánodo al cátodo marcado.'], ['Rectifiers, flyback protection.', 'Rectificadores, protección contra picos.']],
    capacitor: [['Capacitor', 'Capacitor'], ['Stores charge; voltage changes gradually.', 'Almacena carga; su voltaje cambia gradualmente.'], ['Filters, timing with a resistor.', 'Filtros, temporización con una resistencia.']],
    transistor: [['NPN transistor', 'Transistor NPN'], ['A small base current controls a larger collector current.', 'Una corriente pequeña en la base controla una mayor en el colector.'], ['Switches, amplifiers.', 'Interruptores, amplificadores.']],
    sensor: [['Sensor', 'Sensor'], ['Resistance changes with light or temperature.', 'Su resistencia cambia con la luz o la temperatura.'], ['Light and temperature sensing with a divider.', 'Medir luz o temperatura con un divisor.']],
    timer: [['NE555 timer', 'Temporizador NE555'], ['Generates pulses set by external resistors and a capacitor.', 'Genera pulsos fijados por resistencias y un capacitor externos.'], ['Blinkers, tone generators.', 'Intermitentes, generadores de tono.']],
    potentiometer: [['Potentiometer', 'Potenciómetro'], ['Adjustable divider: the wiper moves between the two ends.', 'Divisor ajustable: el cursor se mueve entre los extremos.'], ['Volume and brightness controls.', 'Controles de volumen y brillo.']],
  };
  const entry = help[kind];
  return entry && { name: tr(...entry[0]), summary: tr(...entry[1]), uses: tr(...entry[2]) };
}
