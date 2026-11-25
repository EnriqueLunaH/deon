import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model, canvasTexture, seededRandom } from './model';
import { contactShade, lantern, tileRoof } from './streetscape';
import { leafCard, painted } from './surfaces';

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
const leaves = [0x405a36, 0x527447, 0x6e884a, 0x819c51, 0xa4ad63];
const blossoms = [0xae6771, 0xd8949c, 0xe5a8ab, 0xf5c0ba, 0xf9d9c6];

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
  { x: -10.08, z: -1.06, width: 3.65, depth: 4.55, height: 4.63, masonry: 0xc7b0a0, accent: 0x5d737f, tiles: 0x4b6369, name: 'RADIO OTO', caption: 'PARTS & REPAIRS' },
  { x: 8.38, z: -1.62, width: 3.79, depth: 4.42, height: 5.86, masonry: 0x9cb09d, accent: 0xa37253, tiles: 0x57736d, name: 'KASA BOOKS', caption: 'BOOKS & PRINTS' },
];

function sign(parent: THREE.Group, title: string, subtitle: string, position: [number, number, number],
  width: number, height: number, background: string, foreground: string, rotation = 0): void {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(canvas.width * height / width);
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const paper = context.createLinearGradient(0, 0, 0, canvas.height);
  paper.addColorStop(0, '#ffebcd32');
  paper.addColorStop(0.58, '#fff2d408');
  paper.addColorStop(1, '#35201b50');
  context.fillStyle = paper;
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
  const random = seededRandom(213);
  for (let index = 0; index < 550; index++) {
    context.fillStyle = index % 2 ? '#291b182b' : '#fce7c130';
    context.fillRect(random() * 512, random() * canvas.height, 1 + random() * 5, 1 + random() * 1.8);
  }
  for (const x of [14, 498]) {
    context.fillStyle = foreground;
    context.fillRect(x - 2, canvas.height * 0.51 - 2, 4, 4);
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: canvasTexture(canvas), side: THREE.DoubleSide }));
  board.position.set(...position);
  board.rotation.y = rotation;
  parent.add(board);
}

export function tree(model: Model, x: number, y: number, z: number, scale: number,
  pink = false, detailed = false): void {
  const random = seededRandom(Math.floor(x * 10837 + z * 1913));
  const at = (dx: number, dy: number, dz: number): [number, number, number] =>
    [x + dx * scale, y + dy * scale, z + dz * scale];
  const colors = pink ? blossoms : leaves;
  const leafPaint = painted('foliage');
  const twist = random() * Math.PI * 2;
  const fork = at(-0.14, 0.82, 0.08);
  const crown = at(0.1, 1.61, -0.04);
  model.beam(0x63503a, 0.135 * scale, at(0, 0, 0), fork);
  model.beam(0x795d44, 0.084 * scale, fork, crown);
  contactShade(model, x, y + 0.006, z, scale * 1.6, scale * 1.4);
  for (let index = 0; index < 5; index++) {
    const angle = twist + index * 2.39996;
    const reach = index === 4 ? 0.3 : 0.51 + random() * 0.24;
    const dx = Math.cos(angle) * reach;
    const dz = Math.sin(angle) * reach;
    const dy = index === 4 ? 2.2 : 1.39 + random() * 0.48;
    const branch = at(dx * 0.62, dy - 0.29, dz * 0.62);
    model.beam(0x70523d, 0.047 * scale, index % 2 ? crown : fork, branch);
    model.beam(0x89694e, 0.024 * scale, branch, at(dx, dy, dz));
    model.part('leaf', colors[index === 4 ? 2 : index % 2], at(dx, dy, dz),
      [0.98 * scale, 0.65 * scale, 0.96 * scale], [0.15, angle, -0.16], true, leafPaint);
    for (let tuft = 0; tuft < (detailed ? 14 : 5); tuft++) {
      const a = random() * Math.PI * 2;
      const r = 0.19 + random() * 0.36;
      const h = -0.13 + random() * 0.54;
      const spread = (0.25 + random() * 0.39) * scale;
      const color = colors[h > 0.1 ? 2 + Math.floor(random() * 3) : 1 + Math.floor(random() * 2)];
      model.part('leaf', color, at(dx + Math.cos(a) * r, dy + h, dz + Math.sin(a) * r),
        [spread * 1.27, spread * 0.81, spread], [a, angle, h], detailed, leafPaint);
    }
    if (detailed) {
      for (let tuft = 0; tuft < 18; tuft++) {
        const angle = random() * Math.PI * 2;
        const radius = 0.36 + random() * 0.18;
        const blossomSize = (0.04 + random() * 0.079) * scale;
        model.part('leaf', colors[3 + tuft % 2],
          at(dx + Math.cos(angle) * radius, dy - 0.13 + random() * 0.56, dz + Math.sin(angle) * radius),
          [blossomSize, blossomSize * 0.77, blossomSize], undefined, false);
      }
      for (let spray = 0; spray < 12; spray++) {
        const a = angle + spray * 2.39996;
        const r = 0.39 + random() * 0.2;
        const h = -0.17 + random() * 0.54;
        const size = (0.32 + random() * 0.22) * scale;
        model.part('panel', colors[2 + spray % 3], at(dx + Math.cos(a) * r, dy + h, dz + Math.sin(a) * r),
          [size, size, 1], [random() * Math.PI, a, random() - 0.5], false, leafCard());
      }
    }
  }
}

