import * as THREE from 'three';
import { Model, canvasTexture } from './model';
import { bronze, cedar, charcoal, lantern, tileRoof } from './streetscape';
import { painted } from './surfaces';

const styles = [
  { wall: 0xe5c5a0, roof: 0xb9604e, trim: 0x8b5140, sign: 'KOME', caption: 'RICE SHOP', color: '#923e35' },
  { wall: 0xb5c0ab, roof: 0x57746c, trim: 0x4b776c, sign: 'AOI', caption: 'GENERAL STORE', color: '#376660' },
  { wall: 0xd9ab9b, roof: 0x505c65, trim: 0x7f5247, sign: 'HANA', caption: 'FLOWERS', color: '#85554c' },
  { wall: 0xdaceba, roof: 0x766458, trim: 0x686f70, sign: 'SORA', caption: 'COFFEE', color: '#4a606b' },
  { wall: 0xb2bcb7, roof: 0x66777e, trim: 0x476365, sign: 'ITO', caption: 'TAILOR', color: '#4c666a' },
];
const signMaterials = new Map<number, THREE.MeshBasicMaterial>();

function signMaterial(index: number): THREE.MeshBasicMaterial {
  const cached = signMaterials.get(index);
  if (cached) return cached;
  const { sign, caption, color } = styles[index];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.fillStyle = color;
  context.fillRect(0, 0, 256, 64);
  context.strokeStyle = '#e8ca93';
  context.lineWidth = 1.4;
  context.strokeRect(5, 5, 246, 54);
  context.fillStyle = '#f5e0b7';
  context.textAlign = 'center';
  context.font = 'bold 32px Georgia';
  context.fillText(sign, 128, 35);
  context.font = 'bold 10px monospace';
  context.fillText(caption, 128, 50);
  for (const x of [29, 227]) {
    context.beginPath();
    context.arc(x, 32, 8, 0, Math.PI * 2);
    context.stroke();
    context.fillRect(x - 3, 31, 6, 2);
  }
  const material = new THREE.MeshBasicMaterial({ map: canvasTexture(canvas) });
  signMaterials.set(index, material);
  return material;
}

interface BuildingSite {
  x: number;
  z: number;
  width: number;
  depth: number;
  facing: number;
}

