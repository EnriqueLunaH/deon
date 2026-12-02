import { Breadboard, contactLabel, isAdjustable, partContacts, type Contact, type Led, type Pushbutton } from './breadboard';
import { capacitorRatedVoltage, relayThrow } from './component-models';
import { itemLabel } from './inventory';
import { tr } from './locale';
import { measureVoltage, readSupply, type SupplyReadback, type SupplySettings } from './power-supply';
import { explainError, type ErrorExplanation } from './error-messages';

export interface CircuitDiagnostic {
  readonly code: string;
  readonly severity: 'error' | 'warning' | 'info' | 'pass';
  readonly title: string;
  readonly detail: string;
  readonly contacts: readonly Contact[];
  // Plain-language what, why and fix. checkCircuit fills it for every known code.
  readonly explanation?: ErrorExplanation;
}

type Edge = readonly [Contact, Contact];
type Graph = Map<string, Edge[]>;

function addEdge(graph: Graph, from: Contact, to: Contact): void {
  const edges = graph.get(from.strip) ?? [];
  edges.push([from, to]);
  graph.set(from.strip, edges);
}

function trace(graph: Graph, start: Contact, finish: Contact): Contact[] | undefined {
  const visited = new Map<string, Edge | undefined>([[start.strip, undefined]]);
  for (const strip of visited.keys()) {
    if (strip === finish.strip) {
      const path: Contact[] = [finish];
      let previous = visited.get(strip);
      while (previous) {
        path.push(previous[1], previous[0]);
        previous = visited.get(previous[0].strip);
      }
      return [...new Set([...path, start].reverse())];
    }
    for (const edge of graph.get(strip) ?? []) {
      if (!visited.has(edge[1].strip)) visited.set(edge[1].strip, edge);
    }
  }
}

function wires(board: Breadboard, includePressed: boolean, includeSwitches = true): Graph {
  const graph: Graph = new Map();
  for (const part of board.parts) {
    if (includeSwitches && part.kind === 'switch') {
      const from = part.pins[1];
      const to = part.pins[board.position(part) === 0 ? 0 : 2];
      addEdge(graph, from, to);
      addEdge(graph, to, from);
    }
    if (includeSwitches && part.kind === 'relay') {
      const from = part.pins[2];
      const to = part.pins[relayThrow(board.state(part))];
      addEdge(graph, from, to);
      addEdge(graph, to, from);
    }
    if (part.kind === 'jumper' || (includePressed && part.kind === 'pushbutton' && board.isPressed(part))) {
      addEdge(graph, part.from, part.to);
      addEdge(graph, part.to, part.from);
    }
  }
  return graph;
}

function wiredNets(graph: Graph) {
  const nets = new Map<string, string>();
  const contacts = new Map<string, Set<Contact>>();
  return {
    contacts,
    of(contact: Contact): string {
      const known = nets.get(contact.strip);
      if (known !== undefined) return known;
      const net = contact.strip;
      const seen = new Set([net]);
      const ends = new Set<Contact>();
      for (const strip of seen) {
        nets.set(strip, net);
        for (const [from, to] of graph.get(strip) ?? []) {
          ends.add(from);
          ends.add(to);
          seen.add(to.strip);
        }
      }
      contacts.set(net, ends);
      return net;
    },
  };
}

