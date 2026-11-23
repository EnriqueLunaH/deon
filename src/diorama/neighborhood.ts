import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model, canvasTexture, seededRandom } from './model';

const ink = 0x263c3f;
const iron = 0x424e50;
const wood = 0x784536;
const trim = 0xf4dfae;
const glass = 0x3e6465;
const warmGlass = 0xd79860;
const clay = 0xb7533f;
const darkClay = 0x8b3d34;
const teal = 0x3c7771;
const sand = 0xc8ad88;
const leaves = [0x446044, 0x6a824b, 0x8c9c59];

export const streetSize = { width: 22, depth: 19, metersPerUnit: 5 };

interface Shop {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  masonry: number;
  accent: number;
  tiles: number;
  name: string;
  caption: string;
}

const shops: Shop[] = [
  { x: -5.6, z: -0.85, width: 5, depth: 4.75, height: 5.6, masonry: 0xe1be92, accent: teal, tiles: 0x547b72, name: 'MOON MARKET', caption: 'FRESH PRODUCE' },
  { x: -0.33, z: -0.82, width: 4.85, depth: 5.15, height: 7.65, masonry: 0xefd4a0, accent: clay, tiles: clay, name: 'LANTERN TEA', caption: 'TEA & SMALL PLATES' },
  { x: 4.32, z: -1.15, width: 4.1, depth: 4.7, height: 5.03, masonry: 0xd0977c, accent: teal, tiles: darkClay, name: 'NAMI RECORDS', caption: 'VINYL · TAPES' },
];

function sign(parent: THREE.Group, title: string, subtitle: string, position: [number, number, number],
  width: number, height: number, background: string, foreground: string, rotation = 0): void {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(canvas.width * height / width);
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = foreground;
  context.lineWidth = 2;
  context.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);
  context.fillStyle = foreground;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `bold ${Math.round(canvas.height * (subtitle ? 0.39 : 0.51))}px Georgia`;
  context.fillText(title, 256, canvas.height * (subtitle ? 0.43 : 0.53), 460);
  if (subtitle) {
    context.font = `bold ${Math.round(canvas.height * 0.16)}px monospace`;
    context.fillText(subtitle, 256, canvas.height * 0.76, 450);
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: canvasTexture(canvas), side: THREE.DoubleSide }));
  board.position.set(...position);
  board.rotation.y = rotation;
  parent.add(board);
}

function tree(model: Model, x: number, y: number, z: number, scale: number, pink = false): void {
  model.beam(wood, 0.1 * scale, [x, y, z], [x + 0.1 * scale, y + 1.5 * scale, z]);
  const colors = pink ? [0x9d594c, 0xd38479, 0xe6a99a] : leaves;
  const crowns = [[0, 1.75, 0], [-0.48, 1.4, 0.18], [0.46, 1.56, -0.09], [0.1, 2.12, -0.11], [0.17, 1.52, 0.39]];
  crowns.forEach(([offsetX, offsetY, offsetZ], index) => {
    const size = (index === 0 ? 1.6 : 1.06) * scale;
    model.part('leaf', colors[index % colors.length],
      [x + offsetX * scale, y + offsetY * scale, z + offsetZ * scale], [size, size * 0.92, size]);
  });
}

function planter(model: Model, x: number, y: number, z: number, length: number): void {
  model.box(wood, x, y + 0.12, z, length, 0.24, 0.48);
  model.box(0x473b2d, x, y + 0.25, z, length - 0.08, 0.07, 0.4);
  const count = Math.ceil(length / 0.31);
  for (let index = 0; index < count; index++) {
    const offset = ((index + 0.5) / count - 0.5) * length;
    model.part('leaf', leaves[index % leaves.length], [x + offset, y + 0.39, z], [0.45, 0.43, 0.43]);
  }
}

