import { breadboardLayouts, type BreadboardId } from './breadboard';
import { createFaceCanvas, drawBreadboardFace } from './breadboard-face';
import { partColors } from './inventory';
import { itemDimensions, type Dimensions, type ItemArt } from './item-dimensions';

type Point = readonly [x: number, depth: number, height: number];
type Paint = readonly [top: string, front: string, right: string];
type View = 'detail' | 'scale' | 'held';

const charcoal: Paint = ['#445552', '#283635', '#192625'];
const silver: Paint = ['#e2ece8', '#a8bab6', '#758c87'];
const copper: Paint = ['#d7a267', '#ae754e', '#814f38'];
const blue: Paint = ['#6997a7', '#3c6779', '#284d60'];
const white: Paint = ['#f9f3e3', '#ded6c4', '#b6b1a1'];
const yellow: Paint = ['#f1bd60', '#ca9038', '#a06b29'];
const ink = '#263733';
const axisX = 0.8660254;
const axisY = 0.5;
const viewWidth = 120;
const viewHeight = 88;
const comparisonScale = 0.25;
const boardFaces = new Map<BreadboardId, HTMLCanvasElement>();

function project([x, y, z]: Point): [number, number] {
  return [(x - y) * axisX, (x + y) * axisY - z];
}

function paintItem(ctx: CanvasRenderingContext2D, item: ItemArt, { width, depth, height }: Dimensions): void {
  function face(color: string, ...points: Point[]): void {
    ctx.beginPath();
    ctx.moveTo(...project(points[0]));
    for (const point of points.slice(1)) ctx.lineTo(...project(point));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function box(x: number, y: number, z: number, w: number, d: number, h: number, paint: Paint): void {
    const right = x + w, front = y + d, top = z + h;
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

  function cylinder(x: number, y: number, z: number, diameter: number, h: number, paint: Paint): void {
    const [cx, cy] = project([x, y, z]);
    const top = cy - h;
    const rx = Math.SQRT2 * axisX * diameter / 2;
    const ry = Math.SQRT2 * axisY * diameter / 2;
    if (h > 0) {
      ctx.beginPath();
      ctx.moveTo(cx - rx, top);
      ctx.lineTo(cx - rx, cy);
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(cx + rx, top);
      ctx.closePath();
      const side = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      side.addColorStop(0, paint[1]);
      side.addColorStop(0.35, paint[1]);
      side.addColorStop(1, paint[2]);
      ctx.fillStyle = side;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, top, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = paint[0];
    ctx.fill();
  }

  function textOnFace(text: string, x: number, y: number, z: number, fontSize: number, color: string): void {
    const [px, py] = project([x, y, z]);
    ctx.save();
    ctx.transform(axisX, axisY, -axisX, axisY, px, py);
    ctx.fillStyle = color;
    ctx.font = `700 ${fontSize}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function pins(count: number, spacing: number, feet = 3, from = 0): void {
    for (let index = 0; index < count; index++) {
      const x = (index - (count - 1) / 2) * spacing;
      line('#748783', 0.63, [x, 0, from], [x, 1, -feet]);
      line('#d7e6e0', 0.25, [x - 0.11, 0, from], [x - 0.11, 1, -feet]);
    }
  }

  function axial(color: string, shade: string, bands: readonly string[], lead: number, leadThickness: number): void {
    const [x, y] = project([0, 0, height / 2]);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(axisY, axisX));
    ctx.beginPath();
    ctx.moveTo(-width / 2 - lead, 0);
    ctx.lineTo(width / 2 + lead, 0);
    ctx.strokeStyle = '#879b96';
    ctx.lineWidth = leadThickness;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-width / 2, -depth / 2, width, depth, depth * 0.28);
    const body = ctx.createLinearGradient(0, -depth / 2, 0, depth / 2);
    body.addColorStop(0, color);
    body.addColorStop(0.36, color);
    body.addColorStop(1, shade);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.clip();
    const bandWidth = width * 0.085;
    const first = width * (bands.length === 1 ? 0.24 : -0.31);
    for (const [index, band] of bands.entries()) {
      ctx.fillStyle = band;
      ctx.fillRect(first + index * width * 0.19, -depth / 2, bandWidth, depth);
    }
    ctx.restore();
  }

  switch (item.kind) {
    case 'table': {
      const thickness = 93;
      for (const x of [-width / 2 + 195, width / 2 - 195]) {
        for (const y of [-depth / 2 + 155, depth / 2 - 155]) {
          box(x - 47.5, y - 47.5, 0, 95, 95, height - thickness, charcoal);
        }
      }
      box(-width / 2, -depth / 2, height - thickness, width, depth, thickness, copper);
      break;
    }
    case 'mat':
      box(-width / 2, -depth / 2, 0, width, depth, height, ['#34675e', '#2c524c', '#24413a']);
      for (let x = -width / 2 + 40; x < width / 2; x += 40) {
        line('#80a998', 2.8, [x, -depth / 2 + 40, height], [x, depth / 2 - 40, height]);
      }
      for (let y = -depth / 2 + 40; y < depth / 2; y += 40) {
        line('#80a998', 2.8, [-width / 2 + 40, y, height], [width / 2 - 40, y, height]);
      }
      for (const inset of [12, 23]) {
        for (const side of [-1, 1]) {
          const y = side * (depth / 2 - inset);
          line('#bde3cc', 5, [-width / 2, y, height], [width / 2, y, height]);
        }
      }
      break;
    case 'breadboard': {
      box(-width / 2, -depth / 2, 0, width, depth, height, white);
      let bitmap = boardFaces.get(item.model);
      if (!bitmap) {
        const layout = breadboardLayouts[item.model];
        bitmap = createFaceCanvas();
        bitmap.width = layout.face.width * 2;
        bitmap.height = layout.face.height * 2;
        const faceContext = bitmap.getContext('2d')!;
        faceContext.scale(2, 2);
        drawBreadboardFace(faceContext, layout);
        boardFaces.set(item.model, bitmap);
      }
      const [x, y] = project([-width / 2, -depth / 2, height]);
      ctx.save();
      ctx.transform(axisX, axisY, -axisX, axisY, x, y);
      ctx.drawImage(bitmap, 0, 0, width, depth);
      ctx.restore();
      break;
    }
    case 'jumper': {
      const colors = item.dupont ? ['#446956', '#be503b', '#ed9d4d'] : [partColors[item.color].hex];
      const radius = (width - (item.dupont ? 26 : 11)) / Math.PI;
      colors.forEach((color, index) => {
        const r = radius + (index - (colors.length - 1) / 2) * 2.4;
        const points: Point[] = Array.from({ length: 41 }, (_, step) => {
          const angle = Math.PI * step / 40;
          return [r * Math.cos(angle), r * (0.4 - Math.sin(angle)), 1];
        });
        line(ink, 1.8, ...points);
        line(color, 1.3, ...points);
        for (const x of [-r, r]) {
          if (item.dupont) box(x - 1.25, r * 0.4, 0, 2.5, 10, 2.5, charcoal);
          line('#aec0b9', 0.75, [x, r * 0.4 + (item.dupont ? 10 : 0), 1],
            [x, r * 0.4 + (item.dupont ? 13 : 5.5), 1]);
        }
      });
      break;
    }
    case 'led':
    case 'rgb-led': {
      pins(item.kind === 'led' ? 2 : 4, item.kind === 'led' ? 2.54 : 1.27);
      const color = item.kind === 'led' ? partColors[item.color].hex : '#c8d4d2';
      const lens: Paint = [color, color, ink];
      cylinder(0, 0, 0, width, 1, lens);
      cylinder(0, 0, 1, 5, height - 2.45, lens);
      cylinder(0, 0, height - 1.45, 4.4, 0.75, lens);
      const [x, y] = project([-0.65, 0.35, height - 0.52]);
      ctx.beginPath();
      ctx.ellipse(x, y, 1.35, 0.62, -0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#fff8ebc4';
      ctx.fill();
      if (item.kind === 'rgb-led') {
        for (const [dx, flash] of [[-1, '#df7166'], [0, '#6aa894'], [1, '#608cbe']] as const) {
          cylinder(dx, -0.2, height - 0.52, 0.59, 0, [flash, flash, flash]);
        }
      }
      break;
    }
    case 'resistor': {
      const bands = item.ohms === 220 ? ['#a43f35', '#a43f35', '#673d30']
        : item.ohms === 330 ? ['#d27537', '#d27537', '#673d30']
          : ['#673d30', '#2d3532', item.ohms === 1000 ? '#a43f35' : '#d27537'];
      axial('#efd4a5', '#b2875d', [...bands, '#ad883a'], 4, 0.6);
      break;
    }
    case 'diode':
      if (item.model) axial('#596560', '#1e2927', ['#d8e2db'], 4.5, 0.65);
      else axial('#f6b471', '#b95c38', ['#353f3c'], 4.5, 0.56);
      break;
    case 'capacitor':
    case 'sensor': {
      pins(2, item.kind === 'sensor' ? 2.54 : Math.min(5, width / 2));
      if (item.kind === 'capacitor' && item.kit !== 'ceramic') {
        cylinder(0, 0, 0, width, height, blue);
        cylinder(0, 0, height, width * 0.91, 0, silver);
        line('#c4d8db', width * 0.11, [width * 0.33, width * 0.35, height * 0.12],
          [width * 0.33, width * 0.35, height * 0.92]);
        line('#819a96', 0.22, [-width * 0.21, 0, height], [width * 0.21, 0, height]);
      } else if (item.kind === 'sensor' && item.sensor === 'light') {
        cylinder(0, 0, 0, width, height, copper);
        const d = width * 0.24;
        line('#8f3828', 0.32, [-d, -d, height], [-d, d, height], [-d / 3, d, height],
          [-d / 3, -d, height], [d / 3, -d, height], [d / 3, d, height], [d, d, height], [d, -d, height]);
      } else {
        const paint = item.kind === 'capacitor' ? copper : blue;
        const [x, y] = project([0, depth / 2, height / 2]);
        ctx.save();
        ctx.transform(axisX, axisY, 0, -1, x, y);
        ctx.beginPath();
        ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2);
        const finish = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
        finish.addColorStop(0, paint[2]);
        finish.addColorStop(1, paint[0]);
        ctx.fillStyle = finish;
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'pushbutton':
      pins(2, 4.5, 2.5);
      box(-width / 2, -depth / 2, 0, width, depth, height - 1.4, charcoal);
      cylinder(0, 0, height - 1.4, 3.4, 1.4, ['#e48a68', '#c16b51', '#8d493e']);
      break;
    case 'switch':
      pins(3, 2.54);
      box(-width / 2, -depth / 2, 0, width, depth, height - 2.2, silver);
      box(-2.9, -1.4, height - 2.2, 5.8, 2.8, 0.14, charcoal);
      box(-2.5, -1.1, height - 2.2, 2.6, 2.2, 2.2, charcoal);
      break;
    case 'potentiometer':
      pins(3, 2.54);
      cylinder(0, 0, 0, width, 5, copper);
      cylinder(0, 0, 5, 6, height - 5, silver);
      line('#667f79', 0.65, [-2.2, 0, height], [2.2, 0, height]);
      break;
    case 'transistor': {
      pins(3, 1.27, 4);
      cylinder(0, 0, 0, width, height, charcoal);
      face(charcoal[1], [-width * 0.42, depth / 2, 0], [width * 0.42, depth / 2, 0],
        [width * 0.42, depth / 2, height], [-width * 0.42, depth / 2, height]);
      textOnFace(item.model ? '2222' : '3904', 0, 0, height, 1.15, '#d2deda');
      break;
    }
    case 'timer':
    case 'op-amp': {
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 2.54;
        for (const side of [-1, 1]) {
          line('#b6c5c1', 0.52, [x, side * depth / 2, 1.4], [x, side * 4, 0.45], [x, side * 4, -2.5]);
        }
      }
      box(-width / 2, -depth / 2, 0, width, depth, height, charcoal);
      cylinder(-3.5, -1.6, height, 0.85, 0, ['#172524', '#172524', '#172524']);
      textOnFace(item.kind === 'timer' ? 'NE555' : 'LM358', 0, 0, height, 1.75, '#ecf3e8');
      break;
    }
    case 'mosfet':
    case 'regulator':
      for (const x of [-2.54, 0, 2.54]) line('#a6bcb7', 0.77, [x, depth / 2, 1.3], [x, depth / 2 + 5, 1.3]);
      box(-width / 2, -depth / 2, 0, width, depth, 1.4, silver);
      box(-width / 2, -depth / 2 + 5, 1.4, width, depth - 5, height - 1.4, charcoal);
      cylinder(0, -depth / 2 + 2.45, 1.4, 3.35, 0, ['#667c76', '#667c76', '#667c76']);
      textOnFace(item.kind === 'mosfet' ? 'FQP' : '7805', 0, 2, height, 2.25, '#e3eee9');
      break;
    case 'relay':
      for (const x of [-width * 0.37, width * 0.37]) {
        for (const y of [-depth * 0.31, depth * 0.31]) line('#a5bab4', 0.75, [x, y, 0], [x, y, -3]);
      }
      line('#a5bab4', 0.75, [0, 0, 0], [0, 0, -3]);
      box(-width / 2, -depth / 2, 0, width, depth, height, ['#79a2cb', '#496f9c', '#35567e']);
      textOnFace('5 V', 0, 1, height, 4.5, '#edf5ee');
      line('#a7c5dc', 0.45, [-6.6, -4.5, height], [6.6, -4.5, height]);
      break;
    case 'buzzer':
      pins(2, 5, 3);
      cylinder(0, 0, 0, width, height, charcoal);
      cylinder(0, 0, height, item.drive === 'active' ? 2.1 : 3.6, 0, ['#182425', '#182425', '#182425']);
      if (item.drive === 'active') textOnFace('+', -3.7, 0.5, height, 2, '#c9dfcf');
      break;
    case 'lamp':
      pins(2, 3.5, 4);
      cylinder(0, 0, 0, 7.5, 6, silver);
      cylinder(0, 0, 6, width, height - 8, ['#ffe1a2', '#e0bb78', '#aa7950']);
      cylinder(0, 0, height - 2, width * 0.82, 1, ['#fff1ca', '#e7bf7d', '#d2a164']);
      textOnFace(`${item.volts}V`, 0, 0, height - 1, 2.1, '#654730');
      break;
    case 'soil-sensor': {
      const resistive = item.technology === 'resistive';
      const pcb: Paint = resistive ? ['#679179', '#406654', '#294839'] : charcoal;
      if (resistive) {
        for (const y of [-depth / 2, depth / 2 - 6]) {
          box(-width / 2, y, 0, width - 13, 6, 1.6, pcb);
          line('#dbb477', 2, [-width / 2 + 4, y + 3, 1.6], [width / 2 - 14, y + 3, 1.6]);
        }
        box(width / 2 - 13, -depth / 2, 0, 13, depth, 1.6, pcb);
      } else {
        box(-width / 2, -depth / 2, 0, width, depth, 1.6, pcb);
        line('#88a3a0', 0.75, [-width / 2 + 5, -depth * 0.36, 1.6], [width * 0.21, -depth * 0.36, 1.6],
          [width * 0.21, depth * 0.36, 1.6], [-width / 2 + 5, depth * 0.36, 1.6]);
      }
      box(width / 2 - 8, -4.3, 1.6, 7, 8.6, height - 1.6, white);
      break;
    }
    case 'pump':
      for (const [dx, color] of [[-1.4, '#ab5546'], [1.4, '#3e504b']] as const) {
        line(color, 1.2, [-width / 2 + 5 + dx, 3, 7], [-width / 2 - 4 + dx, 9, 1], [-width / 2 - 9 + dx, 13, 0]);
      }
      box(-width / 2, -depth / 2, 0, width, depth, height - 7, ['#cbdad5', '#a3b8b6', '#789293']);
      cylinder(width * 0.26, -1, height - 7, 8, 7, blue);
      cylinder(width * 0.26, -1, height, 5, 0, charcoal);
      textOnFace('5 V', -7, 0, height - 7, 5.5, '#3b5754');
      break;
    case 'motor': {
      const radius = height / 2;
      box(-width / 2, -depth / 2, radius - 10, width - 12, 22, 20, yellow);
      box(-width / 2, -depth / 2 + 1, radius - 7, 18, 18, 14, silver);
      const [x, y] = project([width / 2 - radius, depth / 2, radius]);
      ctx.save();
      ctx.transform(axisX, axisY, 0, -1, x, y);
      for (const [ratio, color] of [[1, '#222d2b'], [0.72, '#dddac3'], [0.27, '#889991']] as const) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * ratio, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'battery':
      if (item.pack === '9v') {
        box(-width / 2, -depth / 2, 0, width, depth, height, copper);
        box(width / 2 - 6, -depth / 2, 0, 6, depth, height, charcoal);
        for (const [y, color] of [[6.35, '#b54d40'], [-6.35, '#252e2d']] as const) {
          cylinder(width / 2 - 5, y, height, 4.4, 1.2, [color, color, ink]);
        }
        textOnFace('NiMH', -3, 0, height, 7, '#fff3d8');
      } else {
        box(-width / 2, -depth / 2, 0, width, depth, 4, charcoal);
        for (const y of [-7.3, 7.3]) {
          box(-width / 2 + 3, y - 6.9, 2.3, 50.5, 13.8, height - 2.3, ['#9fbea3', '#73957d', '#59796a']);
          box(width / 2 - 10, y - 6.9, 2.3, 5, 13.8, height - 2.3, silver);
          textOnFace('AA', -4, y, height, 6.9, '#304842');
        }
      }
      break;
    case 'supply': {
      const front = depth / 2 + 0.5;
      box(-width / 2, -depth / 2, 0, width, depth, height, silver);
      face('#344843', [-99, front, 7], [99, front, 7], [99, front, 95], [-99, front, 95]);
      face('#192d29', [-92, front + 0.5, 36], [28, front + 0.5, 36], [28, front + 0.5, 84], [-92, front + 0.5, 84]);
      line('#ace6bc', 4, [-82, front + 0.6, 70], [-27, front + 0.6, 70]);
      line('#74ad90', 3, [-82, front + 0.6, 55], [-46, front + 0.6, 55]);
      for (const [x, z, radius, color] of [[61, 73, 14, '#172823'],
        [35, 26, 7, '#bd4e44'], [77, 26, 7, '#172823']] as const) {
        const [px, py] = project([x, front + 3, z]);
        ctx.save();
        ctx.transform(axisX, axisY, 0, -1, px, py);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
      }
      for (let x = 48; x <= 88; x += 8) line('#637e76', 2, [x, -50, height], [x, -11, height]);
      break;
    }
  }
}

export function createInventoryArt(item: ItemArt, view: View = 'detail'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const density = view === 'held' ? 6 : 3;
  canvas.className = 'inventory-art';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = viewWidth * density;
  canvas.height = viewHeight * density;
  drawInventoryArt(canvas, item, view);
  return canvas;
}

export function drawInventoryArt(canvas: HTMLCanvasElement, item: ItemArt, view: View = 'detail'): void {
  const ctx = canvas.getContext('2d')!;
  const size = itemDimensions(item);
  const { width, depth, height } = size;
  // Frame the whole object, including the visible leads outside its package.
  const horizontal = item.kind === 'jumper' ? width * 0.73
    : item.kind === 'resistor' || item.kind === 'diode' ? width + 10
      : width + (item.kind === 'pump' ? 12 : 0);
  const frontToBack = item.kind === 'jumper' ? width * 0.41
    : depth + (item.kind === 'mosfet' || item.kind === 'regulator' ? 10 : item.kind === 'timer' || item.kind === 'op-amp' ? 3 : 0);
  const below = height < 22 && item.kind !== 'supply' ? 5 : 0;
  const breadth = (horizontal + frontToBack) * axisX;
  const elevation = (horizontal + frontToBack) * axisY + height + below;
  const fit = Math.min((viewWidth - 15) / breadth, (viewHeight - 14) / elevation);
  const heldScale = 0.44 + 1.9 / (1 + Math.max(width, depth, height) / 18);
  const scale = view === 'scale' ? comparisonScale : view === 'held' ? Math.min(fit, heldScale) : fit;
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / viewWidth, canvas.height / viewHeight);
  ctx.translate(viewWidth / 2, (viewHeight + (height - below) * scale) / 2);
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paintItem(ctx, item, size);
}