export function checkCircuit(board: Breadboard, settings: SupplySettings, power: SupplyReadback): CircuitDiagnostic[] {
  const issues: CircuitDiagnostic[] = [];
  const { positive, negative } = board.leads;
  if (board.parts.length === 0 && !positive && !negative) return issues;
  if (!power.converged) {
    issues.push({ code: 'SIM001', severity: 'error', contacts: [],
      title: tr('No stable electrical solution', 'No hay una solución eléctrica estable'),
      detail: tr('Check the wiring and component operating ranges before using these readings.',
        'Revisa el cableado y los rangos de operación antes de usar estas lecturas.') });
  }
  const fixedWires = wires(board, false, false);
  const fixedShort = positive && negative ? trace(fixedWires, positive, negative) : undefined;
  const activeShort = !fixedShort && positive && negative
    ? trace(wires(board, true), positive, negative) : undefined;
  const short = fixedShort ?? activeShort;
  if (short) {
    issues.push({
      code: 'PWR001', severity: 'error', title: tr('Supply leads are shorted', 'Los cables de la fuente están en corto'),
      detail: fixedShort ? tr('The positive and negative leads share a wired path. Separate the highlighted connections.', 'Los cables positivo y negativo comparten una ruta conductora. Separa las conexiones resaltadas.')
        : tr('A closed switch or relay joins the positive and negative leads. Check the highlighted path.', 'Un interruptor o relevador cerrado une los cables positivo y negativo. Revisa la ruta resaltada.'),
      contacts: short,
    });
  }
  if ((!positive || !negative) && (positive || negative || !board.parts.some(part => part.kind === 'battery'))) {
    issues.push({
      code: 'PWR002', severity: 'warning', title: tr('Supply connection incomplete', 'Conexión incompleta de la fuente'),
      detail: !positive && !negative ? tr('Connect both output leads to the circuit.', 'Conecta ambos cables de la fuente al circuito.')
        : tr(`Connect the ${positive ? 'negative' : 'positive'} output lead to complete the supply connection.`, `Conecta el cable ${positive ? 'negativo' : 'positivo'} para completar la conexión de la fuente.`),
      contacts: positive ? [positive] : negative ? [negative] : [],
    });
  }

  const parts = board.parts.filter(part => part.kind !== 'jumper');
  const nets = wiredNets(fixedWires);
  const terminalCounts = new Map<string, number>();
  function count(contact: Contact): void {
    const net = nets.of(contact);
    terminalCounts.set(net, (terminalCounts.get(net) ?? 0) + 1);
  }
  if (positive) count(positive);
  if (negative) count(negative);
  for (const part of parts) {
    for (const contact of partContacts(part)) count(contact);
  }

  for (const part of parts) {
    const ends = partContacts(part);
    const name = itemLabel(part);
    const shared = ends.flatMap((first, index) => ends.slice(index + 1)
      .filter((second, offset) => {
        const other = index + offset + 1;
        if (part.kind === 'timer' && !(index === 0 && other === 7)) return false;
        if (part.kind === 'op-amp' && !(index === 3 && other === 7)) return false;
        if (part.kind === 'rgb-led' && index !== 1 && other !== 1) return false;
        if (part.kind === 'potentiometer' && (index === 1 || other === 1)) return false;
        if (part.kind === 'relay' && (index !== 0 || other !== 1)) return false;
        return nets.of(first) === nets.of(second);
      }).map(second => [first, second] as const));
    if (shared.length) {
      const [first, second] = shared[0];
      issues.push({
        code: 'NET001', severity: part.kind === 'battery' ? 'error' : 'warning',
        title: tr(`${name} has ${ends.length > 2 ? 'pins' : 'both terminals'} on the same node`, `${name} tiene ${ends.length > 2 ? 'pines' : 'ambos terminales'} en el mismo nodo`),
        detail: tr('Use separate strips or remove the jumper path joining the terminals.', 'Usa tiras separadas o retira los cables puente que unen los terminales.'),
        contacts: trace(fixedWires, first, second) ?? ends,
      });
      continue;
    }
    const loose = ends.filter((contact, index) => {
      if (part.kind === 'timer' && index === 4) return false;
      if (part.kind === 'switch' && index === (board.position(part) === 0 ? 2 : 0)) return false;
      if (part.kind === 'relay' && index >= 3) return false;
      if (part.kind === 'rgb-led' && index !== 1) return false;
      if (part.kind === 'op-amp' && index !== 3 && index !== 7) return false;
      return terminalCounts.get(nets.of(contact)) === 1;
    });
    if (loose.length) {
      const path = [...new Set(loose.flatMap(contact => [contact, ...(nets.contacts.get(nets.of(contact)) ?? [])]))];
      issues.push({
        code: 'NET002', severity: 'warning', title: tr(`${name} has ${loose.length === 1 ? 'an isolated terminal' : 'isolated terminals'}`, `${name} tiene ${loose.length === 1 ? 'un terminal aislado' : 'terminales aislados'}`),
        detail: tr(`${loose.map(contactLabel).join(' and ')} leads to no other component or supply lead. Check the jumper endpoints.`, `Contactos sin conexión a otra pieza o a la fuente: ${loose.map(contactLabel).join(' · ')}. Revisa los extremos de los cables puente.`),
        contacts: path,
      });
    }
    if (part.kind === 'led' || part.kind === 'diode') {
      const drop = measureVoltage(board, power, part.anode, part.cathode);
      if (drop !== undefined && drop < -0.001) {
        issues.push({
          code: part.kind === 'led' ? 'LED001' : 'DIO001',
          severity: part.kind === 'led' ? 'warning' : 'info', title: tr(`${name} is reverse-biased`, `${name} tiene polarización inversa`),
          detail: tr('Its cathode is at a higher voltage than its anode. Current is limited to reverse leakage within the rating.',
            'El cátodo tiene mayor voltaje que el ánodo. Dentro del voltaje admitido solo circula corriente de fuga.'),
          contacts: ends,
        });
      }
    }
    if (part.kind === 'led') {
      const forwardCurrent = power.branchCurrents.get(part) ?? 0;
      const drop = measureVoltage(board, power, part.anode, part.cathode);
      if (power.converged && (forwardCurrent > 20 || (drop !== undefined && drop < -5))) {
        issues.push({ code: 'LED002', severity: 'warning', contacts: ends,
          title: tr('LED exceeds its reference operating range', 'El LED supera su rango de referencia'),
          detail: tr('Check the actual LED rating and use a series resistor. The reference range uses 20 mA forward and 5 V reverse.',
            'Consulta la hoja de datos del LED y usa una resistencia en serie. El rango de referencia usa 20 mA en directa y 5 V en inversa.') });
      }
    }
    const across = (first: number, second: number) => measureVoltage(board, power, ends[first], ends[second]);
    if (part.kind === 'op-amp') {
      const supply = across(7, 3);
      const candidates = [1, 2, 4, 5].filter(pin => (terminalCounts.get(nets.of(ends[pin])) ?? 0) > 1);
      const outside = supply !== undefined && supply >= 3 ? candidates.filter(pin => {
        const input = across(pin, 3);
        return input !== undefined && (input < -0.01 || input > supply - 1.49);
      }) : [];
      if (outside.length) {
        issues.push({ code: 'OP001', severity: 'warning', contacts: [...outside.map(pin => ends[pin]), ends[3], ends[7]],
          title: tr('LM358 input outside its common-mode range', 'Entrada del LM358 fuera del rango de modo común'),
          detail: tr('Use inputs between V− and approximately V+ minus 1.5 V. Outside this range the hardware response can differ.',
            'Usa entradas entre V− y aproximadamente V+ menos 1,5 V. Fuera de este rango el circuito físico se puede comportar distinto.') });
      }
    }
    if (part.kind === 'regulator') {
      const input = across(0, 1);
      const reverse = across(2, 0);
      if (reverse !== undefined && reverse > 0.3) {
        issues.push({ code: 'REG002', severity: 'warning', contacts: [ends[0], ends[2]],
          title: tr('LM7805 output is above its input', 'La salida del LM7805 supera su entrada'),
          detail: tr('Check the reverse-discharge path. A charged output capacitor or another source can drive current into a real regulator.',
            'Revisa la ruta de descarga inversa. Un capacitor cargado en la salida u otra fuente pueden inyectar corriente en el regulador físico.') });
      } else if (input !== undefined && input > 0.01 && input < 7.5) {
        issues.push({ code: 'REG001', severity: 'info', contacts: ends,
          title: tr('LM7805 has limited input headroom', 'La entrada del LM7805 tiene poco margen'),
          detail: tr('The specified 5 V regulation range starts at 7.5 V input. Verify the output under load.',
            'El rango especificado para regular a 5 V empieza con 7,5 V en la entrada. Comprueba la salida con carga.') });
      }
    }
    if (part.kind === 'soil-sensor') {
      const supply = across(0, 1);
      const maximum = part.technology === 'capacitive' ? 5.5 : 5;
      if (supply !== undefined && Math.abs(supply) > 0.01 && (supply < 3.3 || supply > maximum)) {
        issues.push({ code: 'SNS001', severity: 'warning', contacts: [ends[0], ends[1]],
          title: tr('Soil sensor outside its supply range', 'Alimentación del sensor de suelo fuera de rango'),
          detail: tr(`Use 3.3–${maximum} V between VCC and GND for this module.`,
            `Usa de 3,3 a ${String(maximum).replace('.', ',')} V entre VCC y GND en este módulo.`) });
      }
    }
    if (part.kind === 'capacitor') {
      const drop = measureVoltage(board, power, part.from, part.to);
      if (part.kit !== 'ceramic' && drop !== undefined && drop < -0.05) {
        issues.push({
          code: 'CAP001', severity: 'warning', title: tr(`${name} has reversed polarity`, `${name} tiene polaridad invertida`),
          detail: tr('Connect the positive terminal to the higher potential. Reverse voltage can damage an electrolytic capacitor.', 'Conecta el terminal positivo al potencial más alto. El voltaje inverso puede dañar un capacitor electrolítico.'),
          contacts: ends,
        });
      }
      if (drop !== undefined && Math.abs(drop) > capacitorRatedVoltage(part)) {
        issues.push({
          code: 'CAP002', severity: 'warning', title: tr(`${name} exceeds its voltage rating`, `${name} supera su voltaje nominal`),
          detail: tr(`The measured voltage is ${drop.toFixed(2)} V. Use a capacitor rated above the applied voltage.`, `Se midieron ${drop.toFixed(2)} V. Usa un capacitor cuyo voltaje nominal supere el aplicado.`),
          contacts: ends,
        });
      }
    }
  }
  if (!settings.enabled && positive && negative) {
    issues.push({
      code: 'PWR003', severity: 'info', title: tr('Supply output is off', 'La salida de la fuente está apagada'),
      detail: tr('Enable the output when you are ready to measure the live circuit.', 'Enciende la salida cuando vayas a medir el circuito alimentado.'), contacts: [positive, negative],
    });
  } else if (power.mode === 'CC' && !power.shorted) {
    issues.push({
      code: 'PWR004', severity: 'info', title: tr('Supply is limiting current', 'La fuente está limitando la corriente'),
      detail: tr(`The output is adjusting its voltage to stay within ${settings.currentLimit} mA.`, `La fuente ajusta su voltaje para mantenerse dentro del límite de ${settings.currentLimit} mA.`),
      contacts: [positive, negative].filter(contact => contact !== undefined),
    });
  } else if (power.mode === 'EXT') {
    issues.push({
      code: 'PWR005', severity: 'warning', title: tr('External voltage on the supply leads', 'Voltaje externo en los cables de la fuente'),
      detail: tr('The simulated source disconnects its driver. This circuit needs isolation or a supply rated to absorb reverse current.',
        'La fuente simulada desconecta su salida. Este circuito necesita aislamiento o una fuente diseñada para absorber corriente inversa.'),
      contacts: [positive, negative].filter(contact => contact !== undefined),
    });
  } else if (settings.enabled && settings.voltage > 0 && positive && negative && power.converged && !short &&
      parts.length > 0 && Math.abs(power.current) < 0.001) {
    issues.push({
      code: 'OPEN001', severity: 'info', title: tr('No current is flowing', 'No circula corriente'),
      detail: tr('The supply is on, but no closed path joins the positive and negative leads.',
        'La fuente está encendida, pero ningún camino cerrado une los cables positivo y negativo.'),
      contacts: [positive, negative],
    });
  }
  return issues.map(explain);
}

