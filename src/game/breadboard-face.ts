import { isDip8, partContacts, type BoardPart, type Breadboard, type BreadboardLayout, type Capacitor, type CircuitDevice, type Contact, type Diode, type Jumper, type Led, type Pushbutton, type Resistor, type Sensor, type Transistor } from './breadboard';
import { ledBrightness, standbyGlow } from './led-glow';
import { motorRpm, pumpFlow, relayThrow } from './component-models';
import { continuityColors, continuityState, flowSpeed, visibleCurrent, type ConductorCurrent } from './current-flow';
import { capacitanceLabel, partColors, resistanceLabel } from './inventory';
import type { SupplyReadback } from './power-supply';

export function createFaceCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function drawBreadboardFace(ctx: CanvasRenderingContext2D, layout: BreadboardLayout): void {
  const { face: { width, height }, terminalOffset, rails, upperTerminals, lowerTerminals, contacts } = layout;
  const plastic = ctx.createLinearGradient(0, 0, 0, height);
  plastic.addColorStop(0, '#f3f2e9');
  plastic.addColorStop(0.49, '#efeee5');
  plastic.addColorStop(1, '#e2e2d9');
  ctx.fillStyle = plastic;
  ctx.fillRect(0, 0, width, height);

  for (const y of [58, height - 58]) {
    ctx.fillStyle = '#c0c3bc';
    ctx.fillRect(0, y, width, 2);
    ctx.fillStyle = '#fafaf4';
    ctx.fillRect(0, y + 2, width, 2);
  }

  const channelY = 162 + terminalOffset;
  const channel = ctx.createLinearGradient(0, channelY, 0, channelY + 20);
  channel.addColorStop(0, '#9fa49c');
  channel.addColorStop(0.25, '#c6c9c1');
  channel.addColorStop(0.8, '#c6c9c1');
  channel.addColorStop(1, '#fbfbf6');
  ctx.fillStyle = channel;
  ctx.fillRect(0, channelY, width, 20);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px system-ui, sans-serif';
  for (const rail of rails) {
    const lineY = rail.y + (rail.sign === '+' ? -11 : 10);
    ctx.fillStyle = rail.color;
    const start = 37;
    const end = width - 37;
    if (layout.splitRails) {
      const leftEnd = rail.contacts[24].x + 12;
      const rightStart = rail.contacts[25].x - 12;
      ctx.fillRect(start, lineY - 1, leftEnd - start, 2);
      ctx.fillRect(rightStart, lineY - 1, end - rightStart, 2);
    } else {
      ctx.fillRect(start, lineY - 1, end - start, 2);
    }
    ctx.fillText(rail.sign, 23, lineY);
    ctx.fillText(rail.sign, width - 23, lineY);
  }

  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#505b52';
  upperTerminals[0].forEach((contact, column) => {
    const label = column + 1;
    if (label === 1 || label === upperTerminals[0].length || label % 5 === 0) {
      ctx.fillText(String(label), contact.x, 72 + terminalOffset);
      ctx.fillText(String(label), contact.x, 274 + terminalOffset);
    }
  });
  [...upperTerminals, ...lowerTerminals].forEach(([contact]) => {
    ctx.fillText(contact.label[0], 9, contact.y);
    ctx.fillText(contact.label[0], width - 9, contact.y);
  });

  for (const { x, y } of contacts) {
    ctx.fillStyle = '#b9bdb5';
    ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
    ctx.fillStyle = '#fbfbf5';
    ctx.fillRect(x - 4.5, y + 3.5, 9, 1);
    ctx.fillStyle = '#303934';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = '#646e66';
    ctx.fillRect(x - 2, y + 1.5, 4, 1.5);
  }
}

type Point = { x: number; y: number };

function jumperControlY(from: Point, to: Point, faceHeight: number): number {
  const bend = Math.min(50, Math.hypot(to.x - from.x, to.y - from.y) * 0.22);
  return Math.min(faceHeight - 10, (from.y + to.y) / 2 + bend);
}

function jumperPath(wire: Jumper, faceHeight: number): Path2D {
  const { from, to } = wire;
  const path = new Path2D();
  path.moveTo(from.x, from.y);
  path.quadraticCurveTo((from.x + to.x) / 2, jumperControlY(from, to, faceHeight), to.x, to.y);
  return path;
}

