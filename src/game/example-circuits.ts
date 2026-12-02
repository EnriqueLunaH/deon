import { Breadboard, dip8Pins, createPart, type BreadboardLayout } from './breadboard';
import { connectLeads, placeOn, terminal, type BoardCircuit } from './demo-circuit';
import { tr } from './locale';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ParametricComponent {
  kind: 'potentiometer' | 'switch';
  label: string;
}

export interface CircuitTemplate {
  id: string;
  title: string;
  objective: string;
  difficulty: Difficulty;
  tags: string[];
  learningNotes: string;
  usage: string;
  parametricComponents: ParametricComponent[];
  build(layout: BreadboardLayout): BoardCircuit;
}

const jumper = { kind: 'jumper', color: 'black' } as const;
const redJumper = { kind: 'jumper', color: 'red' } as const;

// Astable NE555 with R1 = 1 kΩ, R2 = 10 kΩ and C = 47 µF: f ≈ 1.44 / ((R1 + 2·R2)·C) ≈ 1.5 Hz.
function buildBlinker(layout: BreadboardLayout): BoardCircuit {
  const board = new Breadboard(layout);
  connectLeads(board, 'G10', 'D10');
  const pins = dip8Pins(layout, terminal(layout, 'E10'));
  const timer = pins && createPart({ kind: 'timer' }, pins);
  if (!timer || !board.insertPart(timer)) throw new Error('NE555 does not fit');
  placeOn(board, redJumper, 'B11', 'J12');               // TRIG → THRES
  placeOn(board, redJumper, 'B13', 'J10');               // RESET → VCC
  placeOn(board, jumper, 'J14', 'C10');                  // capacitor − → GND
  placeOn(board, { kind: 'resistor', ohms: 1000 }, 'H10', 'H11');   // VCC → DISCH
  placeOn(board, { kind: 'resistor', ohms: 10000 }, 'G11', 'G12');  // DISCH → THRES
  placeOn(board, { kind: 'capacitor', microfarads: 47, kit: 'electrolytic' }, 'I12', 'I14');
  // The output sinks the LED current: VCC → 330 Ω → LED → OUT, lit while OUT is low.
  placeOn(board, { kind: 'resistor', ohms: 330 }, 'I10', 'I6');
  placeOn(board, { kind: 'led', color: 'green' }, 'H6', 'H8');
  placeOn(board, jumper, 'G8', 'A12');
  return { board, settings: { enabled: true, voltage: 5, currentLimit: 100 } };
}

// A potentiometer sets the base bias of a 2N3904; the LED in the collector shows the current gain.
function buildBias(layout: BreadboardLayout): BoardCircuit {
  const board = new Breadboard(layout);
  connectLeads(board, 'A1', 'A30');
  const pot = placeOn(board, { kind: 'potentiometer' }, 'B3', 'B4', 'B5');
  if (pot.kind === 'potentiometer') board.setPosition(pot, 0.15);
  placeOn(board, redJumper, 'C1', 'C5');                 // end 2 → +
  placeOn(board, jumper, 'C3', 'C30');                   // end 1 → −
  placeOn(board, { kind: 'resistor', ohms: 10000 }, 'D4', 'D8');
  placeOn(board, { kind: 'transistor' }, 'B7', 'B8', 'B9');
  placeOn(board, jumper, 'C7', 'D30');
  placeOn(board, { kind: 'resistor', ohms: 330 }, 'D1', 'D6');
  placeOn(board, { kind: 'led', color: 'yellow' }, 'A6', 'A9');
  return { board, settings: { enabled: true, voltage: 5, currentLimit: 100 } };
}

// The LDR and LED are in series: more light lowers the LDR resistance and brightens the LED.
function buildLightSensor(layout: BreadboardLayout): BoardCircuit {
  const board = new Breadboard(layout);
  connectLeads(board, 'A1', 'A20');
  placeOn(board, { kind: 'sensor', sensor: 'light' }, 'B1', 'B4');
  placeOn(board, { kind: 'resistor', ohms: 220 }, 'C4', 'C8');
  placeOn(board, { kind: 'led', color: 'blue' }, 'D8', 'D10');
  placeOn(board, jumper, 'C10', 'C20');
  return { board, settings: { enabled: true, voltage: 5, currentLimit: 100 } };
}

// A series diode blocks reverse current; 1000 µF keeps the LED lit for about a second after power off.
function buildPowerSupply(layout: BreadboardLayout): BoardCircuit {
  const board = new Breadboard(layout);
  connectLeads(board, 'A1', 'A8');
  placeOn(board, { kind: 'diode' }, 'B1', 'B5');
  placeOn(board, { kind: 'capacitor', microfarads: 1000, kit: 'electrolytic' }, 'C5', 'C8');
  placeOn(board, { kind: 'resistor', ohms: 1000 }, 'D5', 'D7');
  placeOn(board, { kind: 'led', color: 'red' }, 'E7', 'E8');
  return { board, settings: { enabled: true, voltage: 9, currentLimit: 100 } };
}