function explain(issue: CircuitDiagnostic): CircuitDiagnostic {
  return issue.explanation ? issue : { ...issue, explanation: explainError(issue.code) };
}

export const overloadCodes: ReadonlySet<string> = new Set(['LED002', 'CAP002', 'PWR001']);

export function testPushbutton(board: Breadboard, settings: SupplySettings, button: Pushbutton, led: Led,
  batteryOhms?: number): CircuitDiagnostic {
  const { positive, negative } = board.leads;
  const contacts = [...partContacts(button), ...partContacts(led)];
  if (!positive || !negative || settings.voltage <= 0) {
    return {
      code: 'SW001', severity: 'info', title: tr('Set up the supply to run this test', 'Configura la fuente para iniciar la prueba'),
      detail: tr('Connect both supply leads and set a voltage above 0 V.', 'Conecta ambos cables de la fuente y ajusta el voltaje por encima de 0 V.'), contacts,
    };
  }
  // The test owns a separate switch state and uses the configured setpoints.
  const copy = new Breadboard(board.layout);
  Object.assign(copy.environment, board.environment);
  for (const part of board.parts) {
    copy.insertPart(part);
    copy.setState(part, board.state(part));
    if (isAdjustable(part)) copy.setPosition(part, board.position(part));
  }
  copy.connectLead('positive', positive);
  copy.connectLead('negative', negative);
  const testSettings = { ...settings, enabled: true };
  const released = readSupply(copy, testSettings, undefined, undefined, batteryOhms);
  copy.setPressed(button, true);
  const pressed = readSupply(copy, testSettings, undefined, undefined, batteryOhms);
  if (released.shorted || pressed.shorted) {
    if (released.shorted) copy.setPressed(button, false);
    return {
      code: 'SW002', severity: 'error', title: released.shorted ? tr('Supply is shorted with the button released', 'La fuente está en corto con el pulsador suelto') : tr('Pressing the button shorts the supply', 'Al presionar el pulsador se pone en corto la fuente'),
      detail: tr('Separate the highlighted path between the supply leads before testing the LED.', 'Interrumpe la ruta resaltada entre los cables de la fuente antes de probar el LED.'),
      contacts: trace(wires(copy, true), positive, negative) ?? contacts,
    };
  }
  const off = released.branchCurrents.get(led) ?? 0;
  const on = pressed.branchCurrents.get(led) ?? 0;
  const readings = tr(`Released ${off.toFixed(3)} mA · Pressed ${on.toFixed(3)} mA.`, `Suelto ${off.toFixed(3)} mA · Presionado ${on.toFixed(3)} mA.`);
  if (off > 0) {
    const path = wires(copy, false);
    for (const [part, current] of released.branchCurrents) {
      const [first, second] = partContacts(part);
      if (current > 0) addEdge(path, first, second);
      if (current < 0) addEdge(path, second, first);
    }
    for (const [part, [emitter, , collector]] of released.pinCurrents) {
      if (part.kind === 'transistor' && collector > 0 && emitter < 0) addEdge(path, part.collector, part.emitter);
    }
    const supplyPath = trace(path, positive, led.anode);
    return {
      code: 'SW003', severity: 'warning', title: tr('LED is already on with the button released', 'El LED ya está encendido con el pulsador suelto'),
      detail: `${readings} ${supplyPath
        ? tr('A powered path bypasses this button. Check where the button connects to the LED path.', 'Hay una ruta alimentada que evita el pulsador. Revisa dónde se conecta el pulsador a la ruta del LED.')
        : tr('Check for stored charge or another path feeding the LED while the button is released.', 'Busca una carga almacenada u otra ruta que alimente el LED con el pulsador suelto.')}`,
      contacts: [...new Set([...partContacts(led), ...(supplyPath ?? []),
        ...(trace(path, led.cathode, negative) ?? []), ...partContacts(button)])],
    };
  }
  if (on <= 0) {
    return {
      code: 'SW004', severity: 'warning', title: tr('LED stays off when the button is pressed', 'El LED sigue apagado al presionar el pulsador'),
      detail: tr(`${readings} Check the circuit path, LED polarity, and voltage setpoint.`, `${readings} Revisa las conexiones, la polaridad del LED y el voltaje ajustado.`), contacts,
    };
  }
  return {
    code: 'SW005', severity: 'pass', title: tr('LED follows the pushbutton', 'El LED responde al pulsador'),
    detail: tr(`${readings} The LED is off when released and on when pressed.`, `${readings} El LED se apaga al soltar el pulsador y se enciende al presionarlo.`), contacts,
  };
}