function shade(parent: THREE.Group): void {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 19, 64, 64, 63);
  gradient.addColorStop(0, 'rgba(31, 56, 48, 0.28)');
  gradient.addColorStop(0.58, 'rgba(31, 56, 48, 0.15)');
  gradient.addColorStop(1, 'rgba(31, 56, 48, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(44, 36),
    new THREE.MeshBasicMaterial({ map: canvasTexture(canvas), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(1, -0.96, 1.1);
  parent.add(shadow);
}

function storefront(parent: THREE.Group, model: Model, shop: Shop): void {
  const { x, z, width, depth, height, masonry, accent, tiles, name, caption } = shop;
  const front = z + depth / 2;
  const side = x + width / 2;
  const ground = 0.19;
  model.box(ink, x, ground + 0.13, z, width + 0.08, 0.26, depth + 0.1);
  model.box(masonry, x, ground + height / 2, z, width, height, depth);
  model.box(wood, x, 2.12, z, width + 0.12, 0.15, depth + 0.13);
  model.box(0xe9cd9e, x, height - 0.12, z, width + 0.23, 0.18, depth + 0.22);

  // Deep storefront frames, divided panes and little interior display blocks.
  const count = 3;
  const bay = (width - 0.42) / count;
  for (let index = 0; index < count; index++) {
    const center = x + (index - 1) * bay;
    model.box(wood, center, 1.04, front + 0.045, bay - 0.07, 1.66, 0.13);
    model.box(index === 1 ? glass : warmGlass, center, 1.05, front + 0.12, bay - 0.28, 1.43, 0.035);
    model.box(ink, center, 1.07, front + 0.16, 0.07, 1.43, 0.06);
    model.box(ink, center, 0.88, front + 0.17, bay - 0.25, 0.07, 0.08);
    model.box(accent, center, 0.42, front + 0.17, bay - 0.24, 0.19, 0.08);
  }
  model.box(iron, side + 0.04, 1.15, z + 0.25, 0.14, 1.46, depth - 0.75);
  model.box(glass, side + 0.12, 1.21, z + 0.25, 0.05, 1.12, depth - 1.03);
  for (let index = -1; index <= 1; index++) {
    model.box(wood, side + 0.16, 1.22, z + index * 0.85, 0.08, 1.19, 0.065);
  }

  model.box(ink, x, 2.63, front + 0.11, width - 0.35, 0.57, 0.18);
  sign(parent, name, caption, [x, 2.63, front + 0.211], width - 0.52, 0.47,
    accent === clay ? '#913a2c' : '#2c5753', '#ffedc4');

  // Canvas awning, with lighter alternating strips along the dropped valance.
  const stripes = 12;
  for (let index = 0; index < stripes; index++) {
    const stripeWidth = (width - 0.14) / stripes;
    const center = x + (index + 0.5 - stripes / 2) * stripeWidth;
    const color = index % 2 === 0 ? accent : trim;
    model.box(color, center, 2.07, front + 0.45, stripeWidth + 0.005, 0.095, 0.88, [0.23, 0, 0]);
    model.box(color, center, 1.91, front + 0.88, stripeWidth + 0.005, 0.17, 0.06);
  }

  for (let floor = 3.5; floor + 0.56 < height; floor += 1.52) {
    model.box(wood, x, floor - 0.54, front + 0.045, width + 0.05, 0.11, 0.18);
    for (let index = 0; index < count; index++) {
      const center = x + (index - 1) * bay;
      model.box(wood, center, floor, front + 0.044, bay * 0.69, 0.97, 0.15);
      model.box(index % 2 === 0 ? glass : warmGlass, center, floor, front + 0.125, bay * 0.55, 0.76, 0.05);
      model.box(wood, center, floor, front + 0.16, 0.049, 0.8, 0.07);
    }
    for (let index = -1; index <= 1; index++) {
      const span = depth / 4;
      model.box(wood, side + 0.035, floor, z + index * span, 0.14, 0.97, span * 0.68);
      model.box(glass, side + 0.12, floor, z + index * span, 0.05, 0.76, span * 0.51);
      model.box(wood, side + 0.154, floor, z + index * span, 0.06, 0.78, 0.047);
    }
  }
  const downspoutX = side - 0.16;
  model.beam(iron, 0.046, [downspoutX, 0.31, front + 0.076], [downspoutX, height + 0.12, front + 0.076]);
  model.box(iron, side + 0.17, height - 1.15, z - 1.34, 0.42, 0.48, 0.68);
  for (let index = 0; index < 5; index++) {
    model.box(sand, side + 0.39, height - 1.3 + index * 0.071, z - 1.34, 0.031, 0.022, 0.52);
  }

  if (name === 'MOON MARKET') {
    model.box(iron, x, height + 0.18, z, width + 0.35, 0.28, depth + 0.35);
    model.box(sand, x, height + 0.35, z, width, 0.18, depth);
    planter(model, x, height + 0.46, front - 0.56, width - 0.72);
    model.box(wood, x, height + 1.02, z - 1.1, 2.3, 1.12, 1.76);
    tiledRoof(model, x, height + 1.55, z - 1.1, 2.75, 2.17, tiles);
    for (let index = -5; index <= 5; index++) {
      model.box(iron, x + index * 0.42, height + 0.72, front + 0.02, 0.035, 0.55, 0.045);
    }
    model.box(iron, x, height + 0.99, front + 0.02, width - 0.31, 0.045, 0.052);
    for (let crate = 0; crate < 3; crate++) {
      const crateX = x - 0.85 + crate * 0.57;
      model.box(wood, crateX, 0.31, front + 1.1, 0.53, 0.27, 0.45);
      model.box(sand, crateX, 0.36, front + 1.34, 0.49, 0.05, 0.027);
      for (let item = 0; item < 4; item++) {
        model.part('sphere', [0xc3743d, 0x8c9c59, 0xe6be60][crate],
          [crateX + (item % 2 - 0.5) * 0.19, 0.46, front + 1.025 + Math.floor(item / 2) * 0.15],
          [0.16, 0.14, 0.16]);
      }
    }
  } else {
    tiledRoof(model, x, height + 0.25, z, width + 0.43, depth + 0.49, tiles);
  }
  if (name === 'LANTERN TEA') {
    model.box(iron, side + 0.24, 5.95, z + 0.96, 0.44, 0.052, 0.056);
    model.box(wood, side + 0.47, 5.25, z + 0.96, 0.11, 1.45, 0.66);
    sign(parent, 'TEA', 'LANTERN', [side + 0.53, 5.25, z + 0.96], 0.59, 1.34,
      '#a64133', '#fff0c5', Math.PI / 2);
    for (const offset of [-0.87, 0.87]) {
      model.box(iron, x + offset, 4.41, front + 0.19, 0.07, 0.07, 0.44);
    }
    planter(model, x, 4.44, front + 0.27, width * 0.49);
  }
  planter(model, x - width * 0.31, ground, front + 0.6, 1.13);
}

function tiledRoof(model: Model, x: number, y: number, z: number, width: number, depth: number, color: number): void {
  const angle = 0.3;
  const halfDepth = depth / 2;
  const slopeLength = halfDepth / Math.cos(angle);
  for (const direction of [-1, 1]) {
    const slopeCenter = z + direction * halfDepth * 0.5;
    const slopeY = y + halfDepth * 0.5 * Math.tan(angle);
    const rotation: [number, number, number] = [direction * angle, 0, 0];
    model.box(color, x, slopeY, slopeCenter, width, 0.13, slopeLength + 0.04, rotation);
    const ribs = Math.ceil(width / 0.31);
    for (let index = 0; index <= ribs; index++) {
      model.box(color, x + (index / ribs - 0.5) * (width - 0.07), slopeY + 0.08, slopeCenter,
        0.071, 0.071, slopeLength + 0.04, rotation);
    }
    for (let row = 1; row < 6; row++) {
      const distance = (row / 6) * halfDepth;
      model.box(color, x, y + (halfDepth - distance) * Math.tan(angle) + 0.07, z + direction * distance,
        width, 0.051, 0.055, rotation);
    }
    model.box(iron, x, y - 0.045, z + direction * halfDepth, width + 0.04, 0.08, 0.095);
  }
  model.beam(color, 0.105, [x - width / 2, y + halfDepth * Math.tan(angle) + 0.06, z],
    [x + width / 2, y + halfDepth * Math.tan(angle) + 0.06, z]);
}

function fox(model: Model): void {
  const x = -0.35;
  const y = 8.67;
  const z = -0.42;
  const fur = 0xf6e2bd;
  const cheeks = 0xd87b59;
  model.box(wood, x, y, z, 1.4, 0.18, 1.08);
  model.part('sphere', fur, [x, y + 0.6, z], [1.08, 1.11, 0.82]);
  model.part('sphere', clay, [x, y + 0.86, z + 0.02], [1.05, 0.24, 0.88]);
  model.part('sphere', fur, [x, y + 1.23, z + 0.09], [1.13, 0.85, 0.91]);
  for (const side of [-1, 1]) {
    model.part('cone', fur, [x + side * 0.35, y + 1.77, z], [0.4, 0.61, 0.39], [0, 0, -side * 0.23]);
    model.part('cone', cheeks, [x + side * 0.35, y + 1.73, z + 0.126], [0.2, 0.38, 0.14], [0, 0, -side * 0.23]);
    model.part('sphere', ink, [x + side * 0.205, y + 1.29, z + 0.488], [0.084, 0.09, 0.052]);
    model.part('sphere', cheeks, [x + side * 0.29, y + 1.13, z + 0.44], [0.15, 0.08, 0.045]);
  }
  model.part('sphere', fur, [x, y + 1.13, z + 0.461], [0.41, 0.26, 0.24]);
  model.part('sphere', ink, [x, y + 1.175, z + 0.578], [0.091, 0.063, 0.05]);
  model.part('sphere', cheeks, [x + 0.63, y + 0.58, z - 0.17], [0.43, 1.03, 0.41], [0.29, 0, -0.47]);
  model.part('sphere', fur, [x + 0.8, y + 0.89, z - 0.24], [0.33, 0.43, 0.34], [0.29, 0, -0.47]);
}

function roundedBlock(parent: THREE.Group, color: number, size: [number, number, number],
  position: [number, number, number], radius: number): void {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, radius),
    new THREE.MeshStandardMaterial({ color, roughness: 0.89 }));
  mesh.position.set(...position);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

function street(parent: THREE.Group, model: Model): void {
  const { width, depth } = streetSize;
  roundedBlock(parent, 0x3f4c41, [width, 0.72, depth], [0, -0.52, 0], 0.17);
  roundedBlock(parent, 0x8a826a, [width - 0.06, 0.14, depth - 0.06], [0, -0.17, 0], 0.06);
  roundedBlock(parent, 0x484f48, [width - 0.08, 0.15, depth - 0.08], [0, -0.054, 0], 0.075);
  model.box(0xbcaa8d, -1.04, 0.09, -2.28, 16.7, 0.19, 11.53);
  model.box(0xb79e7c, -1.04, 0.116, 3.3, 16.7, 0.16, 1.52);
  model.box(0x827960, 2.03, 0.04, 6.69, 17.75, 0.12, 2.84);
  model.box(0x827960, -8.9, 0.04, 6.69, 4.16, 0.12, 2.84);
  model.box(sand, -0.95, 0.035, 8.91, 19.95, 0.12, 0.67);
  model.box(sand, 10.58, 0.055, -2, 0.62, 0.15, 12.72);
  const random = seededRandom(73);

  // Sidewalk courses and small, varied tesserae on the tram bed.
  for (let column = 0; column < 38; column++) {
    const x = -9.2 + column * 0.44;
    model.box(column % 3 ? 0xc3ad8c : 0xd3bc97, x, 0.213, 3.48, 0.408, 0.046, 0.87);
  }
  for (let index = 0; index < 83; index++) {
    const x = random() * 21.6 - 10.8;
    const z = 5.42 + random() * 2.52;
    model.box(index % 3 ? 0x92866b : 0x71674f, x, 0.107, z, 0.12 + random() * 0.21, 0.017, 0.07);
  }
  for (let index = 0; index < 36; index++) {
    model.box(wood, -10.68 + index * 0.61, 0.12, 6.69, 0.16, 0.065, 1.56);
  }
  for (const z of [6.05, 7.33]) {
    model.box(iron, 0, 0.17, z, 21.87, 0.17, 0.133);
    model.box(0xb7b7a2, 0, 0.26, z, 21.87, 0.037, 0.095);
  }
  for (let index = 0; index < 6; index++) {
    model.box(0xd2c28f, 8.07 + index * 0.39, 0.054, 3.73, 0.225, 0.018, 1.1);
  }
  for (let index = 0; index < 8; index++) {
    model.box(0xcdbf9d, 8.94, 0.051, -7.95 + index * 1.34, 0.054, 0.014, 0.56);
  }
  for (const [x, z] of [[7.6, -4.6], [10.2, 1.9], [7.6, 2.65]]) {
    model.box(ink, x, 0.059, z, 0.32, 0.02, 0.49);
    for (let slot = -2; slot <= 2; slot++) {
      model.box(iron, x, 0.073, z + slot * 0.074, 0.23, 0.013, 0.034);
    }
  }

  // Tram stop, planters and striped pedestrian bollards.
  model.box(wood, -6.45, 0.36, 4.6, 2.26, 0.15, 0.45);
  for (const x of [-7.21, -5.7]) model.box(iron, x, 0.23, 4.6, 0.11, 0.28, 0.34);
  model.box(iron, -7.84, 1, 4.56, 0.06, 1.87, 0.06);
  model.box(teal, -7.84, 1.93, 4.56, 0.69, 0.34, 0.1);
  sign(parent, 'TRAM 07', '', [-7.84, 1.93, 4.615], 0.64, 0.29, '#385e56', '#fff0bd');
  for (let index = 0; index < 8; index++) {
    const z = -5.5 + index * 1.2;
    model.part('cylinder', iron, [7.25, 0.37, z], [0.105, 0.62, 0.105]);
    model.part('cylinder', trim, [7.25, 0.58, z], [0.109, 0.067, 0.109]);
  }
  for (const [x, z, pink] of [[-8.6, 3.13, 1], [2.1, 3.29, 0], [6.6, 2.8, 0], [7.1, -6.55, 1]]) {
    model.part('cylinder', darkClay, [x, 0.33, z], [0.95, 0.42, 0.95]);
    tree(model, x, 0.53, z, 0.77, Boolean(pink));
  }
}

function utilities(model: Model): void {
  const poles: [number, number][] = [[-9.6, 4.88], [0.25, 4.88], [9.86, 4.88], [9.86, -7.43]];
  for (const [x, z] of poles) {
    model.part('cylinder', wood, [x, 2.94, z], [0.19, 5.8, 0.19]);
    model.box(wood, x, 5.5, z + 0.82, 0.14, 0.15, 1.91);
    model.box(iron, x, 4.72, z, 0.4, 0.42, 0.36);
    model.beam(iron, 0.033, [x, 4, z], [x, 4.39, z + 0.67]);
    model.box(0x354d43, x, 4.38, z + 0.71, 0.29, 0.13, 0.36);
    model.box(0xf5cf90, x, 4.299, z + 0.71, 0.22, 0.035, 0.22);
  }
  for (let pair = 0; pair < poles.length - 1; pair++) {
    const [x, z] = poles[pair];
    const [endX, endZ] = poles[pair + 1];
    for (const offset of [0.42, 1.45]) {
      const point = (step: number): [number, number, number] => [
        THREE.MathUtils.lerp(x, endX, step),
        5.57 - Math.sin(step * Math.PI) * 0.43,
        THREE.MathUtils.lerp(z, endZ, step) + offset,
      ];
      for (let index = 0; index < 12; index++) {
        model.beam(ink, 0.016, point(index / 12), point((index + 1) / 12), false);
      }
    }
  }

  for (let index = 0; index < 9; index++) {
    const x = -7.55 + index * 1.66;
    model.beam(ink, 0.015, [x, 3.06, 1.8], [x, 2.93, 2.77], false);
    model.part('sphere', index % 3 === 0 ? trim : clay, [x, 2.79, 2.77], [0.23, 0.32, 0.23]);
    model.box(wood, x, 2.95, 2.77, 0.14, 0.035, 0.14);
  }
}

function tram(parent: THREE.Group): THREE.Group {
  const car = new THREE.Group();
  const model = new Model(car);
  const length = 4.62;
  const width = 1.53;
  roundedBlock(car, 0xcab36d, [length, 1.54, width], [0, 0.94, 0], 0.19);
  roundedBlock(car, 0x3b685d, [length + 0.035, 0.47, width + 0.034], [0, 0.49, 0], 0.13);
  roundedBlock(car, 0x3e524f, [length + 0.048, 0.29, width + 0.05], [0, 1.72, 0], 0.11);
  model.box(iron, 0, 1.94, 0, 1.23, 0.16, 0.64);
  for (const direction of [-1, 1]) {
    for (let index = 0; index < 5; index++) {
      const x = (index - 2) * 0.83;
      model.box(ink, x, 1.19, direction * 0.77, 0.64, 0.54, 0.045);
      model.box(glass, x, 1.2, direction * 0.797, 0.48, 0.41, 0.027);
    }
    model.box(ink, direction * 2.31, 1.13, 0, 0.047, 0.56, 0.88);
    model.box(glass, direction * 2.34, 1.13, 0, 0.029, 0.41, 0.74);
    model.box(ink, direction * 2.36, 0.58, 0, 0.075, 0.12, 1.17);
    for (const z of [-0.49, 0.49]) {
      model.part('cylinder', trim, [direction * 2.36, 0.79, z], [0.17, 0.081, 0.17], [0, 0, Math.PI / 2]);
    }
    for (const x of [-1.36, 1.36]) {
      model.part('cylinder', ink, [x, 0.23, direction * 0.57], [0.42, 0.18, 0.42], [Math.PI / 2, 0, 0]);
    }
  }
  sign(car, '07', '', [2.361, 1.49, 0], 0.38, 0.15, '#30463e', '#ffdf8e', Math.PI / 2);
  sign(car, '07', '', [-2.361, 1.49, 0], 0.38, 0.15, '#30463e', '#ffdf8e', -Math.PI / 2);
  model.finish();
  car.position.set(-3.9, 0.19, 6.69);
  parent.add(car);
  return car;
}

export function createNeighborhood(): { group: THREE.Group; update: (time: number) => void } {
  const group = new THREE.Group();
  const model = new Model(group);
  const rearBuildings = [
    { x: -5.9, z: -5.55, width: 4.35, depth: 3.3, height: 4.9, color: 0xa67d64, tiles: darkClay },
    { x: -0.72, z: -5.85, width: 4.8, depth: 3.1, height: 6.25, color: 0xa8ad87, tiles: teal },
    { x: 4.29, z: -5.42, width: 4, depth: 3.5, height: 4.36, color: 0xe6c294, tiles: darkClay },
  ];
  shade(group);
  street(group, model);
  for (const { x, z, width, depth, height, color, tiles } of rearBuildings) {
    model.box(color, x, height / 2, z, width, height, depth);
    tiledRoof(model, x, height, z, width + 0.25, depth + 0.3, tiles);
    for (let level = 1.1; level < height - 0.34; level += 1.23) {
      for (let column = -1; column <= 1; column++) {
        model.box(wood, x + column * width * 0.265, level, z - depth / 2, 0.65, 0.72, 0.14);
        model.box(glass, x + column * width * 0.265, level, z - depth / 2 - 0.088, 0.49, 0.53, 0.06);
      }
      model.box(wood, x + width / 2, level, z, 0.14, 0.72, 1.08);
      model.box(glass, x + width / 2 + 0.08, level, z, 0.06, 0.53, 0.88);
    }
  }
  for (const shop of shops) storefront(group, model, shop);
  for (const [x, height, z] of [[-2.5, 7.65, -2.45], [0.9, 9.16, -3.12], [5.47, 6.35, -4.82]]) {
    model.box(iron, x, height, z, 0.59, 1.28, 0.62);
    model.box(ink, x, height + 0.62, z, 0.76, 0.17, 0.76);
  }
  sign(group, 'NAMI', '', [6.53, 2.8, -1.45], 1.73, 0.5, '#334f4a', '#f2dba2', Math.PI / 2);
  fox(model);
  utilities(model);
  model.finish();

  const car = tram(group);
  return {
    group,
    update(time) {
      car.position.x = -5.8 * Math.cos(time * 0.27);
    },
  };
}