export function planter(model: Model, x: number, y: number, z: number, length: number): void {
  model.box(wood, x, y + 0.12, z, length, 0.24, 0.48, undefined, painted('timber'));
  model.box(sand, x, y + 0.23, z, length + 0.045, 0.071, 0.51);
  model.box(0x473b2d, x, y + 0.265, z, length - 0.08, 0.04, 0.4);
  const count = Math.ceil(length / 0.31);
  for (let index = 0; index < count; index++) {
    const offset = ((index + 0.5) / count - 0.5) * length;
    model.part('leaf', leaves[index % leaves.length], [x + offset, y + 0.4, z], [0.45, 0.37, 0.42]);
    model.part('leaf', leaves[2 + index % 3], [x + offset + 0.03, y + 0.46, z + 0.14], [0.27, 0.21, 0.24]);
    if (index % 3 === 0) {
      model.part('leaf', index % 2 ? 0xedbc81 : 0xd9826d, [x + offset, y + 0.53, z + 0.17], [0.09, 0.085, 0.08]);
    }
  }
}

function storefront(parent: THREE.Group, model: Model, shop: Shop): void {
  const { x, z, width, depth, height, masonry, accent, tiles, name, caption } = shop;
  const front = z + depth / 2;
  const side = x + width / 2;
  const ground = 0.19;
  model.box(ink, x, ground + 0.13, z, width + 0.08, 0.26, depth + 0.1);
  model.box(masonry, x, ground + height / 2, z, width, height, depth, undefined, painted('plaster'));
  model.box(wood, x, 2.12, z, width + 0.12, 0.15, depth + 0.13);
  model.box(0xe9cd9e, x, height - 0.12, z, width + 0.23, 0.18, depth + 0.22);
  model.box(masonry, x, 1.09, z, width + 0.04, 1.66, depth + 0.04, undefined, painted('timber'));
  for (const edge of [-1, 1]) {
    model.box(wood, x + edge * (width / 2 - 0.095), (height + 2.1) / 2, front + 0.052, 0.13, height - 1.79, 0.16);
    model.box(iron, x + edge * (width / 2 - 0.268), 0.16, front + 0.27, 0.16, 0.21, 0.45);
  }

  // Deep storefront frames, divided panes and little interior display blocks.
  const count = 3;
  const bay = (width - 0.42) / count;
  for (let index = 0; index < count; index++) {
    const center = x + (index - 1) * bay;
    model.box(wood, center, 1.04, front + 0.045, bay - 0.07, 1.66, 0.13);
    model.box(index === 1 ? glass : warmGlass, center, 1.05, front + 0.12, bay - 0.28, 1.43, 0.035,
      undefined, painted('glass'));
    model.box(ink, center, 1.07, front + 0.16, 0.07, 1.43, 0.06);
    model.box(ink, center, 0.88, front + 0.17, bay - 0.25, 0.07, 0.08);
    model.box(accent, center, 0.42, front + 0.17, bay - 0.24, 0.19, 0.08);
    model.box(0xbc9968, center + 0.22, 0.99, front + 0.192, 0.039, 0.19, 0.038);
  }
  model.box(iron, side + 0.04, 1.15, z + 0.25, 0.14, 1.46, depth - 0.75);
  model.box(glass, side + 0.12, 1.21, z + 0.25, 0.05, 1.12, depth - 1.03, undefined, painted('glass'));
  for (let index = -1; index <= 1; index++) {
    model.box(wood, side + 0.16, 1.22, z + index * 0.85, 0.08, 1.19, 0.065);
  }

  model.box(ink, x, 2.63, front + 0.11, width - 0.35, 0.57, 0.18);
  sign(parent, name, caption, [x, 2.63, front + 0.211], width - 0.52, 0.47,
    `#${accent.toString(16).padStart(6, '0')}`, '#fff2d9');

  const canopyDepth = name === 'RADIO OTO' ? 0.62 : 0.9;
  const cloth = name === 'MOON MARKET' || name === 'KASA BOOKS';
  if (cloth) {
    const stripes = 12;
    for (let index = 0; index < stripes; index++) {
      const stripeWidth = (width - 0.14) / stripes;
      const center = x + (index + 0.5 - stripes / 2) * stripeWidth;
      const color = index % 2 === 0 ? accent : trim;
      model.box(color, center, 2.07, front + canopyDepth * 0.51, stripeWidth + 0.005, 0.095, canopyDepth,
        [0.23, 0, 0], painted('paper'));
      model.box(color, center, 1.91, front + canopyDepth, stripeWidth + 0.005, 0.17, 0.06, undefined, painted('paper'));
    }
  } else {
    model.box(tiles, x, 2.12, front + canopyDepth * 0.51, width + 0.08, 0.12, canopyDepth,
      [0.31, 0, 0], painted('tiles'));
    model.box(ink, x, 1.962, front + canopyDepth, width + 0.14, 0.13, 0.095);
    for (const side of [-1, 1]) {
      model.beam(iron, 0.035, [x + side * (width * 0.42), 1.72, front + 0.1],
        [x + side * (width * 0.42), 1.95, front + canopyDepth * 0.88]);
    }
    if (name === 'LANTERN TEA') {
      for (let panel = 0; panel < 5; panel++) {
        const curtainWidth = (width - 0.92) / 5;
        const center = x + (panel - 2) * curtainWidth;
        model.box(panel % 2 ? 0xcdac82 : 0xc16956, center, 1.79, front + 0.71,
          curtainWidth - 0.027, 0.35 + (panel % 2) * 0.047, 0.036, undefined, painted('paper'));
        model.part('cylinder', 0xf8daa3, [center, 1.79, front + 0.732], [0.115, 0.013, 0.115], [Math.PI / 2, 0, 0]);
      }
    }
  }
  model.box(iron, x, 2.01, front + canopyDepth, width - 0.13, 0.035, 0.061);

  for (let floor = 3.5; floor + 0.56 < height; floor += 1.52) {
    model.box(wood, x, floor - 0.54, front + 0.045, width + 0.05, 0.11, 0.18);
    for (let index = 0; index < count; index++) {
      const center = x + (index - 1) * bay;
      model.box(wood, center, floor, front + 0.044, bay * 0.69, 0.97, 0.15);
      model.box(index % 2 === 0 ? glass : warmGlass, center, floor, front + 0.125, bay * 0.55, 0.76, 0.05,
        undefined, painted('glass'));
      model.box(wood, center, floor, front + 0.16, 0.049, 0.8, 0.07);
      model.box(wood, center, floor - 0.11, front + 0.17, bay * 0.59, 0.04, 0.069);
      model.box(0xcbb7a0, center, floor - 0.477, front + 0.177, bay * 0.72, 0.08, 0.245);
    }
    for (let index = -1; index <= 1; index++) {
      const span = depth / 4;
      model.box(wood, side + 0.035, floor, z + index * span, 0.14, 0.97, span * 0.68);
      model.box(glass, side + 0.12, floor, z + index * span, 0.05, 0.76, span * 0.51, undefined, painted('glass'));
      model.box(wood, side + 0.154, floor, z + index * span, 0.06, 0.78, 0.047);
    }
  }
  const downspoutX = side - 0.16;
  model.beam(iron, 0.046, [downspoutX, 0.31, front + 0.076], [downspoutX, height + 0.12, front + 0.076]);
  for (let y = 0.63; y < height; y += 0.91) {
    model.box(0x9a8c70, downspoutX, y, front + 0.106, 0.128, 0.055, 0.114);
  }
  model.box(iron, side + 0.17, height - 1.15, z - 1.34, 0.42, 0.48, 0.68);
  for (let index = 0; index < 5; index++) {
    model.box(sand, side + 0.39, height - 1.3 + index * 0.071, z - 1.34, 0.031, 0.022, 0.52);
  }

  if (name === 'MOON MARKET') {
    model.box(iron, x, height + 0.18, z, width + 0.35, 0.28, depth + 0.35);
    model.box(sand, x, height + 0.35, z, width, 0.18, depth);
    planter(model, x, height + 0.46, front - 0.56, width - 0.72);
    model.box(wood, x, height + 1.02, z - 1.1, 2.3, 1.12, 1.76);
    tileRoof(model, x, height + 1.55, z - 1.1, 2.75, 2.17, tiles, 0.34, true);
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
    tileRoof(model, x, height + 0.22, z, width + 0.55, depth + 0.61, tiles,
      name === 'LANTERN TEA' ? 0.4 : 0.29, true);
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
    model.box(accent, x, 5.2, front + 0.05, width - 0.3, 0.97, 0.08, undefined, painted('timber'));
    for (let index = -8; index <= 8; index++) {
      model.box(0x9e563c, x + index * width * 0.052, 5.21, front + 0.12, 0.066, 0.9, 0.12);
    }
  }
  planter(model, x - width * 0.31, ground, front + 0.6, 1.13);
  lantern(model, x + width * 0.32, 1.68, front + canopyDepth - 0.14, 0.62, accent);
  contactShade(model, x, ground - 0.12, front + 0.12, width, 2.3);
}

