import { breadboardLayouts } from './breadboard';
import { createFaceCanvas, drawBreadboardFace } from './breadboard-face';
import type { InventoryItem, PartColor } from './inventory';

type Point = readonly [x: number, y: number, z: number];
type Paint = readonly [top: string, left: string, right: string];

const ink = '#745141';
const charcoal: Paint = ['#80746f', '#675750', '#584943'];
const steel: Paint = ['#e4ded0', '#bcbfb0', '#a1aa9b'];
const blue: Paint = ['#92b9c1', '#719da9', '#58838e'];
const yellow: Paint = ['#f4cd79', '#dda45a', '#b98145'];
const lenses: Record<PartColor, Paint> = {
  red: ['#f09c83', '#d97860', '#bc594e'],
  blue: ['#abd3e8', '#84bad4', '#6998b6'],
  green: ['#bfd999', '#9bbd78', '#749c62'],
  yellow: ['#fbed9b', '#e6cd68', '#c9a94e'],
  orange: ['#f6c088', '#e6a065', '#c67e52'],
  purple: ['#d8bee0', '#b99bce', '#9779b1'],
  black: ['#8f8383', '#70636a', '#584d58'],
  white: ['#fff9e8', '#e8e1d1', '#c8c6b6'],
};

const angleX = 0.86;
const angleY = 0.45;
const centerX = 58;
const centerY = 47;

function project([x, y, z]: Point): [number, number] {
  return [centerX + (x - y) * angleX, centerY + (x + y) * angleY - z];
}

