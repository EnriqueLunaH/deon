import { breadboardFace, contactRows, lowerTerminals, powerRails, upperTerminals, type Jumper } from './breadboard';
import { cableColors } from './inventory';

export function createFaceCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = breadboardFace.width;
  canvas.height = breadboardFace.height;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function drawBreadboardFace(ctx: CanvasRenderingContext2D): void {
  const { width, height } = breadboardFace;
  const plastic = ctx.createLinearGradient(0, 0, 0, height);
  plastic.addColorStop(0, '#f3f2e9');
  plastic.addColorStop(0.49, '#efeee5');
  plastic.addColorStop(1, '#e2e2d9');
  ctx.fillStyle = plastic;
  ctx.fillRect(0, 0, width, height);

  for (const y of [58, 286]) {
    ctx.fillStyle = '#c0c3bc';
    ctx.fillRect(0, y, width, 2);
    ctx.fillStyle = '#fafaf4';
    ctx.fillRect(0, y + 2, width, 2);
  }

  const channel = ctx.createLinearGradient(0, 162, 0, 182);
  channel.addColorStop(0, '#9fa49c');
  channel.addColorStop(0.25, '#c6c9c1');
  channel.addColorStop(0.8, '#c6c9c1');
  channel.addColorStop(1, '#fbfbf6');
  ctx.fillStyle = channel;
  ctx.fillRect(0, 162, width, 20);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px system-ui, sans-serif';
  for (const rail of powerRails) {
    const lineY = rail.y + (rail.sign === '+' ? -11 : 10);
    ctx.fillStyle = rail.color;
    ctx.fillRect(37, lineY - 1, width - 74, 2);
    ctx.fillText(rail.sign, 23, lineY);
    ctx.fillText(rail.sign, width - 23, lineY);
  }

  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#505b52';
  upperTerminals[0].forEach((contact, column) => {
    const label = column + 1;
    if (label === 1 || label === upperTerminals[0].length || label % 5 === 0) {
      ctx.fillText(String(label), contact.x, 72);
      ctx.fillText(String(label), contact.x, 274);
    }
  });
  [...upperTerminals, ...lowerTerminals].forEach(([contact]) => {
    ctx.fillText(contact.label[0], 9, contact.y);
    ctx.fillText(contact.label[0], width - 9, contact.y);
  });

  for (const row of contactRows) {
    for (const { x, y } of row) {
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
}

export function drawJumpers(ctx: CanvasRenderingContext2D, wires: readonly Jumper[], selected?: Jumper): void {
  ctx.lineCap = 'round';
  for (const wire of wires) {
    const { from, to } = wire;
    const bend = Math.min(50, Math.hypot(to.x - from.x, to.y - from.y) * 0.22);
    const controlY = Math.min(334, (from.y + to.y) / 2 + bend);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, controlY, to.x, to.y);
    if (wire === selected) {
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#65c4ac';
      ctx.stroke();
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#242d2a';
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = cableColors[wire.color].hex;
    ctx.stroke();
  }
}
