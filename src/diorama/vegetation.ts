import * as THREE from 'three';
import { Model, canvasTexture, seededRandom } from './model';
import { contactShade } from './streetscape';

type Point = [number, number, number];

const palettes = {
  spring: [0x689453, 0x86a55c, 0x9db66c, 0xb5c581],
  azure: [0x508a79, 0x69a087, 0x82ad85, 0x9bc19c],
  autumn: [0xc17648, 0xdd9654, 0xe3ae60, 0xf5cb7b],
  blossom: [0xb87791, 0xd08ea4, 0xe7aab4, 0xf2c6c1],
} as const;

export type TreePalette = keyof typeof palettes;

function paintCanopy(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const random = seededRandom(32117);
  context.fillStyle = '#e3dfcb';
  context.fillRect(0, 0, 256, 256);
  const pigments = ['#676f5832', '#b8aa8259', '#f0eacda8', '#fff4d88a', '#8c947342'];
  for (let index = 0; index < 725; index++) {
    const x = random() * 256;
    const y = random() * 256;
    const radius = 2 + random() * 9.5;
    const shape = 2 + random() * 5;
    context.fillStyle = pigments[index % pigments.length];
    for (const dx of [x - 256, x, x + 256]) {
      for (const dy of [y - 256, y, y + 256]) {
        if (dx < -radius || dx > 256 + radius || dy < -radius || dy > 256 + radius) continue;
        context.beginPath();
        context.moveTo(dx - radius, dy + shape * 0.26);
        context.quadraticCurveTo(dx - radius * 0.23, dy - shape * 1.6, dx + radius, dy - shape * 0.46);
        context.quadraticCurveTo(dx + radius * 0.3, dy + shape * 1.43, dx - radius, dy + shape * 0.26);
        context.fill();
      }
    }
  }
  return canvasTexture(canvas);
}

// Painted values form broad clusters around an irregular solid silhouette.
const canopy = new THREE.IcosahedronGeometry(0.53, 2);
const vertices = canopy.getAttribute('position');
const colors = new Float32Array(vertices.count * 3);
for (let index = 0; index < vertices.count; index++) {
  const x = vertices.getX(index);
  const y = vertices.getY(index);
  const z = vertices.getZ(index);
  const lobe = Math.sin(x * 15 + z * 4) * Math.sin(y * 13 - z * 9);
  const reach = 1 + lobe * 0.16 + Math.sin(z * 20 + x * 5) * 0.04;
  vertices.setXYZ(index, x * reach, y * reach, z * reach);
  const value = THREE.MathUtils.clamp(0.88 + y * 0.34 + lobe * 0.12, 0.65, 1);
  colors.set([value * 0.99, value, value * 0.91], index * 3);
}
canopy.setAttribute('color', new THREE.BufferAttribute(colors, 3));

let leaves: THREE.MeshStandardMaterial | undefined;
function foliage(): THREE.MeshStandardMaterial {
  return leaves ??= new THREE.MeshStandardMaterial({ map: paintCanopy(), vertexColors: true, roughness: 0.93 });
}

const branchShape = new THREE.CylinderGeometry(0.31, 0.5, 1, 8, 1);
let bark: THREE.MeshStandardMaterial | undefined;

function barkMaterial(): THREE.MeshStandardMaterial {
  if (bark) return bark;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const random = seededRandom(3078);
  context.fillStyle = '#ad9170';
  context.fillRect(0, 0, 128, 256);
  for (let index = 0; index < 150; index++) {
    const x = random() * 128;
    const y = random() * 256;
    const length = 11 + random() * 112;
    const bend = (random() - 0.5) * 14;
    const shade = random();
    context.strokeStyle = shade < 0.32 ? '#513b386b' : shade < 0.7 ? '#79583c70' : '#e6c69b87';
    context.lineWidth = 0.5 + random() * 3.5;
    for (const offset of [-128, 0, 128]) {
      for (const lift of [-256, 0]) {
        context.beginPath();
        context.moveTo(x + offset, y + lift);
        context.bezierCurveTo(x + offset + bend, y + lift + length * 0.3,
          x + offset - bend, y + lift + length * 0.72, x + offset + bend * 0.45, y + lift + length);
        context.stroke();
      }
    }
  }
  bark = new THREE.MeshStandardMaterial({ map: canvasTexture(canvas), roughness: 0.96 });
  return bark;
}

const up = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3();
const direction = new THREE.Quaternion();
const rotation = new THREE.Euler(0, 0, 0, 'YXZ');

function branch(model: Model, start: Point, end: Point, diameter: number): void {
  axis.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  const length = axis.length();
  direction.setFromUnitVectors(up, axis.divideScalar(length));
  rotation.setFromQuaternion(direction);
  const center: Point = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2];
  model.part(branchShape, 0xffffff, center, [diameter, length + diameter * 0.24, diameter],
    [rotation.x, rotation.y, rotation.z], true, barkMaterial());
}

// Branch reach, crown height and crown diameter in units relative to the tree base.
const treeProfiles = [
  [[0.48, 1.68, 1.12], [0.66, 1.79, 1.21], [0.57, 1.88, 1.08],
    [0.61, 1.58, 1.05], [0.52, 1.76, 1], [0.11, 2.17, 1.32]],
  [[0.86, 1.53, 1.04], [0.78, 1.83, 1.17], [0.88, 1.75, 1.12],
    [0.82, 1.63, 1.07], [0.55, 2.07, 1.09], [0.22, 2.27, 1.17]],
  [[0.73, 1.45, 0.99], [0.8, 1.7, 1.09], [0.58, 1.99, 0.98],
    [0.66, 2.18, 1], [0.41, 2.32, 0.92], [0.16, 2.58, 1.12]],
] as const;
const branchHeights = [0.66, 1.06, 0.91, 1.15, 1.38, 1.57];

