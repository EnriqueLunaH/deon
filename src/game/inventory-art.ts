import { breadboardLayouts } from './breadboard';
import { createFaceCanvas, drawBreadboardFace } from './breadboard-face';
import type { Furniture } from './furniture';
import { partColors, type InventoryItem } from './inventory';
import { matSize } from './worktable';

type Point = readonly [x: number, y: number, z: number];
type Paint = readonly [top: string, left: string, right: string];
type ItemArt = InventoryItem | { kind: Furniture };

const charcoal: Paint = ['#535c54', '#333d39', '#242e2c'];
const steel: Paint = ['#cfd6cb', '#9aa99d', '#7d9086'];
const blue: Paint = ['#65888d', '#446b75', '#345762'];
const yellow: Paint = ['#f0c66c', '#ca994e', '#a77739'];

const angleX = 0.86;
const angleY = 0.45;
const centerX = 58;
const centerY = 47;

function project([x, y, z]: Point): [number, number] {
  return [centerX + (x - y) * angleX, centerY + (x + y) * angleY - z];
}

function paintItem(ctx: CanvasRenderingContext2D, item: ItemArt): void {
  function face(color: string, ...points: Point[]): void {
    ctx.beginPath();
    ctx.moveTo(...project(points[0]));
    for (const point of points.slice(1)) ctx.lineTo(...project(point));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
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
    const side = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy);
    side.addColorStop(0, paint[1]);
    side.addColorStop(0.55, paint[1]);
    side.addColorStop(1, paint[2]);
    ctx.fillStyle = side;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, top, radius, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = paint[0];
    ctx.fill();
  }

  function pins(count: number, z = 7, depth = 9): void {
    for (let index = 0; index < count; index++) {
      const x = (index - (count - 1) / 2) * 6;
      line('#8d9d94', 2.8, [x, 1, z], [x, depth, 1], [x, depth + 5, 1]);
      line('#dfe2d1', 1, [x, 1, z + 0.6], [x, depth, 1.5], [x, depth + 5, 1.5]);
    }
  }

  function topText(text: string, x: number, y: number, z: number, color = '#e7e7cf'): void {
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
    ctx.strokeStyle = '#9ba79c';
    ctx.beginPath();
    ctx.moveTo(-33, 0);
    ctx.lineTo(33, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-length / 2, -diameter / 2, length, diameter, diameter * 0.36);
    ctx.save();
    ctx.clip();
    const body = ctx.createLinearGradient(0, -diameter / 2, 0, diameter / 2);
    body.addColorStop(0, color);
    body.addColorStop(0.46, color);
    body.addColorStop(1, shade);
    ctx.fillStyle = body;
    ctx.fillRect(-length / 2, -diameter / 2, length, diameter);
    const firstBand = bands.length === 1 ? length * 0.24 : -length * 0.3;
    bands.forEach((band, index) => {
      ctx.fillStyle = band;
      ctx.fillRect(firstBand + index * length * 0.19, -diameter / 2, 2.9, diameter);
    });
    ctx.restore();
    ctx.restore();
  }

  function chip(label: string): void {
    for (const side of [-1, 1]) {
      for (const x of [-14, -5, 4, 13]) {
        line('#949e90', 3, [x, side * 8, 7], [x, side * 15, 1]);
        line('#d8dfd1', 1, [x, side * 8, 7.5], [x, side * 15, 1.5]);
      }
    }
    block(-21, -10, 4, 42, 20, 8, charcoal);
    cylinder(12, 2.2, 0, ['#303b34', '#303b34', '#303b34'], -16, -5);
    topText(label, 4, 0, 12);
  }

  function boardPreview(): void {
    if (item.kind !== 'breadboard') return;
    const layout = breadboardLayouts[item.model];
    const width = item.model === '400' ? 55 : 76;
    const depth = width * layout.face.height / layout.face.width;
    block(-width / 2, -depth / 2, 0, width, depth, 5, ['#f4edda', '#d5cdb8', '#a49e8c']);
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

  const shadow = ctx.createRadialGradient(centerX, 0, 4, centerX, 0, 40);
  shadow.addColorStop(0, '#443d2a55');
  shadow.addColorStop(1, '#443d2a00');
  ctx.save();
  ctx.translate(0, 54);
  ctx.scale(1, 0.34);
  ctx.fillStyle = shadow;
  ctx.fillRect(12, -42, 92, 84);
  ctx.restore();

  switch (item.kind) {
    case 'table': {
      const metal: Paint = ['#537972', '#34534e', '#293e39'];
      const cedar: Paint = ['#bc845b', '#925f45', '#724b38'];
      for (const x of [-26, 22]) {
        for (const y of [-10, 8]) block(x, y, 0, 4, 4, 19, metal);
      }
      block(-29, -13, 19, 58, 28, 4, cedar);
      block(-4, -2, 23, 8, 3, 1.5, ['#ede9db', '#bbb9a8', '#a59e8d']);
      block(7, -2, 23, 3, 3, 2.8, charcoal);
      break;
    }
    case 'mat': {
      const halfWidth = 13 * matSize.width / matSize.depth;
      block(-halfWidth, -13, 0, 2 * halfWidth, 26, 1.1, ['#34675e', '#2c524c', '#24413a']);
      const gridEdge = Math.floor((halfWidth - 2) / 5) * 5;
      for (let x = -gridEdge; x <= gridEdge; x += 5) line('#588074', 0.55, [x, -11, 1.2], [x, 11, 1.2]);
      for (const y of [-11, -9, -5, 0, 5, 9, 11]) {
        line(Math.abs(y) >= 9 ? '#9ebeb0' : '#588074', Math.abs(y) >= 9 ? 0.9 : 0.55,
          [-halfWidth + 2, y, 1.2], [halfWidth - 2, y, 1.2]);
      }
      break;
    }
    case 'breadboard': boardPreview(); break;
    case 'jumper': {
      const colors = item.dupont ? ['#486a59', '#b14d3c', '#d9a052'] : [partColors[item.color].hex];
      colors.forEach((color, index) => {
        const offset = index * 4 - (colors.length - 1) * 2;
        const [ax, ay] = project([-25, 6 + offset, 2]);
        const [bx, by] = project([24, 9 + offset, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.bezierCurveTo(ax - 2, ay - 41, bx + 12, by - 50, bx, by);
        ctx.strokeStyle = '#38453c'; ctx.lineWidth = 5.2; ctx.stroke();
        ctx.strokeStyle = color; ctx.lineWidth = 3.3; ctx.stroke();
        for (const x of [-28, 24]) {
          const y = (x < 0 ? 6 : 9) + offset;
          block(x - 2, y - 2, 1, 7, 5, 4, charcoal);
          line('#c4cbb9', 1.8, [x + 5, y, 2], [x + 10, y, 2]);
        }
      });
      break;
    }
    case 'led':
    case 'rgb-led': {
      pins(item.kind === 'led' ? 2 : 4);
      const color = item.kind === 'led' ? partColors[item.color].hex : '#d7dbc9';
      cylinder(4, 14, 4, ['#b0bac0', '#748480', '#566560']);
      cylinder(8, 12.5, 16, [color, color, '#4a5b55']);
      const [x, y] = project([0, 0, 24]);
      ctx.beginPath();
      ctx.ellipse(x - 4, y - 2, 5.4, 2.4, -0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#fff8ddad';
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
    case 'diode':
      if (item.model) axial('#5b625b', '#262c29', ['#ccd3c9'], 32, 14);
      else axial('#f1b472', '#a75f40', ['#393c35'], 24, 10);
      break;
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
    case 'mosfet':
      pins(3, 7, 16);
      block(-15, -18, 7, 30, 32, 4, steel);
      cylinder(11, 3.8, 0, ['#61706b', '#61706b', '#61706b'], 0, -12);
      block(-15, -6, 11, 30, 20, 7, charcoal);
      topText('FQP', 0, 4, 18);
      break;
    case 'relay':
      pins(5, 7, 22);
      block(-20, -16, 6, 40, 32, 23, ['#719cc6', '#496f9c', '#35547d']);
      line('#a4c4da', 1, [-15, -11, 29], [14, -11, 29]);
      topText('5 V', 0, 2, 29);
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
    case 'soil-sensor': {
      pins(3, 5, 12);
      if (item.technology === 'resistive') {
        const green: Paint = ['#5d846b', '#416352', '#304c41'];
        block(-10, -27, 3, 6, 31, 3, green);
        block(4, -27, 3, 6, 31, 3, green);
        for (const x of [-7, 7]) line('#debb78', 2.5, [x, -23, 6.2], [x, -3, 6.2]);
        block(-10, -4, 3, 20, 9, 3, green);
      } else {
        block(-8, -31, 3, 16, 36, 4, charcoal);
        line('#829594', 1.2, [-4, -28, 7.2], [-4, -9, 7.2], [4, -9, 7.2], [4, -28, 7.2]);
        block(-6, -2, 7, 12, 5, 2, blue);
      }
      break;
    }
    case 'pump':
      line('#b16c52', 2.4, [-5, 6, 9], [-14, 19, 2], [-23, 21, 2]);
      line('#4a5654', 2.4, [2, 7, 9], [-7, 24, 2], [-16, 26, 2]);
      block(-18, -13, 3, 36, 26, 17, ['#c5cfca', '#a1afad', '#778c8d']);
      cylinder(20, 7.5, 10, steel, 9, -3);
      cylinder(30, 4.1, 0, charcoal, 9, -3);
      topText('5 V', -8, 1, 20);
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
      const glow = ctx.createRadialGradient(x - 5, y - 6, 1, x, y, 15);
      glow.addColorStop(0, '#fff8d7');
      glow.addColorStop(0.65, '#eac780');
      glow.addColorStop(1, '#b88b53');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 14, 0, 0, 2 * Math.PI);
      ctx.fill();
      break;
    }
    case 'motor': {
      block(-22, -12, 3, 43, 23, 13, yellow);
      block(-25, -9, 5, 12, 17, 10, steel);
      const [x, y] = project([11, 16, 10]);
      ctx.beginPath(); ctx.ellipse(x, y, 11, 16, -0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#303831'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - 1, y, 6, 9, -0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#b2a77e'; ctx.fill();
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

export function createInventoryArt(item: ItemArt): HTMLCanvasElement {
  const canvas = createFaceCanvas();
  canvas.className = 'inventory-art';
  canvas.width = 232;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paintItem(ctx, item);
  return canvas;
}
