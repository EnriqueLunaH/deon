import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model, canvasTexture, seededRandom } from './model';
import { contactShade } from './streetscape';

type Point = [number, number, number];

const palettes = {
  spring: ['#263e3c', '#365b43', '#4c7e46', '#689e4a', '#96bc54', '#c8db70'],
  azure: ['#2a4359', '#2e6070', '#398980', '#55a88c', '#88be60', '#bed976'],
  autumn: ['#773e38', '#a14b32', '#bf632c', '#da812d', '#eaa43d', '#f5ca62'],
  blossom: ['#594256', '#81546a', '#a7687e', '#ca8598', '#e6a6ae', '#f4c7ba'],
};

export type TreePalette = keyof typeof palettes;

const tuftCenters = [
  [68, 159, 35], [110, 173, 44], [154, 175, 39], [190, 153, 37],
  [55, 121, 33], [94, 129, 40], [139, 135, 46], [175, 120, 38], [203, 113, 29],
  [74, 89, 34], [112, 93, 41], [152, 91, 39], [180, 71, 31],
  [101, 59, 27], [137, 51, 33],
] as const;

function paintCanopy(palette: TreePalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const random = seededRandom(32117);
  const colors = palettes[palette];
  const shade = (level: number) => colors[THREE.MathUtils.clamp(Math.floor(level), 0, colors.length - 1)];
  const leafAngle = Math.PI * (3 - Math.sqrt(5));

  for (const [x, y, radius] of tuftCenters) {
    const level = (179 - y) / 37 + (118 - x) / 122;
    context.fillStyle = shade(level);
    context.beginPath();
    for (let edge = 0; edge < 16; edge++) {
      const angle = edge * Math.PI / 8;
      const reach = radius * (0.54 + random() * 0.22);
      context.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.84);
    }
    context.fill();

    const phase = random() * Math.PI * 2;
    for (let index = 0; index < 95; index++) {
      const angle = index * leafAngle + phase;
      const reach = radius * Math.sqrt((index + 0.5) / 95) * (0.83 + random() * 0.22);
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach * 0.84;
      const length = radius * (0.17 + random() * 0.19);
      const width = length * (0.2 + random() * 0.25);
      const tilt = angle + (random() - 0.5) * 2.4;
      const highlight = Math.max(0, 1 - Math.hypot(dx / radius + 0.29, dy / radius + 0.46)) * 2.9;
      context.fillStyle = shade(level + highlight - dy / radius * 0.68 + random() * 1.2);
      context.save();
      context.translate(x + dx, y + dy);
      context.rotate(tilt);
      context.beginPath();
      context.moveTo(-length * 0.61, 0);
      context.quadraticCurveTo(-length * 0.13, -width * 1.55, length * 0.73, -width * 0.1);
      context.quadraticCurveTo(length * 0.21, width * 1.55, -length * 0.61, 0);
      context.fill();
      context.restore();
    }
  }

  return canvasTexture(canvas);
}

// Curved cards cross through each clump and continue around its sides and top.
const crownCards = [
  [0, 0, 0, 1.18, 1, 0.09, 0.26],
  [0, 0, 0, 1.17, 0.99, -0.11, 1.81],
  [0.21, -0.02, 0.16, 0.91, 0.9, 0.38, 0.95],
  [-0.22, 0.04, 0.14, 0.88, 0.83, -0.28, -0.99],
  [0.1, 0.02, -0.23, 0.9, 0.89, 0.29, 2.74],
  [-0.18, -0.05, -0.18, 0.88, 0.89, -0.39, 0.67],
  [0, 0.22, 0, 0.97, 1.08, 1.27, 0.41],
] as const;

const cards = crownCards.map(([x, y, z, width, height, pitch, yaw]) => {
  const card = new THREE.PlaneGeometry(width, height, 2, 2);
  const vertices = card.getAttribute('position');
  for (let index = 0; index < vertices.count; index++) {
    const u = vertices.getX(index) / width * 2;
    const v = vertices.getY(index) / height * 2;
    vertices.setXYZ(index, vertices.getX(index), vertices.getY(index) - u * u * 0.06,
      0.16 * (1 - u * u - v * v * 0.6));
  }
  card.computeVertexNormals();
  return card.rotateX(pitch).rotateY(yaw).translate(x, y, z);
});
const canopy = mergeGeometries(cards);
for (const card of cards) card.dispose();

const foliageMaterials = new Map<TreePalette, THREE.MeshStandardMaterial>();

function foliage(palette: TreePalette): THREE.MeshStandardMaterial {
  let material = foliageMaterials.get(palette);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      map: paintCanopy(palette), side: THREE.DoubleSide, alphaTest: 0.43, alphaToCoverage: true, roughness: 1,
      emissive: palettes[palette][1], emissiveIntensity: 0.18,
    });
    foliageMaterials.set(palette, material);
  }
  return material;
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
const rotation = new THREE.Euler();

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
  const material = foliage(palette);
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
    model.part(canopy, 0xffffff, tip, [size * 1.1, size * 0.84, size],
      [0.08, -twist - angle, (random() - 0.5) * 0.31], true, material);
    const tuft = size * (0.52 + random() * 0.18);
    model.part(canopy, 0xffffff, at(dx * 0.86 - dz * 0.31, dy + 0.27, dz * 0.86 + dx * 0.31),
      [tuft, tuft * 0.91, tuft], [-0.16, twist + angle, 0.13], true, material);
  });
}

export function shrub(model: Model, x: number, y: number, z: number, size: Point, rotation: number,
  palette: 'spring' | 'azure' = 'spring'): void {
  model.part(canopy, 0xffffff, [x, y, z], size, [0.11, rotation, 0.08], true, foliage(palette));
}
