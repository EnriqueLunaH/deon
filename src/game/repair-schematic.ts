import { tr } from './locale';
import type { RepairKind } from './repair-circuit';

type Phrase = [english: string, spanish: string];
type Tone = 'wire' | 'fault' | 'fix';

const svgNamespace = 'http://www.w3.org/2000/svg';

interface SchematicCopy {
  summary: Phrase;
  fault: Phrase;
  fix: Phrase;
}

// Each sketch matches the fault that createRepairCircuit delivers and the fix in repairSolutions.
const copy: Record<RepairKind, SchematicCopy> = {
  lamp: {
    summary: ['The 5 V bulb is wired to the positive lead, but its return path to the negative lead is open.',
      'El foco de 5 V está conectado al positivo, pero su retorno al negativo está abierto.'],
    fault: ['Open return', 'Retorno abierto'],
    fix: ['Jumper B5 → C8', 'Cable B5 → C8'],
  },
  chime: {
    summary: ['The supply leads reach the buzzer backwards. An active buzzer only sounds with + on its + terminal.',
      'Los cables de la fuente llegan al revés. Un zumbador activo solo suena con + en su terminal +.'],
    fault: ['+ and − swapped', '+ y − invertidos'],
    fix: ['+ → C2 · − → C4', '+ → C2 · − → C4'],
  },
  fan: {
    summary: ['The wiring is correct, but a 25 mA current limit keeps the supply in CC, so the motor can’t start.',
      'El cableado está bien, pero un límite de 25 mA deja la fuente en CC y el motor no arranca.'],
    fault: ['CC · 25 mA limit', 'CC · límite 25 mA'],
    fix: ['5 V · ≈ 800 mA', '5 V · ≈ 800 mA'],
  },
  pumpkin: {
    summary: ['The orange LED’s cathode has no path back to the negative lead. A plain wire would let too much current through, so it needs a series resistor.',
      'El cátodo del LED naranja no tiene camino de vuelta al negativo. Un cable directo dejaría pasar demasiada corriente, así que necesita una resistencia en serie.'],
    fault: ['Missing resistor', 'Falta la resistencia'],
    fix: ['330 Ω from C4 → C9 (≈ 9 mA)', '330 Ω de C4 → C9 (≈ 9 mA)'],
  },
};

function node<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>, text?: string) {
  const element = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text) element.textContent = text;
  return element;
}

function path(d: string, tone: Tone = 'wire') {
  return node('path', { d, class: `schematic-${tone}`, fill: 'none' });
}

function label(x: number, y: number, text: string, tone: Tone = 'wire', anchor = 'middle') {
  return node('text', { x, y, class: `schematic-label schematic-${tone}-text`, 'text-anchor': anchor }, text);
}

function supply(fault: boolean): SVGElement[] {
  return [
    node('circle', { cx: 44, cy: 62, r: 17, class: fault ? 'schematic-fault' : 'schematic-wire', fill: 'none' }),
    label(22, 46, '+'),
    label(22, 88, '−'),
    label(44, 116, tr('5 V supply', 'Fuente 5 V')),
  ];
}

function device(kind: RepairKind): SVGElement[] {
  if (kind === 'lamp') {
    return [
      node('circle', { cx: 236, cy: 62, r: 15, class: 'schematic-wire', fill: 'none' }),
      path('M225 51 L247 73 M247 51 L225 73'),
      label(236, 116, tr('5 V bulb', 'Foco 5 V')),
    ];
  }
  if (kind === 'chime') {
    return [
      node('rect', { x: 222, y: 45, width: 28, height: 34, rx: 3, class: 'schematic-wire', fill: 'none' }),
      node('circle', { cx: 236, cy: 62, r: 6, class: 'schematic-wire', fill: 'none' }),
      label(258, 52, '+', 'wire', 'start'),
      label(258, 79, '−', 'wire', 'start'),
      label(236, 116, tr('Active buzzer', 'Zumbador activo')),
    ];
  }
  if (kind === 'pumpkin') {
    return [
      // LED symbol: anode on top, cathode bar below, with two light arrows.
      path('M224 50 H248 L236 68 Z M224 70 H248'),
      path('M252 52 L262 44 M252 60 L262 52'),
      label(236, 116, tr('Orange LED', 'LED naranja')),
    ];
  }
  return [
    node('circle', { cx: 236, cy: 62, r: 16, class: 'schematic-wire', fill: 'none' }),
    label(236, 67, 'M'),
    label(236, 116, tr('Fan motor', 'Motor')),
  ];
}

/** Draws the fault and the fix for a repair as an accessible inline SVG. */
export function repairSchematic(kind: RepairKind): SVGSVGElement {
  const text = copy[kind];
  const svg = node('svg', { viewBox: '0 6 300 116', role: 'img', class: 'repair-schematic' });
  svg.setAttribute('aria-label', tr(...text.summary));
  svg.append(node('title', {}, tr(...text.summary)));
  svg.append(...supply(kind === 'fan'), ...device(kind));

  if (kind === 'lamp') {
    svg.append(
      path('M44 45 V20 H236 V47'),
      path('M44 79 V96 H112'),
      path('M150 96 H236 V77'),
      path('M112 96 L118 88 M150 96 L144 88', 'fault'),
      path('M112 96 C118 70 144 70 150 96', 'fix'),
    );
  } else if (kind === 'chime') {
    svg.append(
      // Positive reaches the buzzer's negative terminal and negative reaches its positive terminal.
      path('M44 45 V20 H150 L190 96 H236 V79', 'fault'),
      path('M44 79 V96 H150 L190 20 H236 V45', 'fault'),
    );
  } else if (kind === 'pumpkin') {
    svg.append(
      path('M44 45 V20 H236 V50'),
      path('M44 79 V96 H112'),
      path('M150 96 H236 V70'),
      path('M112 96 L118 88 M150 96 L144 88', 'fault'),
      // The fix: a resistor bridging the gap.
      path('M112 96 H117 L120 89 L125 103 L130 89 L135 103 L140 89 L145 96 H150', 'fix'),
    );
  } else {
    svg.append(
      path('M44 45 V20 H236 V46'),
      path('M44 79 V96 H236 V78'),
      label(140, 62, '25 mA', 'fault'),
    );
  }
  return svg;
}

/** The fault and the fix in words, shown under the sketch so they stay readable at any size. */
export function schematicLegend(kind: RepairKind): HTMLElement {
  const legend = document.createElement('figcaption');
  for (const [tone, prefix, phrase] of [
    ['fault', tr('Fault', 'Falla'), copy[kind].fault],
    ['fix', tr('Fix', 'Arreglo'), copy[kind].fix],
  ] as const) {
    const line = document.createElement('span');
    line.className = `schematic-${tone}-text`;
    line.textContent = `${prefix}: ${tr(...phrase)}`;
    legend.append(line);
  }
  return legend;
}
