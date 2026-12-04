import { Breadboard, breadboardIds, breadboardLayouts, partContacts, type BoardPart, type Led } from './game/breadboard';
import { drawBreadboardCurrent, drawBreadboardFace, drawBreadboardParts } from './game/breadboard-face';
import { checkCircuit, overloadCodes, type CircuitDiagnostic } from './game/circuit-diagnostics';
import { readConductorCurrents } from './game/current-flow';
import { connectLeads, placeOn, terminal } from './game/demo-circuit';
import { inventoryItems, type PlaceableItem } from './game/inventory';
import { ledBrightness } from './game/led-glow';
import { tr } from './game/locale';
import { readSupply, type SupplySettings } from './game/power-supply';
import { pumpkinCurrent, repairDetails, repairKinds } from './game/repair-circuit';

// The start screen replays the jack-o'-lantern repair on a real 400-point
// board. Every reading comes from the game's own solver, every warning from
// the workbench's circuit check, and every part is drawn by the workbench code.
const layout = breadboardLayouts['400'];
const settings: SupplySettings = { enabled: true, voltage: 5, currentLimit: 60 };
const off: SupplySettings = { ...settings, enabled: false };
const lead = { positive: 'B12', negative: 'B19' };
const gap = ['C14', 'C19'];

interface Attempt {
  item?: PlaceableItem;
  name: [string, string];
  hold: number;
  flow?: boolean;
}

const attempts: readonly Attempt[] = [
  { name: ['', ''], hold: 3600 },
  { item: { kind: 'jumper', color: 'yellow' }, name: ['a plain wire', 'un cable solo'], hold: 4800 },
  { item: { kind: 'resistor', ohms: 10000 }, name: ['10 kΩ', '10 kΩ'], hold: 4200 },
  { item: { kind: 'resistor', ohms: 330 }, name: ['330 Ω', '330 Ω'], hold: 7800, flow: true },
];

const ringMs = 950;
const dropMs = 420;
const severityRank = { error: 0, warning: 1, info: 2, pass: 3 } as const;
const severityLabel = { error: ['ERROR', 'ERROR'], warning: ['WARNING', 'AVISO'], info: ['INFO', 'INFO'], pass: ['OK', 'OK'] } as const;

export interface ShowcaseElements {
  stage: HTMLElement;
  board: HTMLCanvasElement;
  flow: HTMLCanvasElement;
  glow: HTMLElement;
  readout: { volts: HTMLElement; milliamps: HTMLElement; mode: HTMLElement };
  caption: { root: HTMLElement; step: HTMLElement; title: HTMLElement; detail: HTMLElement };
  check: { root: HTMLElement; summary: HTMLElement; code: HTMLElement; title: HTMLElement; more: HTMLElement };
  steps: readonly HTMLElement[];
  facts: Partial<Record<'repairs' | 'parts' | 'boards', HTMLElement>>;
}

type Verdict = 'open' | 'high' | 'low' | 'good';

function verdictOf(current: number): Verdict {
  if (current < 0.05) return 'open';
  if (current > pumpkinCurrent.max) return 'high';
  if (current < pumpkinCurrent.min) return 'low';
  return 'good';
}

function formatMilliamps(value: number): string {
  return value < 1 ? value.toFixed(2) : value.toFixed(1);
}