// Hold the pushbutton to close the loop. A good starting point for your own changes.
function buildPlayground(layout: BreadboardLayout): BoardCircuit {
  const board = new Breadboard(layout);
  connectLeads(board, 'A1', 'A10');
  placeOn(board, { kind: 'pushbutton' }, 'B1', 'B4');
  placeOn(board, { kind: 'resistor', ohms: 220 }, 'C4', 'C8');
  placeOn(board, { kind: 'led', color: 'white' }, 'D8', 'D10');
  return { board, settings: { enabled: true, voltage: 5, currentLimit: 50 } };
}

export function exampleCircuits(): CircuitTemplate[] {
  return [
    {
      id: 'led-blinker', difficulty: 'intermediate', tags: ['555', 'timer', 'LED'],
      title: tr('LED blinker', 'LED intermitente'),
      objective: tr('Make an LED blink about 1.5 times per second with an NE555 timer.', 'Haz que un LED parpadee unas 1,5 veces por segundo con un temporizador NE555.'),
      learningNotes: tr('The capacitor charges through 1 kΩ + 10 kΩ and discharges through 10 kΩ. The 555 flips its output at 1/3 and 2/3 of the supply. Try 22 µF for a faster blink.',
        'El capacitor se carga a través de 1 kΩ + 10 kΩ y se descarga por 10 kΩ. El 555 cambia su salida a 1/3 y 2/3 del voltaje. Prueba 22 µF para parpadear más rápido.'),
      usage: tr('Watch the green LED. Use V⎓ on the capacitor to see it ramp.', 'Mira el LED verde. Usa V⎓ en el capacitor para ver cómo sube.'),
      parametricComponents: [], build: buildBlinker,
    },
    {
      id: 'transistor-bias', difficulty: 'intermediate', tags: ['transistor', 'bias', 'potentiometer'],
      title: tr('Transistor bias amplifier', 'Amplificador con polarización'),
      objective: tr('Control a large collector current with a small base current.', 'Controla una corriente de colector grande con una corriente de base pequeña.'),
      learningNotes: tr('The potentiometer sets the base voltage. Through 10 kΩ only a fraction of a milliamp reaches the base, yet the LED current is many times larger: that ratio is the gain (β).',
        'El potenciómetro fija el voltaje de base. Por 10 kΩ llega a la base una fracción de miliamperio, pero la corriente del LED es muchas veces mayor: esa razón es la ganancia (β).'),
      usage: tr('Move the slider and compare base and collector currents with DC readings.', 'Mueve el control y compara las corrientes de base y colector con Lecturas de CC.'),
      parametricComponents: [{ kind: 'potentiometer', label: tr('Base bias', 'Polarización de base') }], build: buildBias,
    },
    {
      id: 'light-sensor', difficulty: 'beginner', tags: ['sensor', 'LDR', 'LED'],
      title: tr('Light sensor with LED', 'Sensor de luz con LED'),
      objective: tr('See how a light-dependent resistor changes current.', 'Observa cómo una fotorresistencia cambia la corriente.'),
      learningNotes: tr('An LDR’s resistance drops as light increases. In series with the LED, brighter light means more current.',
        'La resistencia de una fotorresistencia baja cuando aumenta la luz. En serie con el LED, más luz significa más corriente.'),
      usage: tr('Open Adjustments and move the light level.', 'Abre Ajustes y mueve el nivel de iluminación.'),
      parametricComponents: [], build: buildLightSensor,
    },
    {
      id: 'power-supply', difficulty: 'beginner', tags: ['diode', 'capacitor', 'filter'],
      title: tr('Diode and filter capacitor', 'Diodo y capacitor de filtro'),
      objective: tr('Protect a circuit from reverse polarity and smooth its supply.', 'Protege un circuito contra la polaridad inversa y suaviza su alimentación.'),
      learningNotes: tr('The diode drops about 0.7 V and blocks reverse current, as in the rectifier of a power supply. The 1000 µF capacitor stores charge: switch the supply off and the LED fades instead of going dark at once.',
        'El diodo cae unos 0,7 V y bloquea la corriente inversa, como en el rectificador de una fuente. El capacitor de 1000 µF almacena carga: apaga la fuente y el LED se desvanece en lugar de apagarse de golpe.'),
      usage: tr('Turn the supply off and on, and measure across the capacitor.', 'Apaga y enciende la fuente y mide sobre el capacitor.'),
      parametricComponents: [], build: buildPowerSupply,
    },
    {
      id: 'playground', difficulty: 'beginner', tags: ['pushbutton', 'LED', 'sandbox'],
      title: tr('Tinkerer’s playground', 'Área de pruebas'),
      objective: tr('Start from a working pushbutton circuit and change it freely.', 'Parte de un circuito con pulsador que funciona y modifícalo a tu gusto.'),
      learningNotes: tr('The pushbutton closes the loop only while held. Swap the resistor or add a second LED in parallel.',
        'El pulsador cierra el lazo solo mientras lo sostienes. Cambia la resistencia o agrega un segundo LED en paralelo.'),
      usage: tr('Hold the pushbutton cap to light the LED.', 'Mantén presionado el pulsador para encender el LED.'),
      parametricComponents: [], build: buildPlayground,
    },
  ];
}
