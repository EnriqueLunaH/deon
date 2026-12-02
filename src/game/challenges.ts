import type { Breadboard, BoardPart, Led } from './breadboard';
import { checkCircuit, testPushbutton } from './circuit-diagnostics';
import { tr } from './locale';
import { readSupply, type SupplyReadback, type SupplySettings } from './power-supply';

export type ChallengeLevel = 'beginner' | 'intermediate' | 'advanced';

export interface Challenge {
  id: string;
  level: ChallengeLevel;
  points: number;
  title: string;
  description: string;
  steps: string[];
  hints: [string, string, string];
  successCriteria(board: Breadboard, settings: SupplySettings): boolean;
}

const lit = (power: SupplyReadback, led: BoardPart) => (power.branchCurrents.get(led as Led) ?? 0) > 1;
const ofKind = <K extends BoardPart['kind']>(board: Breadboard, kind: K) =>
  board.parts.filter((part): part is Extract<BoardPart, { kind: K }> => part.kind === kind);
const solve = (board: Breadboard, settings: SupplySettings) => readSupply(board, settings);
const noErrors = (board: Breadboard, settings: SupplySettings, power: SupplyReadback) =>
  power.converged && !checkCircuit(board, settings, power).some(issue => issue.severity === 'error');

function litLeds(board: Breadboard, settings: SupplySettings): Led[] {
  const power = solve(board, settings);
  return noErrors(board, settings, power) ? ofKind(board, 'led').filter(led => lit(power, led)) : [];
}

// Runs `check` with a temporary switch position and restores the original.
function withPosition<T>(board: Breadboard, part: Extract<BoardPart, { kind: 'switch' }>, position: number, check: () => T): T {
  const original = board.position(part);
  board.setPosition(part, position);
  try {
    return check();
  } finally {
    board.setPosition(part, original);
  }
}

const text = (english: string, spanish: string) => tr(english, spanish);