function paintItem(ctx: CanvasRenderingContext2D, item: InventoryItem): void {
  function pigment(color: string, outline = true): void {
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  function face(color: string, ...points: Point[]): void {
    ctx.beginPath();
    ctx.moveTo(...project(points[0]));
    for (const point of points.slice(1)) ctx.lineTo(...project(point));
    ctx.closePath();
    pigment(color);
  }

  function block(x: number, y: number, z: number, width: number, depth: number, height: number, paint: Paint): void {
    const right = x + width;
    const front = y + depth;
    const top = z + height;
    face(paint[1], [x, front, z], [right, front, z], [right, front, top], [x, front, top]);
    face(paint[2], [right, y, z], [right, front, z], [right, front, top], [right, y, top]);
    face(paint[0], [x, y, top], [right, y, top], [right, front, top], [x, front, top]);
  }

  function line(color: string, thickness: number, ...points: Point[]): void {
    ctx.beginPath();
    ctx.moveTo(...project(points[0]));
    for (const point of points.slice(1)) ctx.lineTo(...project(point));
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function cylinder(z: number, radius: number, height: number, paint: Paint, x = 0, y = 0): void {
    const [cx, cy] = project([x, y, z]);
    const top = cy - height;
    const ry = radius * 0.47;
    ctx.beginPath();
    ctx.moveTo(cx - radius, top);
    ctx.lineTo(cx - radius, cy);
    ctx.ellipse(cx, cy, radius, ry, 0, Math.PI, 0, true);
    ctx.lineTo(cx + radius, top);
    ctx.closePath();
    pigment(paint[1], height > 0);
    if (height > 0) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = paint[2];
      ctx.fillRect(cx + radius * 0.42, top, radius * 0.58, height + ry);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(cx, top, radius, ry, 0, 0, Math.PI * 2);
    pigment(paint[0], radius > 4);
  }

  function pins(count: number, z = 7, depth = 9): void {
    for (let index = 0; index < count; index++) {
      const x = (index - (count - 1) / 2) * 6;
      line(ink, 2.9, [x, 1, z], [x, depth, 1], [x, depth + 5, 1]);
      line('#e4d7b8', 1.1, [x, 1, z + 0.6], [x, depth, 1.5], [x, depth + 5, 1.5]);
    }
  }

  function topText(text: string, x: number, y: number, z: number, color = '#f5e4ca'): void {
    const [px, py] = project([x, y, z]);
    ctx.save();
    ctx.transform(angleX, angleY, -angleX, angleY, px, py);
    ctx.fillStyle = color;
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function axial(color: string, shade: string, bands: readonly string[], length: number, diameter: number): void {
    const [x, y] = project([0, 0, 6]);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(angleY, angleX));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(-33, 0);
    ctx.lineTo(33, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-length / 2, -diameter / 2, length, diameter, diameter * 0.36);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(-length / 2, -diameter / 2, length, diameter);
    ctx.fillStyle = shade;
    ctx.fillRect(-length / 2, diameter * 0.21, length, diameter * 0.33);
    const firstBand = bands.length === 1 ? length * 0.24 : -length * 0.3;
    bands.forEach((band, index) => {
      ctx.fillStyle = band;
      ctx.fillRect(firstBand + index * length * 0.19, -diameter / 2, 2.9, diameter);
    });
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  function chip(label: string): void {
    for (const side of [-1, 1]) {
      for (const x of [-14, -5, 4, 13]) {
        line(ink, 3, [x, side * 8, 7], [x, side * 15, 1]);
        line('#e4d7b8', 1, [x, side * 8, 7.5], [x, side * 15, 1.5]);
      }
    }
    block(-21, -10, 4, 42, 20, 8, charcoal);
    cylinder(12, 2.2, 0, ['#56443e', '#56443e', '#56443e'], -16, -5);
    topText(label, 4, 0, 12);
  }

  function boardPreview(): void {
    if (item.kind !== 'breadboard') return;
    const layout = breadboardLayouts[item.model];
    const width = item.model === '400' ? 55 : 76;
    const depth = width * layout.face.height / layout.face.width;
    block(-width / 2, -depth / 2, 0, width, depth, 5, ['#f9efd7', '#e0cfac', '#ba9b79']);
    const faceCanvas = createFaceCanvas();
    faceCanvas.width = layout.face.width;
    faceCanvas.height = layout.face.height;
    drawBreadboardFace(faceCanvas.getContext('2d')!, layout);
    const [x, y] = project([-width / 2, -depth / 2, 5]);
    ctx.save();
    ctx.transform(angleX, angleY, -angleX, angleY, x, y);
    ctx.drawImage(faceCanvas, 0, 0, width, depth);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.ellipse(centerX + 1.5, 53, item.kind === 'breadboard' ? 31 : 22, 5, 0.08, 0, Math.PI * 2);
  pigment('#805c4330', false);

  switch (item.kind) {
    case 'breadboard': boardPreview(); break;
    case 'jumper': {
      const colors = item.dupont ? ['#8ab989', '#d07863', '#ddad68'] : [lenses[item.color][1]];
      colors.forEach((color, index) => {
        const offset = index * 4 - (colors.length - 1) * 2;
        const [ax, ay] = project([-25, 6 + offset, 2]);
        const [bx, by] = project([24, 9 + offset, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.bezierCurveTo(ax - 2, ay - 41, bx + 12, by - 50, bx, by);
        ctx.strokeStyle = ink; ctx.lineWidth = 5.2; ctx.stroke();
        ctx.strokeStyle = color; ctx.lineWidth = 3.3; ctx.stroke();
        for (const x of [-28, 24]) {
          const y = (x < 0 ? 6 : 9) + offset;
          block(x - 2, y - 2, 1, 7, 5, 4, charcoal);
          line('#e3d0ab', 1.8, [x + 5, y, 2], [x + 10, y, 2]);
        }
      });
      break;
    }
    case 'led':
    case 'rgb-led': {
      pins(item.kind === 'led' ? 2 : 4);
      const color = item.kind === 'led' ? lenses[item.color] : lenses.white;
      cylinder(4, 14, 4, steel);
      cylinder(8, 12.5, 16, color);
      const [x, y] = project([0, 0, 24]);
      ctx.beginPath();
      ctx.ellipse(x - 4, y - 2, 5.4, 2.4, -0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#fff9e1d1';
      ctx.fill();
      if (item.kind === 'rgb-led') {
        cylinder(24, 2.1, 0, ['#d26a5b', '#d26a5b', '#d26a5b'], -5, -1);
        cylinder(24, 2.1, 0, ['#559f86', '#559f86', '#559f86'], 1, -1);
        cylinder(24, 2.1, 0, ['#4a83a0', '#4a83a0', '#4a83a0'], 6, -1);
      }
      break;
    }
    case 'resistor': {
      const bands = item.ohms === 220 ? ['#ab574b', '#ab574b', '#77513d']
        : item.ohms === 330 ? ['#bc763f', '#bc763f', '#77513d']
          : ['#8b5741', '#35423a', item.ohms === 1000 ? '#ae574c' : '#bc763f'];
      axial('#eed09e', '#9e7a54', [...bands, '#b28f40'], 34, 12);
      break;
    }
    case 'diode': axial('#f1b472', '#a75f40', ['#393c35'], 24, 10); break;
    case 'capacitor':
      pins(2);
      if (item.kit === 'ceramic') {
        cylinder(6, 11, 9, ['#edb16b', '#c88249', '#9f573c']);
      } else {
        cylinder(6, 12, 20, blue);
        cylinder(26, 11.4, 0, steel);
        line('#a3b9ae', 2, [8, 9, 9], [8, 9, 25]);
        line('#788782', 1, [-4, 0, 26], [4, 0, 26]);
      }
      break;
    case 'pushbutton':
      pins(2);
      block(-12, -12, 4, 24, 24, 8, charcoal);
      cylinder(12, 8, 5, ['#db8964', '#b26149', '#934f3b']);
      break;
    case 'switch':
      pins(3);
      block(-19, -10, 4, 38, 20, 9, steel);
      block(-13, -5, 13, 26, 10, 1, charcoal);
      block(-9, -5, 14, 9, 10, 6, charcoal);
      break;
    case 'potentiometer':
      pins(3);
      cylinder(4, 17, 8, ['#bb9256', '#93754b', '#74573c']);
      cylinder(12, 8.5, 15, steel);
      line('#79877b', 1.8, [-5, 0, 27], [5, 0, 27]);
      break;
    case 'transistor':
      pins(3);
      cylinder(7, 10.5, 13, charcoal);
      topText(item.model ? '2222A' : '3904', 0, 0, 20);
      break;
    case 'sensor':
      pins(2);
      if (item.sensor === 'light') {
        cylinder(6, 13, 7, ['#ecd4a2', '#be9a6c', '#947957']);
        line('#a8593e', 1.8, [-6, -5, 13], [-6, 5, 13], [-2, 5, 13], [-2, -5, 13],
          [2, -5, 13], [2, 5, 13], [6, 5, 13], [6, -5, 13]);
      } else {
        cylinder(6, 10.5, 10, blue);
      }
      break;
    case 'timer': chip('NE555'); break;
    case 'op-amp': chip('LM358'); break;
    case 'regulator':
      pins(3);
      block(-14, -11, 8, 28, 20, 3, steel);
      block(-14, -4, 11, 28, 15, 7, charcoal);
      topText('7805', 0, 3, 18);
      break;
    case 'buzzer':
      pins(2);
      cylinder(4, 17, 13, charcoal);
      cylinder(17, item.drive === 'active' ? 3.1 : 5.1, 0, ['#242f2a', '#242f2a', '#242f2a']);
      if (item.drive === 'active') topText('+', 10, 3, 17);
      break;
    case 'lamp': {
      pins(2);
      cylinder(4, 10, 9, steel);
      const [x, y] = project([0, 0, 21]);
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 14, 0, 0, 2 * Math.PI);
      pigment('#f6d78a');
      ctx.beginPath();
      ctx.ellipse(x - 4, y - 5, 3.2, 4.3, 0.36, 0, 2 * Math.PI);
      pigment('#fff5cc', false);
      break;
    }
    case 'motor': {
      block(-22, -12, 3, 43, 23, 13, yellow);
      block(-25, -9, 5, 12, 17, 10, steel);
      const [x, y] = project([11, 16, 10]);
      ctx.beginPath(); ctx.ellipse(x, y, 11, 16, -0.42, 0, Math.PI * 2);
      pigment('#6e5a55');
      ctx.beginPath(); ctx.ellipse(x - 1, y, 6, 9, -0.42, 0, Math.PI * 2);
      pigment('#d4b88f');
      break;
    }
    case 'battery':
      if (item.pack === '9v') {
        block(-17, -11, 2, 33, 22, 14, ['#c68959', '#9a624c', '#754936']);
        block(-17, -11, 16, 33, 22, 3, charcoal);
        cylinder(19, 3.4, 2, steel, -9, 1);
        cylinder(19, 4.1, 2, steel, 7, 1);
        topText('9 V', 0, 0, 19);
      } else {
        block(-22, -15, 1, 44, 30, 6, charcoal);
        for (const y of [-13, 2]) {
          block(-19, y, 7, 38, 11, 7, ['#8eac8d', '#607f6b', '#496453']);
          block(14, y, 7, 5, 11, 7, steel);
          topText('AA', -4, y + 5, 14, '#253a32');
        }
      }
      break;
    case 'supply':
      block(-23, -15, 2, 46, 30, 20, steel);
      block(-18, 4, 15, 30, 12, 5, charcoal);
      line('#a6d4a1', 2, [-15, 12, 20], [-1, 12, 20]);
      cylinder(22, 5, 4, charcoal, 14, -4);
      break;
  }
}

export function createInventoryArt(item: InventoryItem): HTMLCanvasElement {
  const canvas = createFaceCanvas();
  canvas.className = 'inventory-art';
  canvas.width = 232;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const wide = item.kind === 'breadboard' || item.kind === 'jumper' || item.kind === 'resistor' || item.kind === 'diode';
  const zoom = wide ? 1.22 : 1.48;
  ctx.translate(58, 39);
  ctx.scale(zoom, zoom);
  ctx.translate(-58, wide ? -44 : -39);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paintItem(ctx, item);
  return canvas;
}
