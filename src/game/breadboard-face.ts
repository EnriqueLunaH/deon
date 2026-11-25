import { partContacts, type BoardPart, type Breadboard, type BreadboardLayout, type Jumper, type Led, type Pushbutton, type Resistor } from './breadboard';
import { partColors, resistanceLabel } from './inventory';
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

function jumperPath(wire: Jumper, faceHeight: number): Path2D {
  const { from, to } = wire;
  const bend = Math.min(50, Math.hypot(to.x - from.x, to.y - from.y) * 0.22);
  const controlY = Math.min(faceHeight - 10, (from.y + to.y) / 2 + bend);
  const path = new Path2D();
  path.moveTo(from.x, from.y);
  path.quadraticCurveTo((from.x + to.x) / 2, controlY, to.x, to.y);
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
    const [from, to] = partContacts(part);
    const px = x - (from.x + to.x) / 2;
    const py = y - (from.y + to.y) / 2;
    if (part.kind === 'led') {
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

function drawLed(ctx: CanvasRenderingContext2D, led: Led, selected: boolean, current: number): void {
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
  if (current > 0) {
    const intensity = Math.min(1, Math.sqrt(current / 20));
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

export function drawBreadboardParts(ctx: CanvasRenderingContext2D, board: Breadboard, power: SupplyReadback, selected?: BoardPart): void {
  ctx.lineCap = 'round';
  for (const part of board.parts) {
    if (part.kind === 'jumper') drawJumper(ctx, part, part === selected);
  }
  for (const part of board.parts) {
    if (part.kind === 'led') drawLed(ctx, part, part === selected, power.branchCurrents.get(part) ?? 0);
    if (part.kind === 'resistor') drawResistor(ctx, part, part === selected);
    if (part.kind === 'pushbutton') drawPushbutton(ctx, part, part === selected, board.isPressed(part));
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
}