function drawJumper(ctx: CanvasRenderingContext2D, wire: Jumper, selected: boolean): void {
  const path = jumperPath(wire, ctx.canvas.height);
  if (selected) {
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#65c4ac';
    ctx.stroke(path);
  }
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#242d2a';
  ctx.stroke(path);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = partColors[wire.color].hex;
  ctx.stroke(path);
}

export function pickBreadboardPart(ctx: CanvasRenderingContext2D, parts: readonly BoardPart[], x: number, y: number): BoardPart | undefined {
  // Component bodies are painted above jumpers. Within each layer, pick the
  // last part drawn when several visible shapes overlap.
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    if (part.kind === 'jumper') continue;
    if (part.kind === 'transistor') {
      const center = transistorCenter(part);
      if (Math.hypot(x - center.x, y - center.y) <= 15) return part;
      continue;
    }
    if ('pins' in part) {
      const center = deviceCenter(part);
      const halfWidth = isDip8(part) ? 29 : 19;
      if (Math.abs(x - center.x) <= halfWidth && Math.abs(y - center.y) <= 18) return part;
      continue;
    }
    const [from, to] = partContacts(part);
    const px = x - (from.x + to.x) / 2;
    const py = y - (from.y + to.y) / 2;
    if (part.kind === 'led' || part.kind === 'sensor') {
      if (Math.hypot(px, py) <= 11) return part;
      continue;
    }
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    const along = Math.abs((px * dx + py * dy) / length);
    const across = Math.abs((py * dx - px * dy) / length);
    if (part.kind === 'resistor' ? along <= 19 && across <= 9 : along <= 13 && across <= 13) return part;
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 12;
  let wire: Jumper | undefined;
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    if (part.kind === 'jumper' && ctx.isPointInStroke(jumperPath(part, ctx.canvas.height), x, y)) {
      wire = part;
      break;
    }
  }
  ctx.restore();
  return wire;
}

function drawPins(ctx: CanvasRenderingContext2D, halfSpan: number): void {
  ctx.beginPath();
  ctx.moveTo(-halfSpan, 0);
  ctx.lineTo(halfSpan, 0);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4e5a55';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#d6ddd5';
  ctx.stroke();
}

function drawResistor(ctx: CanvasRenderingContext2D, resistor: Resistor, selected: boolean): void {
  const { from, to, ohms } = resistor;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(from.x + dx / 2, from.y + dy / 2);
  ctx.rotate(Math.abs(angle) > Math.PI / 2 ? angle + Math.PI : angle);
  drawPins(ctx, Math.hypot(dx, dy) / 2);
  ctx.beginPath();
  ctx.rect(-17, -6.5, 34, 13);
  if (selected) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#65c4ac';
    ctx.stroke();
  }
  ctx.fillStyle = ohms === 330 ? '#ead0a4' : '#d7e6eb';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#655749';
  ctx.stroke();
  ctx.fillStyle = '#26332e';
  ctx.font = 'bold 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(resistanceLabel(ohms), 0, 0);
  ctx.restore();
}