export function townhouse(model: Model, { x, z, width, depth, facing }: BuildingSite, random: () => number): void {
  const styleIndex = Math.floor(random() * styles.length);
  const { wall, roof, trim } = styles[styleIndex];
  const compact = width < 10;
  const storeys = compact ? 2 : 2 + Math.floor(random() * 3);
  const height = 0.27 + storeys * 2.43;
  const ground = 0.1;
  const flat = random() < 0.37;
  const shop = random() < 0.76;
  const siding = painted('timber');
  const windowGlass = painted('glass');
  model.box(wall, x, ground + height / 2, z, width, height, depth, undefined, painted('plaster'));
  model.box(trim, x, ground + 1.21, z, width + 0.035, 2.23, depth + 0.035, undefined, siding);
  model.box(0x776d62, x, 0.25, z, width + 0.12, 0.3, depth + 0.12);
  model.box(cedar, x, 2.48, z, width + 0.16, 0.18, depth + 0.16);
  if (flat) {
    model.box(charcoal, x, height + 0.16, z, width + 0.48, 0.35, depth + 0.48);
    model.box(0xb5aa91, x, height + 0.37, z, width + 0.19, 0.11, depth + 0.18, undefined, painted('granite'));
    for (const edge of [-1, 1]) {
      model.box(roof, x, height + 0.59, z + edge * depth / 2, width + 0.42, 0.53, 0.23);
      model.box(roof, x + edge * width / 2, height + 0.59, z, 0.23, 0.53, depth);
    }
    const annexX = x - width * 0.22;
    const annexZ = z + depth * 0.14;
    model.box(wall, annexX, height + 1.2, annexZ, width * 0.36, 1.58, depth * 0.29, undefined, siding);
    tileRoof(model, annexX, height + 1.94, annexZ, width * 0.39, depth * 0.33, roof, 0.28);
    model.box(0x676e61, x + width * 0.24, height + 0.87, z - depth * 0.22, 2.05, 0.87, 1.38);
    model.box(0xaaa28b, x + width * 0.24, height + 1.35, z - depth * 0.22, 2.19, 0.13, 1.54);
  } else {
    tileRoof(model, x, height + 0.15, z, width + 0.92, depth + 0.92, roof, 0.22 + random() * 0.13);
    model.box(charcoal, x, height - 0.01, z, width + 0.42, 0.22, depth + 0.42);
  }

  for (let face = 0; face < 4; face++) {
    const angle = face * Math.PI / 2;
    const acrossX = Math.round(Math.cos(angle));
    const acrossZ = -Math.round(Math.sin(angle));
    const frontX = -acrossZ;
    const frontZ = acrossX;
    const span = face % 2 ? depth : width;
    const outer = (face % 2 ? width : depth) / 2;
    const main = face === facing;
    const yaw: [number, number, number] = [0, angle, 0];
    const position = (u: number, y: number, offset: number): [number, number, number] =>
      [x + u * acrossX + (outer + offset) * frontX, y, z + u * acrossZ + (outer + offset) * frontZ];
    const piece = (color: number, u: number, y: number, offset: number, w: number, h: number, d: number,
      material?: THREE.Material) => model.part('box', color, position(u, y, offset), [w, h, d], yaw, true, material);
    const bays = compact ? 2 : main ? 4 : 3;
    for (let floor = 1; floor < storeys; floor++) {
      const y = 1.51 + floor * 2.37 + (main && floor === 1 ? 0.31 : 0);
      if (main || floor === storeys - 1) piece(trim, 0, y - 0.82, 0.067, span + 0.03, 0.11, 0.16);
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays - 0.5) * (span - 1.2);
        const w = Math.min(1.65, span / bays - 0.53);
        piece(trim, u, y, 0.056, w, 1.24, 0.13);
        piece(bay === floor % bays ? 0xc6a37b : 0x59838a, u, y, 0.132, w - 0.21, 1.01, 0.04, windowGlass);
        piece(charcoal, u, y + 0.12, 0.16, w - 0.18, 0.066, 0.064);
        if (main) piece(trim, u, y, 0.162, 0.067, 1.08, 0.066);
        piece(0xc5ac8d, u, y - 0.65, 0.17, w + 0.16, 0.11, 0.3);
      }
    }
    if (!main) {
      piece(trim, 0, 1.36, 0.06, span * 0.46, 0.97, 0.15);
      piece(0x648082, 0, 1.36, 0.148, span * 0.43, 0.78, 0.055, windowGlass);
      for (const u of [-0.145, 0, 0.145]) piece(charcoal, u * span, 1.36, 0.191, 0.07, 0.85, 0.07);
      continue;
    }
    for (const u of [-0.46, 0.46]) {
      piece(charcoal, u * span, 1.24, 0.097, 0.16, 2.34, 0.19);
    }
    piece(charcoal, 0, 1.22, 0.12, 1.62, 2.12, 0.23);
    piece(0x5e7e78, 0, 1.26, 0.25, 1.38, 1.88, 0.06, windowGlass);
    piece(0xaf8255, 0.49, 1.03, 0.311, 0.066, 0.24, 0.065);
    piece(0xb6a18a, 0, 0.176, 0.29, 1.79, 0.16, 0.36);
    for (const side of [-1, 1]) {
      const u = side * span * 0.25;
      piece(charcoal, u, 1.16, 0.11, span * 0.3, 1.59, 0.19);
      piece(shop ? 0xd4af86 : 0x729097, u, 1.17, 0.23, span * 0.28, 1.37, 0.06, windowGlass);
      piece(trim, u, 1.04, 0.28, span * 0.29, 0.076, 0.08);
      piece(trim, u, 1.16, 0.278, 0.079, 1.42, 0.072);
    }
    piece(charcoal, 0, 2.56, 0.5, span - 0.5, 0.17, 1.03);
    const awningWidth = span - 0.5;
    for (let index = 0; index < 12; index++) {
      const color = shop && index % 2 ? 0xe0c49c : roof;
      piece(color, (index - 5.5) * awningWidth / 12, 2.53, 1.035, awningWidth / 12 + 0.005, 0.26, 0.065);
    }
    piece(trim, 0, 3.11, 0.093, span * 0.68, 0.77, 0.22);
    if (shop) {
      model.part('panel', 0xffffff, position(0, 3.11, 0.205), [span * 0.65, 0.64, 1], yaw, false, signMaterial(styleIndex));
      for (const side of [-1, 1]) lantern(model, ...position(side * span * 0.37, 2.17, 0.52), 0.65, bronze);
    } else {
      piece(0xb89b78, 0, 3.11, 0.205, span * 0.64, 0.61, 0.04, siding);
    }
    const u = span * 0.465;
    model.beam(0x626c66, 0.055, position(u, 0.36, 0.1), position(u, height - 0.09, 0.1));
    if (storeys > 2) {
      const y = 5.79;
      piece(0x726d5d, -span * 0.3, y, 0.44, span * 0.29, 0.15, 0.89);
      piece(charcoal, -span * 0.3, y + 0.62, 0.86, span * 0.29, 0.076, 0.09);
      for (let index = 0; index < 7; index++) {
        piece(trim, span * (-0.43 + index * 0.043), y + 0.3, 0.86, 0.059, 0.58, 0.07);
      }
    }
  }
}