function fox(model: Model): void {
  const x = -0.35;
  const y = 9.27;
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
  mesh.receiveShadow = true;
  parent.add(mesh);
}

export function createTram(parent: THREE.Group): THREE.Group {
  const car = new THREE.Group();
  const model = new Model(car, false);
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

  parent.add(car);
  return car;
}

export function createMarketRow() {
  const group = new THREE.Group();
  const model = new Model(group);
  const rearBuildings = [
    { x: -5.9, z: -5.55, width: 4.35, depth: 3.3, height: 4.9, color: 0xa67d64, tiles: darkClay },
    { x: -0.72, z: -5.85, width: 4.8, depth: 3.1, height: 6.25, color: 0xa8ad87, tiles: teal },
    { x: 4.29, z: -5.42, width: 4, depth: 3.5, height: 4.36, color: 0xe6c294, tiles: darkClay },
  ];
  const footprints = [...shops, ...rearBuildings].map(({ x, z, width, depth }) => ({
    x, z, width: width + 0.14, depth: depth + 0.23,
  }));
  for (const { x, z, width, depth, height, color, tiles } of rearBuildings) {
    model.box(color, x, height / 2, z, width, height, depth, undefined, painted('plaster'));
    tileRoof(model, x, height, z, width + 0.4, depth + 0.4, tiles);
    model.box(wood, x, 0.72, z, width + 0.025, 1.44, depth + 0.025, undefined, painted('timber'));
    for (let level = 1.1; level < height - 0.34; level += 1.23) {
      for (let column = -1; column <= 1; column++) {
        model.box(wood, x + column * width * 0.265, level, z - depth / 2, 0.65, 0.72, 0.14);
        model.box(glass, x + column * width * 0.265, level, z - depth / 2 - 0.088, 0.49, 0.53, 0.06);
      }
      model.box(wood, x + width / 2, level, z, 0.14, 0.72, 1.08);
      model.box(glass, x + width / 2 + 0.08, level, z, 0.06, 0.53, 0.88);
    }
  }
  for (const shop of shops) {
    storefront(group, model, shop);
    const front = shop.z + shop.depth / 2;
    footprints.push({ x: shop.x - shop.width * 0.31, z: front + 0.6, width: 1.13, depth: 0.51 });
    if (shop.name === 'MOON MARKET') {
      footprints.push({ x: shop.x - 0.28, z: front + 1.1, width: 1.67, depth: 0.45 });
    }
  }
  for (const [x, height, z] of [[-2.5, 7.65, -2.45], [0.9, 9.16, -3.12], [5.47, 6.35, -4.82]]) {
    model.box(iron, x, height, z, 0.59, 1.28, 0.62);
    model.box(ink, x, height + 0.62, z, 0.76, 0.17, 0.76);
  }
  const poleZ = 2.1;
  const poles = [-11.66, -3.13, 6.29, 9.94];
  for (const x of poles) {
    footprints.push({ x, z: poleZ, width: 0.21, depth: 0.21 });
    model.part('cylinder', wood, [x, 2.76, poleZ], [0.15, 5.52, 0.15]);
    model.part('cylinder', iron, [x, 0.27, poleZ], [0.21, 0.54, 0.21]);
    model.box(iron, x, 5.3, poleZ, 0.76, 0.08, 0.095);
    for (const offset of [-0.29, 0.29]) {
      model.part('cylinder', 0x66877d, [x + offset, 5.39, poleZ], [0.12, 0.13, 0.12]);
    }
  }
  for (let index = 1; index < poles.length; index++) {
    const start = poles[index - 1];
    const end = poles[index];
    for (const dz of [-0.115, 0.09]) {
      for (let segment = 0; segment < 6; segment++) {
        const at = (t: number): [number, number, number] =>
          [start + t * (end - start), 5.39 - Math.sin(t * Math.PI) * (end - start) * 0.047, poleZ + dz];
        model.beam(ink, 0.018, at(segment / 6), at((segment + 1) / 6), false);
      }
    }
  }
  for (const [x, z, color] of [[-8.1, 1.67, 0x587b70], [7.03, 1.55, 0xb35d4d]]) {
    footprints.push({ x, z, width: 0.48, depth: 0.45 });
    model.box(color, x, 0.92, z, 0.48, 1.75, 0.45);
    model.box(iron, x, 1.17, z + 0.231, 0.37, 0.83, 0.04);
    model.box(0xf2d8b1, x, 1.25, z + 0.257, 0.29, 0.54, 0.025);
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 4; column++) {
        const shade = [clay, teal, 0xc69451, 0x7b8689][(column + row) % 4];
        model.box(shade, x + (column - 1.5) * 0.061, 1.08 + row * 0.163, z + 0.277, 0.037, 0.085, 0.028);
      }
    }
    model.box(ink, x, 0.43, z + 0.235, 0.32, 0.09, 0.036);
  }
  sign(group, 'NAMI', '', [6.53, 2.8, -1.45], 1.73, 0.5, '#334f4a', '#f2dba2', Math.PI / 2);
  fox(model);
  model.finish();

  return { group, footprints };
}