export function tree(model: Model, x: number, y: number, z: number, scale: number, palette: TreePalette): void {
  const random = seededRandom(Math.floor(x * 10837 + z * 1913));
  const twist = random() * Math.PI * 2;
  const cos = Math.cos(twist);
  const sin = Math.sin(twist);
  const at = (dx: number, dy: number, dz: number): Point =>
    [x + (dx * cos - dz * sin) * scale, y + dy * scale, z + (dx * sin + dz * cos) * scale];
  const profile = treeProfiles[Math.floor(random() * treeProfiles.length)];
  const material = foliage();
  const tints = palettes[palette];
  const trunk = [
    at(0, -0.025, 0), at(-0.07, 0.85, 0.045), at(0.12, 1.48, -0.05), at(0.06, 2.08, 0.04),
  ];
  branch(model, trunk[0], trunk[1], scale * 0.23);
  branch(model, trunk[1], trunk[2], scale * 0.148);
  branch(model, trunk[2], trunk[3], scale * 0.091);
  for (let root = 0; root < 3; root++) {
    const angle = root * 2.12 + 0.4;
    branch(model, at(0, 0.18, 0), at(Math.cos(angle) * 0.16, 0.01, Math.sin(angle) * 0.16), scale * 0.072);
  }
  contactShade(model, x, y + 0.006, z, scale * 1.6, scale * 1.4);

  profile.forEach(([reach, height, width], index) => {
    const angle = index * 2.39996 + (random() - 0.5) * 0.41;
    const dx = Math.cos(angle) * reach;
    const dz = Math.sin(angle) * reach;
    const dy = height + (random() - 0.5) * 0.19;
    const attachment = Math.min(branchHeights[index], dy - 0.53);
    const segment = attachment < 0.85 ? 0 : attachment < 1.48 ? 1 : 2;
    const lower = trunk[segment];
    const upper = trunk[segment + 1];
    const attachmentY = y + attachment * scale;
    const t = (attachmentY - lower[1]) / (upper[1] - lower[1]);
    const start: Point = [
      THREE.MathUtils.lerp(lower[0], upper[0], t),
      attachmentY,
      THREE.MathUtils.lerp(lower[2], upper[2], t),
    ];
    const joint = at(dx * 0.62 - dz * 0.12, dy - 0.33, dz * 0.62 + dx * 0.12);
    const tip = at(dx, dy + 0.03, dz);
    branch(model, start, joint, scale * (index < 3 ? 0.081 : 0.062));
    branch(model, joint, tip, scale * 0.049);
    branch(model, joint, at(dx * 0.9 - dz * 0.35, dy + 0.22, dz * 0.9 + dx * 0.35), scale * 0.034);

    const size = width * scale * (0.93 + random() * 0.15);
    model.part(canopy, tints[index % 3], tip, [size * 1.12, size * 0.79, size],
      [0.08, -twist - angle, (random() - 0.5) * 0.31], true, material);
    const tuft = size * (0.58 + random() * 0.14);
    model.part(canopy, tints[2 + index % 2], at(dx * 0.84 - dz * 0.31, dy + 0.28, dz * 0.84 + dx * 0.31),
      [tuft, tuft * 0.79, tuft], [-0.16, twist + angle, 0.13], true, material);
  });
}

export function shrub(model: Model, x: number, y: number, z: number, size: Point, rotation: number,
  palette: TreePalette = 'spring'): void {
  model.part(canopy, palettes[palette][1], [x, y, z], size, [0.11, rotation, 0.08], true, foliage());
}

export function flowers(model: Model, x: number, y: number, z: number, scale: number, tint: number): void {
  for (let index = 0; index < 5; index++) {
    const angle = index * 2.4;
    const reach = (0.16 + index * 0.036) * scale;
    const dx = Math.cos(angle) * reach;
    const dz = Math.sin(angle) * reach;
    const height = (0.19 + (index % 3) * 0.078) * scale;
    const size = 0.15 * scale;
    model.part('leaf', palettes.spring[index % 3], [x + dx * 0.84, y + height * 0.41, z + dz * 0.84],
      [size * 1.6, 1, size * 0.68], [0.45, -angle, 0], false);
    model.beam(palettes.spring[0], 0.012 * scale, [x + dx * 0.64, y, z + dz * 0.64],
      [x + dx, y + height, z + dz], false);
    model.part('bud', tint, [x + dx, y + height, z + dz], [size, size * 0.54, size], [0, angle, 0.11], false);
    model.part('bud', 0xf3c479, [x + dx, y + height + size * 0.26, z + dz],
      [size * 0.41, size * 0.25, size * 0.41], undefined, false);
  }
}

export function scatteredLeaves(model: Model, x: number, y: number, z: number, scale: number,
  palette: TreePalette, random: () => number, count = 14): void {
  const tints = palettes[palette];
  for (let index = 0; index < count; index++) {
    const angle = random() * Math.PI * 2;
    const distance = (0.26 + random() * 0.79) * scale;
    model.part('leaf', tints[index % tints.length],
      [x + Math.cos(angle) * distance, y, z + Math.sin(angle) * distance],
      [0.063 + random() * 0.095, 1, 0.038 + random() * 0.071], [0, angle, 0], false);
  }
}