function drawLed(ctx: CanvasRenderingContext2D, led: Led, selected: boolean, current: number, powered = false): void {
  const { anode, cathode } = led;
  const dx = cathode.x - anode.x;
  const dy = cathode.y - anode.y;
  ctx.save();
  ctx.translate(anode.x + dx / 2, anode.y + dy / 2);
  ctx.rotate(Math.atan2(dy, dx));
  drawPins(ctx, Math.hypot(dx, dy) / 2);

  // The flat edge faces the cathode.
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI / 4, 7 * Math.PI / 4);
  ctx.closePath();
  if (selected) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#65c4ac';
    ctx.stroke();
  }
  ctx.fillStyle = partColors[led.color].hex;
  ctx.fill();
  const intensity = ledBrightness(current);
  if (intensity <= 0 && powered) {
    // Powered but idle: a faint rim tells it apart from an unpowered board.
    ctx.shadowColor = '#fff4c4';
    ctx.shadowBlur = standbyGlow.blur;
    ctx.globalAlpha = standbyGlow.alpha;
    ctx.fillStyle = '#fff9ee';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
  if (intensity > 0) {
    ctx.shadowColor = led.color === 'black' ? '#ff9e62' : partColors[led.color].hex;
    ctx.shadowBlur = 5 + 16 * intensity;
    ctx.globalAlpha = 0.25 + 0.75 * intensity;
    ctx.fillStyle = led.color === 'black' ? '#ffb17c' : partColors[led.color].hex;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.5 * intensity;
    ctx.fillStyle = '#fff9ee';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = '#242d2a';
  ctx.stroke();
  ctx.fillStyle = '#ffffff60';
  ctx.beginPath();
  ctx.ellipse(-2.5, -2.5, 3.6, 2, Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPushbutton(ctx: CanvasRenderingContext2D, part: Pushbutton, selected: boolean, pressed: boolean): void {
  const { from, to } = part;
  ctx.save();
  ctx.translate((from.x + to.x) / 2, (from.y + to.y) / 2);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  drawPins(ctx, Math.hypot(to.x - from.x, to.y - from.y) / 2);
  ctx.beginPath();
  ctx.rect(-11, -11, 22, 22);
  if (selected) {
    ctx.strokeStyle = '#65c4ac';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.fillStyle = '#364942';
  ctx.fill();
  ctx.strokeStyle = '#1c2c26';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, pressed ? 6.4 : 7.5, 0, 2 * Math.PI);
  ctx.fillStyle = pressed ? '#a54a35' : '#e08359';
  ctx.fill();
  ctx.strokeStyle = pressed ? '#5d332b' : '#f1b088';
  ctx.stroke();
  ctx.restore();
}

function finishBody(ctx: CanvasRenderingContext2D, color: string, selected: boolean): void {
  if (selected) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#65c4ac';
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#26332e';
  ctx.stroke();
}

function bodyText(ctx: CanvasRenderingContext2D, text: string, color: string, x = 0, y = 0): void {
  ctx.fillStyle = color;
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function drawPassive(ctx: CanvasRenderingContext2D, part: Diode | Capacitor | Sensor, selected: boolean): void {
  const [first, second] = partContacts(part);
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(first.x + dx / 2, first.y + dy / 2);
  ctx.rotate(angle);
  drawPins(ctx, Math.hypot(dx, dy) / 2);
  ctx.beginPath();
  if (part.kind === 'diode') {
    ctx.roundRect(-12, -4.5, 24, 9, 3);
    finishBody(ctx, part.model ? '#353735' : '#e69a4e', selected);
    ctx.fillStyle = part.model ? '#c6cac0' : '#26332e';
    ctx.fillRect(5, -4, 3.5, 8);
    ctx.fillStyle = part.model ? '#81887c' : '#ffe0a5';
    ctx.fillRect(-8, -2.5, 9, 1.4);
  } else if (part.kind === 'capacitor') {
    if (part.kit === 'ceramic') {
      ctx.ellipse(0, 0, 8, 9, 0, 0, 2 * Math.PI);
      finishBody(ctx, '#dca355', selected);
    } else {
      ctx.roundRect(-12, -9, 24, 18, 4);
      finishBody(ctx, '#284b66', selected);
      ctx.fillStyle = '#b7cbd3';
      ctx.fillRect(6, -7.5, 3.5, 15);
      bodyText(ctx, '+', '#e4f4fa', -7);
    }
    ctx.rotate(Math.abs(angle) > Math.PI / 2 ? Math.PI : 0);
    bodyText(ctx, capacitanceLabel(part.microfarads), '#243d4c', 0, -14);
  } else {
    ctx.arc(0, 0, 9, 0, 2 * Math.PI);
    if (part.sensor === 'light') {
      finishBody(ctx, '#ecc98b', selected);
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(-5, -3);
      ctx.lineTo(-2, -3);
      ctx.lineTo(-2, 3);
      ctx.lineTo(1, 3);
      ctx.lineTo(1, -3);
      ctx.lineTo(4, -3);
      ctx.lineTo(4, 3);
      ctx.strokeStyle = '#95562d';
      ctx.stroke();
    } else {
      finishBody(ctx, '#557daa', selected);
      ctx.rotate(-angle);
      bodyText(ctx, 'NTC', '#f0f9ff');
    }
  }
  ctx.restore();
}

function transistorCenter(part: Transistor): { x: number; y: number } {
  const { emitter, base, collector } = part;
  const dx = collector.x - emitter.x;
  const dy = collector.y - emitter.y;
  const span = Math.hypot(dx, dy);
  const side = dx < 0 ? -1 : 1;
  return {
    x: (emitter.x + base.x + collector.x) / 3 + side * 16 * dy / span,
    y: (emitter.y + base.y + collector.y) / 3 - side * 16 * dx / span,
  };
}

function drawTransistor(ctx: CanvasRenderingContext2D, part: Transistor, selected: boolean): void {
  const center = transistorCenter(part);
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.beginPath();
  partContacts(part).forEach((contact, index) => {
    ctx.moveTo(contact.x - center.x, contact.y - center.y);
    ctx.lineTo((index - 1) * (part.model ? -6 : 6), 4);
  });
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4e5a55';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#d6ddd5';
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-13, -10, 26, 17, [8, 8, 2, 2]);
  finishBody(ctx, '#34443f', selected);
  bodyText(ctx, part.model ? '2222A' : '3904', '#e7f4ec', 0, -1);
  ctx.restore();
}

type Device = Exclude<CircuitDevice, Transistor>;

const deviceBodies: Record<Device['kind'], readonly [label: string, color: string]> = {
  'rgb-led': ['RGB', '#aabcb4'], switch: ['SPDT', '#30443d'], potentiometer: ['10 k', '#7d623c'],
  buzzer: ['5 V', '#303c39'], lamp: ['V', '#d9b469'], motor: ['1:48', '#e6ae45'],
  pump: ['5 V', '#56696b'], 'soil-sensor': ['CAP', '#343d40'], mosfet: ['FQP', '#303a37'],
  relay: ['NC', '#365f89'],
  battery: ['NiMH', '#674d38'], regulator: ['7805', '#35433f'], timer: ['NE555', '#35433f'], 'op-amp': ['LM358', '#35433f'],
};

function deviceCenter(part: Device): { x: number; y: number } {
  const { pins } = part;
  return {
    x: pins.reduce((sum, pin) => sum + pin.x, 0) / pins.length,
    y: pins.reduce((sum, pin) => sum + pin.y, 0) / pins.length - (isDip8(part) ? 0 : 13),
  };
}

function deviceTerminal(part: Device, center: Point, pin: number): Point {
  if (isDip8(part)) {
    const contact = part.pins[pin];
    return { x: contact.x, y: center.y + Math.sign(contact.y - center.y) * 12 };
  }
  return { x: center.x + (pin - (part.pins.length - 1) / 2) * 6, y: center.y + 6 };
}

function drawDevice(ctx: CanvasRenderingContext2D, part: Device, board: Breadboard, power: SupplyReadback,
  selected: boolean, time: number): void {
  const { x, y } = deviceCenter(part);
  const [label, color] = deviceBodies[part.kind];
  const resistiveProbe = part.kind === 'soil-sensor' && part.technology === 'resistive';
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  part.pins.forEach((pin, index) => {
    const terminal = deviceTerminal(part, { x, y }, index);
    ctx.moveTo(pin.x - x, pin.y - y);
    ctx.lineTo(terminal.x - x, terminal.y - y);
  });
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#52615a';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#d3ddd1';
  ctx.stroke();
  ctx.beginPath();
  if (part.kind === 'rgb-led' || part.kind === 'lamp' || part.kind === 'buzzer' || part.kind === 'potentiometer') {
    ctx.arc(0, 0, 12, 0, 2 * Math.PI);
  } else {
    const width = isDip8(part) ? 58 : 36;
    ctx.roundRect(-width / 2, -11, width, 22, 3);
  }
  let fill = resistiveProbe ? '#466b55' : color;
  if (part.kind === 'rgb-led') {
    const [red = 0, , green = 0, blue = 0] = power.pinCurrents.get(part) ?? [];
    const rgb = [red, green, blue].map(current => 30 + Math.round(Math.min(1, Math.max(0, current) / 12) * 225));
    if (Math.max(red, green, blue) > 0.05) fill = `rgb(${rgb.join(',')})`;
  }
  if (part.kind === 'lamp') {
    const heat = Math.min(1, Math.max(0, (board.state(part).value - 0.12) / 0.88));
    fill = `hsl(42 92% ${45 + 45 * heat}%)`;
    ctx.shadowColor = '#ffc967';
    ctx.shadowBlur = 20 * heat;
  }
  finishBody(ctx, fill, selected);
  ctx.shadowBlur = 0;
  if (isDip8(part)) {
    const side = part.pins[0].x < x ? -1 : 1;
    ctx.beginPath();
    ctx.arc(side * 27, 0, 4, 0, 2 * Math.PI);
    ctx.fillStyle = '#15231d';
    ctx.fill();
  }
  if (part.kind === 'switch') {
    ctx.fillStyle = '#cdd8bf';
    ctx.fillRect(board.position(part) === 0 ? -13 : 5, -8, 8, 4);
  }
  if (part.kind === 'potentiometer') {
    ctx.beginPath();
    const angle = Math.PI * (0.8 + board.position(part) * 1.4);
    ctx.moveTo(6 * Math.cos(angle), 6 * Math.sin(angle));
    ctx.lineTo(10 * Math.cos(angle), 10 * Math.sin(angle));
    ctx.strokeStyle = '#f1ddaf';
    ctx.stroke();
  }
  if (part.kind === 'motor') {
    const angle = time * motorRpm(board.state(part)) * 2 * Math.PI / 60;
    ctx.beginPath();
    ctx.arc(15, 0, 9, 0, 2 * Math.PI);
    finishBody(ctx, '#313f38', selected);
    ctx.beginPath();
    ctx.moveTo(15 - 6 * Math.cos(angle), -6 * Math.sin(angle));
    ctx.lineTo(15 + 6 * Math.cos(angle), 6 * Math.sin(angle));
    ctx.strokeStyle = '#a4aea3';
    ctx.stroke();
  }
  if (part.kind === 'mosfet' || part.kind === 'pump') {
    ctx.beginPath();
    if (part.kind === 'mosfet') ctx.roundRect(-11, -18, 22, 8, 2);
    else ctx.roundRect(7, -17, 12, 10, 2);
    finishBody(ctx, part.kind === 'mosfet' ? '#b4bcb6' : '#83969b', selected);
    ctx.beginPath();
    if (part.kind === 'mosfet') ctx.arc(0, -14, 2.4, 0, 2 * Math.PI);
    else ctx.arc(12, -12, 2.4, 0, 2 * Math.PI);
    ctx.fillStyle = part.kind === 'pump' && pumpFlow(board.state(part)) > 0.03 ? '#95e0f1' : '#303b39';
    ctx.fill();
  }
  const text = part.kind === 'lamp' ? `${part.volts} V`
    : part.kind === 'relay' && relayThrow(board.state(part)) === 3 ? 'NO'
      : resistiveProbe ? 'RES' : label;
  bodyText(ctx, text, part.kind === 'lamp' || part.kind === 'motor' ? '#253832' : '#fff8e8', part.kind === 'motor' ? -5 : 0);
  ctx.restore();
}

export interface FaceOverlay {
  // Parts named by an overload diagnostic get a warning ring.
  overloaded?: ReadonlySet<BoardPart>;
  // Draw node voltages next to occupied contacts.
  voltages?: boolean;
}

function drawOverload(ctx: CanvasRenderingContext2D, part: BoardPart, time: number): void {
  const ends = partContacts(part);
  const xs = ends.map(contact => contact.x);
  const ys = ends.map(contact => contact.y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e0362c';
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -time * 20;
  ctx.strokeRect(left - 12, top - 12, right - left + 24, bottom - top + 24);
  ctx.setLineDash([]);
  ctx.fillStyle = '#e0362c';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', right + 12, top - 15);
  ctx.restore();
}

export function voltageLabels(board: Breadboard, power: SupplyReadback): Array<{ contact: Contact; volts: number }> {
  if (!power.converged) return [];
  const labels: Array<{ contact: Contact; volts: number }> = [];
  const seen = new Set<string>();
  const occupied = [...board.parts.flatMap(part => partContacts(part)), board.leads.positive, board.leads.negative];
  for (const contact of occupied) {
    if (!contact || seen.has(contact.strip) || power.nodeReferences.get(contact.strip) !== 'supply') continue;
    const volts = power.nodeVoltages.get(contact.strip);
    if (volts === undefined) continue;
    seen.add(contact.strip);
    labels.push({ contact, volts });
  }
  return labels;
}

function drawVoltages(ctx: CanvasRenderingContext2D, board: Breadboard, power: SupplyReadback): void {
  ctx.save();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { contact, volts } of voltageLabels(board, power)) {
    const text = `${volts.toFixed(2)} V`;
    const width = ctx.measureText(text).width + 8;
    ctx.fillStyle = '#132622e0';
    ctx.fillRect(contact.x - width / 2, contact.y - 22, width, 15);
    ctx.fillStyle = '#f2ffe9';
    ctx.fillText(text, contact.x, contact.y - 14.5);
  }
  ctx.restore();
}

export function drawBreadboardParts(ctx: CanvasRenderingContext2D, board: Breadboard, power: SupplyReadback, selected?: BoardPart,
  overlay: FaceOverlay = {}): void {
  ctx.lineCap = 'round';
  const time = performance.now() / 1000;
  const powered = power.mode !== 'Off' && power.converged;
  for (const part of board.parts) {
    if (part.kind === 'jumper') drawJumper(ctx, part, part === selected);
  }
  for (const part of board.parts) {
    if (part.kind === 'led') drawLed(ctx, part, part === selected, power.branchCurrents.get(part) ?? 0, powered);
    if (part.kind === 'resistor') drawResistor(ctx, part, part === selected);
    if (part.kind === 'pushbutton') drawPushbutton(ctx, part, part === selected, board.isPressed(part));
    if (part.kind === 'diode' || part.kind === 'capacitor' || part.kind === 'sensor') drawPassive(ctx, part, part === selected);
    if (part.kind === 'transistor') drawTransistor(ctx, part, part === selected);
    if ('pins' in part) drawDevice(ctx, part, board, power, part === selected, time);
  }
  for (const [contact, color] of [[board.leads.positive, '#b43c36'], [board.leads.negative, '#283530']] as const) {
    if (!contact) continue;
    ctx.beginPath();
    ctx.arc(contact.x, contact.y, 5.25, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fff9ee';
    ctx.stroke();
  }
  for (const part of overlay.overloaded ?? []) drawOverload(ctx, part, time);
  if (overlay.voltages) drawVoltages(ctx, board, power);
}

export function drawBreadboardCurrent(ctx: CanvasRenderingContext2D, power: SupplyReadback,
  conductors: readonly ConductorCurrent[], time: number, scale: number): number {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#101e31ac';
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let peak = 0;

  function trace(first: Point, second: Point, milliamps: number, curved = false): void {
    const magnitude = Math.abs(milliamps);
    if (magnitude < visibleCurrent) return;
    peak = Math.max(peak, magnitude);
    const [from, to] = milliamps > 0 ? [first, second] : [second, first];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) return;

    const centerY = (from.y + to.y) / 2;
    const bend = curved ? jumperControlY(from, to, height) - centerY : 0;
    const strength = Math.min(1, Math.log10(1 + magnitude * 100) / 5);
    const thickness = (1.8 + 4.2 * strength) * scale;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, centerY + bend, to.x, to.y);
    ctx.strokeStyle = '#0d3446';
    ctx.lineWidth = thickness + 2.5 * scale;
    ctx.stroke();
    ctx.strokeStyle = continuityColors[continuityState(magnitude, power)];
    ctx.lineWidth = thickness;
    ctx.stroke();

    const count = Math.max(1, Math.floor(length / (42 * scale)));
    const size = Math.min((4.6 + 2.6 * strength) * scale, length * 0.34);
    // Arrows move faster as more current flows.
    const phase = time === 0 ? 0.5 : 0.2 + 0.6 * ((time * flowSpeed(magnitude)) % 1);
    ctx.strokeStyle = '#f4fffa';
    ctx.lineWidth = Math.max(1.5 * scale, thickness * 0.44);
    ctx.beginPath();
    for (let index = 0; index < count; index++) {
      const t = (index + phase) / count;
      const x = from.x + dx * t;
      const y = from.y + dy * t + 2 * bend * t * (1 - t);
      const angle = Math.atan2(dy + 2 * bend * (1 - 2 * t), dx);
      ctx.moveTo(x - size * Math.cos(angle - 0.62), y - size * Math.sin(angle - 0.62));
      ctx.lineTo(x, y);
      ctx.lineTo(x - size * Math.cos(angle + 0.62), y - size * Math.sin(angle + 0.62));
    }
    ctx.stroke();
  }

  for (const conductor of conductors) trace(conductor.from, conductor.to, conductor.milliamps, conductor.curved);
  for (const [part, current] of power.branchCurrents) {
    const [first, second] = partContacts(part);
    trace(first, second, current);
  }
  for (const [part, currents] of power.pinCurrents) {
    if (part.kind === 'transistor') {
      const center = transistorCenter(part);
      partContacts(part).forEach((contact, pin) => {
        const terminal = { x: center.x + (pin - 1) * (part.model ? -6 : 6), y: center.y + 4 };
        trace(contact, terminal, currents[pin]);
      });
    } else {
      const center = deviceCenter(part);
      part.pins.forEach((pin, index) => trace(pin, deviceTerminal(part, center, index), currents[index]));
    }
  }
  return peak;
}