export function mountStartShowcase(elements: ShowcaseElements) {
  const { board: boardCanvas, flow: flowCanvas, readout, caption, check } = elements;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ratio = Math.min(2.5, Math.max(1.5, devicePixelRatio * 1.25));
  const { width, height } = layout.face;
  for (const canvas of [boardCanvas, flowCanvas]) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = boardCanvas.getContext('2d')!;
  const flowCtx = flowCanvas.getContext('2d')!;

  // The bare board is painted once and reused every frame.
  const face = document.createElement('canvas');
  face.width = boardCanvas.width;
  face.height = boardCanvas.height;
  const faceCtx = face.getContext('2d')!;
  faceCtx.scale(ratio, ratio);
  drawBreadboardFace(faceCtx, layout);

  const board = new Breadboard(layout);
  connectLeads(board, lead.positive, lead.negative);
  const led = placeOn(board, repairDetails.pumpkin.item, 'A12', 'A14') as Led;
  const targets = gap.map(label => terminal(layout, label));
  elements.glow.style.left = `${(led.anode.x + led.cathode.x) / 2 / width * 100}%`;
  elements.glow.style.top = `${(led.anode.y + led.cathode.y) / 2 / height * 100}%`;

  let index = 0;
  let beatStart = 0;
  let fix: BoardPart | undefined;
  let incoming: { part: BoardPart; board: Breadboard } | undefined;
  let power = readSupply(board, settings);
  const idle = readSupply(new Breadboard(layout), off);
  let overloaded: ReadonlySet<BoardPart> = new Set();
  let shown = { volts: power.voltage, milliamps: power.current };
  let tween = { from: shown, to: shown, start: 0 };
  let solved = false;
  let frame = 0;
  let last = 0;
  let running = false;

  function ledCurrent(): number {
    return power.branchCurrents.get(led) ?? 0;
  }

  function solve(now: number): void {
    power = readSupply(board, settings);
    tween = { from: shown, to: { volts: power.voltage, milliamps: power.current }, start: now };
    solved = true;
    render();
  }

  function startBeat(next: number, now: number): void {
    index = next % attempts.length;
    beatStart = now;
    solved = false;
    if (fix) board.removePart(fix);
    fix = undefined;
    incoming = undefined;
    const { item } = attempts[index];
    if (item) {
      const ghost = new Breadboard(layout);
      incoming = { part: placeOn(ghost, item, ...gap), board: ghost };
    } else {
      solve(now);
    }
    elements.steps.forEach((step, position) => step.toggleAttribute('data-active', position === index));
    render();
  }

  // The same checks as the workbench's Circuit check card, run on the live board.
  function renderCheck(): void {
    if (!solved) {
      check.root.dataset.severity = 'busy';
      check.summary.textContent = tr('Checking…', 'Revisando…');
      check.code.textContent = '';
      check.title.textContent = '';
      check.more.textContent = '';
      overloaded = new Set();
      return;
    }
    const issues: CircuitDiagnostic[] = checkCircuit(board, settings, power)
      .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
    const next = new Set<BoardPart>();
    for (const issue of issues) {
      if (!overloadCodes.has(issue.code)) continue;
      const contacts = new Set(issue.contacts);
      for (const part of board.parts) if (partContacts(part).some(contact => contacts.has(contact))) next.add(part);
    }
    overloaded = next;
    const [top] = issues;
    const errors = issues.filter(issue => issue.severity === 'error').length;
    const warnings = issues.filter(issue => issue.severity === 'warning').length;
    check.root.dataset.severity = top?.severity ?? 'pass';
    check.summary.textContent = errors + warnings
      ? `${errors} ${errors === 1 ? 'error' : tr('errors', 'errores')} · ${warnings} ${warnings === 1 ? tr('warning', 'aviso') : tr('warnings', 'avisos')}`
      : tr('No wiring problems found', 'Sin problemas de conexión');
    if (top) {
      const [english, spanish] = severityLabel[top.severity];
      check.code.textContent = `${tr(english, spanish)} ${top.code}`;
      check.title.textContent = top.title;
    } else {
      check.code.textContent = tr('OK', 'OK');
      check.title.textContent = tr('Shorts, loose leads and polarity all check out.', 'Cortos, terminales sueltos y polaridad en orden.');
    }
    check.more.textContent = issues.length > 1 ? tr(`+${issues.length - 1} more`, `+${issues.length - 1} más`) : '';
  }

  function renderCaption(): void {
    const attempt = attempts[index];
    const [english, spanish] = repairDetails.pumpkin.name;
    caption.step.textContent = tr(`Repair call · ${english}`, `Encargo · ${spanish}`);
    if (!attempt.item) {
      caption.root.dataset.verdict = 'open';
      caption.title.textContent = tr('The jack-o’-lantern went dark.', 'La calabaza se apagó.');
      caption.detail.textContent = tr('Someone pulled the resistor beside its LED.', 'Alguien quitó la resistencia de su LED.');
      return;
    }
    const [name, nombre] = attempt.name;
    if (!solved) {
      caption.root.dataset.verdict = 'trying';
      caption.title.textContent = tr(`Try ${name}…`, `Prueba con ${nombre}…`);
      caption.detail.textContent = tr('The solver runs the moment it lands.', 'El simulador calcula en cuanto lo colocas.');
      return;
    }
    const current = ledCurrent();
    const verdict = verdictOf(current);
    const amount = formatMilliamps(current);
    caption.root.dataset.verdict = verdict;
    if (verdict === 'high') {
      caption.title.textContent = tr(`${amount} mA. Too much current.`, `${amount} mA. Demasiada corriente.`);
      caption.detail.textContent = power.mode === 'CC'
        ? tr(`The supply hits its ${settings.currentLimit} mA limit and drops to ${power.voltage.toFixed(2)} V.`,
          `La fuente llega a su límite de ${settings.currentLimit} mA y baja a ${power.voltage.toFixed(2)} V.`)
        : tr(`The LED takes at most ${pumpkinCurrent.max} mA.`, `El LED aguanta hasta ${pumpkinCurrent.max} mA.`);
    } else if (verdict === 'low' || verdict === 'open') {
      caption.title.textContent = tr(`${amount} mA. Too dim.`, `${amount} mA. Muy tenue.`);
      caption.detail.textContent = tr(`It needs at least ${pumpkinCurrent.min} mA to glow.`, `Necesita al menos ${pumpkinCurrent.min} mA para brillar.`);
    } else {
      caption.title.textContent = tr(`${amount} mA. It glows.`, `${amount} mA. ¡Brilla!`);
      caption.detail.textContent = tr(`Inside the ${pumpkinCurrent.min}–${pumpkinCurrent.max} mA window. Arrows trace the real current.`,
        `Dentro del rango de ${pumpkinCurrent.min} a ${pumpkinCurrent.max} mA. Las flechas siguen la corriente real.`);
    }
  }

  function render(): void {
    renderCheck();
    renderCaption();
    const glow = solved ? ledBrightness(ledCurrent()) : 0;
    elements.stage.style.setProperty('--led-glow', glow.toFixed(3));
  }

  function renderReadout(now: number): void {
    const t = Math.min(1, (now - tween.start) / 650);
    const ease = 1 - (1 - t) ** 3;
    shown = {
      volts: tween.from.volts + (tween.to.volts - tween.from.volts) * ease,
      milliamps: tween.from.milliamps + (tween.to.milliamps - tween.from.milliamps) * ease,
    };
    readout.volts.textContent = `${shown.volts.toFixed(2)} V`;
    readout.milliamps.textContent = `${shown.milliamps.toFixed(1)} mA`;
    readout.mode.textContent = power.mode;
    readout.mode.dataset.mode = power.mode;
  }

  function drawRings(elapsed: number): void {
    const t = elapsed / ringMs;
    ctx.save();
    for (const [order, contact] of targets.entries()) {
      const local = Math.min(1, Math.max(0, t * 1.6 - order * 0.35));
      if (local <= 0) continue;
      const pulse = (elapsed / 520 + order * 0.3) % 1;
      ctx.globalAlpha = local * (1 - pulse) * 0.8;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7ff0c0';
      ctx.beginPath();
      ctx.arc(contact.x, contact.y, 7 + pulse * 10, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.globalAlpha = local;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#49bd9b';
      ctx.beginPath();
      ctx.arc(contact.x, contact.y, 7.5, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawIncoming(progress: number): void {
    if (!incoming) return;
    const [from, to] = targets;
    const cx = (from.x + to.x) / 2;
    const cy = (from.y + to.y) / 2;
    const ease = 1 - (1 - Math.min(1, progress)) ** 3;
    ctx.save();
    // A soft shadow lands first, then the part settles into the contacts.
    ctx.globalAlpha = 0.35 * ease;
    ctx.fillStyle = '#1b2420';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, 46 * (1.25 - 0.25 * ease), 8, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.globalAlpha = Math.min(1, ease * 1.4);
    ctx.translate(cx, cy - 26 * (1 - ease));
    const scale = 1 + 0.45 * (1 - ease);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    drawBreadboardParts(ctx, incoming.board, idle);
    ctx.restore();
  }

  function draw(now: number): void {
    const attempt = attempts[index];
    const elapsed = now - beatStart;
    if (attempt.item && !solved && elapsed >= ringMs + dropMs) {
      fix = incoming!.part;
      board.insertPart(fix);
      incoming = undefined;
      solve(now);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    ctx.drawImage(face, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawBreadboardParts(ctx, board, power, undefined, { overloaded });
    if (attempt.item && !solved) {
      drawRings(elapsed);
      if (elapsed > ringMs) drawIncoming((elapsed - ringMs) / dropMs);
    }

    let flowOpacity = 0;
    if (attempt.flow && solved) {
      const since = elapsed - ringMs - dropMs;
      flowOpacity = Math.min(1, Math.max(0, (since - 1500) / 700), Math.max(0, (attempt.hold - since - 300) / 700));
    }
    flowCanvas.style.opacity = (flowOpacity * 0.88).toFixed(3);
    if (flowOpacity > 0) {
      flowCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const { conductors } = readConductorCurrents(board, power);
      drawBreadboardCurrent(flowCtx, power, conductors, now / 1000, 1);
    }
    renderReadout(now);

    const total = (attempt.item ? ringMs + dropMs : 0) + attempt.hold;
    if (elapsed >= total) startBeat(index + 1, now);
  }

  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    if (now - last < 30) return;
    last = now;
    draw(now);
  }

  function showStill(): void {
    // Reduced motion: the finished repair, solved once and drawn once.
    cancelAnimationFrame(frame);
    running = false;
    startBeat(attempts.length - 1, 0);
    fix = incoming!.part;
    board.insertPart(fix);
    incoming = undefined;
    solve(0);
    tween.start = -1000;
    draw(ringMs + dropMs + 100);
    flowCanvas.style.opacity = '0';
  }

  function play(): void {
    if (running) return;
    running = true;
    startBeat(0, performance.now());
    frame = requestAnimationFrame(tick);
  }

  function pause(): void {
    cancelAnimationFrame(frame);
    running = false;
  }

  function update(): void {
    if (reduced.matches) showStill();
    else play();
  }

  const { facts } = elements;
  if (facts.repairs) facts.repairs.textContent = String(repairKinds.length);
  if (facts.parts) facts.parts.textContent = String(inventoryItems.filter(item => item.kind !== 'breadboard' && item.kind !== 'supply').length);
  if (facts.boards) facts.boards.textContent = String(breadboardIds.length);

  const onMotion = () => { pause(); update(); };
  const onVisibility = () => {
    if (reduced.matches) return;
    if (document.hidden) pause();
    else play();
  };
  reduced.addEventListener('change', onMotion);
  document.addEventListener('visibilitychange', onVisibility);
  update();

  return {
    // Rewrites the live copy after the preview language changes.
    refresh: render,
    stop(): void {
      pause();
      reduced.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