export function challenges(): Challenge[] {
  return [
    {
      id: 'first-light', level: 'beginner', points: 10,
      title: text('First light', 'Primera luz'),
      description: text('Light any LED.', 'Enciende cualquier LED.'),
      steps: [text('Place an LED and a resistor in series.', 'Coloca un LED y una resistencia en serie.'), text('Connect both supply leads and turn the output on.', 'Conecta los dos cables de la fuente y enciende la salida.')],
      hints: [text('The LED needs a closed loop.', 'El LED necesita un lazo cerrado.'),
        text('The long leg (anode) goes toward the positive lead.', 'La pata larga (ánodo) va hacia el positivo.'),
        text('+ → 330 Ω → LED anode, LED cathode → −.', '+ → 330 Ω → ánodo del LED, cátodo del LED → −.')],
      successCriteria: (board, settings) => litLeds(board, settings).length >= 1,
    },
    {
      id: 'safe-current', level: 'beginner', points: 20,
      title: text('Safe current', 'Corriente segura'),
      description: text('Light an LED with 5–15 mA flowing through it.', 'Enciende un LED con 5–15 mA.'),
      steps: [text('Pick a resistor so I = (V − 2 V) / R lands in range.', 'Elige una resistencia para que I = (V − 2 V) / R quede en rango.')],
      hints: [text('Use Ohm’s law: I = V / R.', 'Usa la ley de Ohm: I = V / R.'), text('At 5 V, a 220 Ω or 330 Ω resistor works.', 'A 5 V sirve una resistencia de 220 Ω o 330 Ω.'),
        text('Check the current with DC readings on an LED terminal.', 'Revisa la corriente con Lecturas de CC en un terminal del LED.')],
      successCriteria(board, settings) {
        const power = solve(board, settings);
        return noErrors(board, settings, power) && ofKind(board, 'led').some(led => {
          const current = power.branchCurrents.get(led) ?? 0;
          return current >= 5 && current <= 15;
        });
      },
    },
    {
      id: 'switch-control', level: 'beginner', points: 30,
      title: text('Switch it', 'Contrólalo con un interruptor'),
      description: text('Turn an LED on and off with the slide switch.', 'Enciende y apaga un LED con el interruptor deslizante.'),
      steps: [text('Put the switch common in the LED loop.', 'Pon el común del interruptor en el lazo del LED.'), text('One throw closes the loop; the other leaves it open.', 'Un contacto cierra el lazo y el otro lo deja abierto.')],
      hints: [text('The middle pin is common.', 'El pin central es el común.'), text('Leave one throw unconnected.', 'Deja un contacto sin conectar.'),
        text('Load the demo circuit to see a working layout.', 'Carga la demostración para ver un ejemplo.')],
      successCriteria(board, settings) {
        return ofKind(board, 'switch').some(toggle => {
          const on = withPosition(board, toggle, 0, () => litLeds(board, settings).length);
          const off = withPosition(board, toggle, 1, () => litLeds(board, settings).length);
          return on !== off;
        });
      },
    },
    {
      id: 'pushbutton-led', level: 'beginner', points: 30,
      title: text('Doorbell', 'Timbre'),
      description: text('Make an LED light only while a pushbutton is held.', 'Haz que un LED encienda solo mientras sostienes un pulsador.'),
      steps: [text('Place the pushbutton in series with the LED and resistor.', 'Coloca el pulsador en serie con el LED y la resistencia.')],
      hints: [text('A pushbutton spans 2–6 holes.', 'Un pulsador abarca de 2 a 6 agujeros.'), text('Put it between the positive lead and the resistor.', 'Ponlo entre el cable positivo y la resistencia.'),
        text('Problems → Test an LED with a pushbutton checks it for you.', 'Diagnóstico → Probar un LED con un pulsador lo revisa por ti.')],
      successCriteria: (board, settings) => ofKind(board, 'pushbutton').some(button =>
        ofKind(board, 'led').some(led => testPushbutton(board, settings, button, led).severity === 'pass')),
    },
    {
      id: 'series-leds', level: 'intermediate', points: 40,
      title: text('Series string', 'Cadena en serie'),
      description: text('Light two LEDs in series: the same current through both.', 'Enciende dos LED en serie: la misma corriente por ambos.'),
      steps: [text('Connect the cathode of the first LED to the anode of the second.', 'Une el cátodo del primer LED al ánodo del segundo.')],
      hints: [text('Two red LEDs need about 4 V together.', 'Dos LED rojos necesitan unos 4 V juntos.'), text('Raise the supply to 9 V if they stay dim.', 'Sube la fuente a 9 V si quedan tenues.'),
        text('Use one resistor for the whole string.', 'Usa una sola resistencia para toda la cadena.')],
      successCriteria(board, settings) {
        const power = solve(board, settings);
        const on = litLeds(board, settings);
        return on.some((first, index) => on.slice(index + 1).some(second => {
          const same = Math.abs((power.branchCurrents.get(first) ?? 0) - (power.branchCurrents.get(second) ?? 0)) < 0.05;
          const chained = board.connectedStrips(first.cathode).has(second.anode.strip) || board.connectedStrips(second.cathode).has(first.anode.strip);
          return same && chained;
        }));
      },
    },
    {
      id: 'parallel-leds', level: 'intermediate', points: 40,
      title: text('Parallel lights', 'Luces en paralelo'),
      description: text('Light two LEDs in parallel, each with its own resistor.', 'Enciende dos LED en paralelo, cada uno con su resistencia.'),
      steps: [text('Give each LED its own resistor from the positive side.', 'Dale a cada LED su resistencia desde el positivo.')],
      hints: [text('Parallel branches share the same two nodes.', 'Las ramas en paralelo comparten los mismos dos nodos.'), text('Use the power rails to share + and −.', 'Usa los rieles para compartir + y −.'),
        text('Each branch: rail + → resistor → LED → rail −.', 'Cada rama: riel + → resistencia → LED → riel −.')],
      successCriteria: (board, settings) => litLeds(board, settings).length >= 2 && ofKind(board, 'resistor').length >= 2,
    },
    {
      id: 'voltage-divider', level: 'intermediate', points: 50,
      title: text('Half voltage', 'Mitad del voltaje'),
      description: text('Build a divider with a node within 0.2 V of half the supply.', 'Arma un divisor con un nodo a menos de 0,2 V de la mitad del voltaje.'),
      steps: [text('Place two equal resistors in series between the leads.', 'Coloca dos resistencias iguales en serie entre los cables.'), text('Measure the middle node.', 'Mide el nodo central.')],
      hints: [text('Vout = Vin × R2 / (R1 + R2).', 'Vsal = Vent × R2 / (R1 + R2).'), text('Equal resistors give half the supply.', 'Resistencias iguales dan la mitad.'),
        text('Turn on Show voltages to read every node.', 'Activa Mostrar voltajes para leer cada nodo.')],
      successCriteria(board, settings) {
        const power = solve(board, settings);
        if (!noErrors(board, settings, power) || ofKind(board, 'resistor').length < 2 || settings.voltage <= 0) return false;
        const { positive, negative } = board.leads;
        return [...power.nodeVoltages].some(([strip, volts]) => strip !== positive?.strip && strip !== negative?.strip &&
          power.nodeReferences.get(strip) === 'supply' && Math.abs(volts - power.voltage / 2) <= 0.2);
      },
    },
    {
      id: 'transistor-switch', level: 'intermediate', points: 60,
      title: text('Transistor switch', 'Interruptor con transistor'),
      description: text('Light an LED in a transistor collector with at least 10× gain.', 'Enciende un LED en el colector de un transistor con ganancia de al menos 10×.'),
      steps: [text('LED and resistor from + to the collector; emitter to −.', 'LED y resistencia del + al colector; emisor al −.'), text('Feed the base through 10 kΩ.', 'Alimenta la base a través de 10 kΩ.')],
      hints: [text('Pins are E, B, C on the 2N3904.', 'Los pines del 2N3904 son E, B, C.'), text('Base current must be much smaller than the LED current.', 'La corriente de base debe ser mucho menor que la del LED.'),
        text('Example circuits → Transistor bias amplifier shows one way.', 'Ejemplos → Amplificador con polarización muestra una forma.')],
      successCriteria(board, settings) {
        const power = solve(board, settings);
        const leds = litLeds(board, settings);
        return leds.length > 0 && ofKind(board, 'transistor').some(transistor => {
          const [, base, collector] = power.pinCurrents.get(transistor) ?? [];
          return base > 0 && collector > 1 && collector >= 10 * base;
        });
      },
    },
    {
      id: 'light-meter', level: 'advanced', points: 60,
      title: text('Light meter', 'Medidor de luz'),
      description: text('Make an LED’s current depend on the light level.', 'Haz que la corriente de un LED dependa de la luz.'),
      steps: [text('Put a light sensor (LDR) in the LED loop.', 'Pon un sensor de luz (fotorresistencia) en el lazo del LED.')],
      hints: [text('An LDR’s resistance falls in bright light.', 'La resistencia de una fotorresistencia baja con mucha luz.'), text('Keep a resistor in series to protect the LED.', 'Mantén una resistencia en serie para proteger el LED.'),
        text('Move Adjustments → Light level to test it.', 'Mueve Ajustes → Iluminación para probarlo.')],
      successCriteria(board, settings) {
        if (!ofKind(board, 'sensor').some(sensor => sensor.sensor === 'light')) return false;
        const original = board.environment.lux;
        const current = (lux: number) => {
          board.environment.lux = lux;
          const power = solve(board, settings);
          return ofKind(board, 'led').map(led => power.branchCurrents.get(led) ?? 0);
        };
        try {
          const dark = current(10);
          const bright = current(1000);
          return bright.some((value, index) => value > 1 && value > dark[index] * 1.2);
        } finally {
          board.environment.lux = original;
        }
      },
    },
    {
      id: 'rc-delay', level: 'advanced', points: 70,
      title: text('Fade out', 'Desvanecer'),
      description: text('Keep an LED glowing after power off with a capacitor of 100 µF or more across it.', 'Mantén un LED encendido tras apagar la fuente con un capacitor de 100 µF o más en paralelo.'),
      steps: [text('Place the capacitor across the LED and its resistor.', 'Coloca el capacitor en paralelo con el LED y su resistencia.')],
      hints: [text('Time constant τ = R × C.', 'Constante de tiempo τ = R × C.'), text('Mind the capacitor stripe: it goes to −.', 'Cuida la franja del capacitor: va al −.'),
        text('Example circuits → Diode and filter capacitor is a template.', 'Ejemplos → Diodo y capacitor de filtro sirve de plantilla.')],
      // A large capacitor starts discharged and pulls the LED node low at first,
      // so this checks the wiring rather than the instant LED current.
      successCriteria(board, settings) {
        const negative = board.leads.negative;
        const power = solve(board, settings);
        return Boolean(negative) && noErrors(board, settings, power) && ofKind(board, 'led').length > 0 &&
          ofKind(board, 'capacitor').some(cap => cap.microfarads >= 100 && cap.kit !== 'ceramic' &&
            board.connectedStrips(cap.to).has(negative!.strip) && !board.connectedStrips(cap.from).has(negative!.strip));
      },
    },
    {
      id: 'blinker', level: 'advanced', points: 100,
      title: text('Blinker', 'Intermitente'),
      description: text('Build an NE555 astable that drives an LED.', 'Arma un NE555 astable que maneje un LED.'),
      steps: [text('Wire TRIG to THRES, RESET to VCC, and a timing capacitor of 10 µF or more.', 'Une TRIG con THRES, RESET con VCC y usa un capacitor de 10 µF o más.')],
      hints: [text('f ≈ 1.44 / ((R1 + 2·R2) · C).', 'f ≈ 1,44 / ((R1 + 2·R2) · C).'), text('Drive the LED from VCC into OUT so it lights when OUT is low.', 'Conecta el LED de VCC a OUT para que encienda cuando OUT esté bajo.'),
        text('Example circuits → LED blinker is a full solution.', 'Ejemplos → LED intermitente es una solución completa.')],
      successCriteria(board, settings) {
        const power = solve(board, settings);
        return noErrors(board, settings, power) && ofKind(board, 'timer').length > 0 && ofKind(board, 'led').length > 0 &&
          ofKind(board, 'capacitor').some(cap => cap.microfarads >= 10);
      },
    },
  ];
}
