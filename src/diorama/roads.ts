import * as THREE from 'three';
import type { Footprint } from '../game/city';
import { Model, canvasTexture, seededRandom } from './model';
import { bench, bronze, charcoal, contactShade, tileRoof } from './streetscape';
import { painted } from './surfaces';
import { flowers, shrub, tree } from './vegetation';

const asphalt = 0x737a7e;
const cream = 0xe9d9b8;

function cover(model: Model, x: number, z: number): void {
  model.part('cylinder', 0x4a5357, [x, -0.012, z], [0.8, 0.025, 0.8]);
  model.part('cylinder', 0x7f8180, [x, 0.002, z], [0.67, 0.018, 0.67]);
  for (let line = -2; line <= 2; line++) {
    const width = line % 2 === 0 ? 0.45 : 0.47;
    model.box(0x555c5e, x, 0.014, z + line * 0.099, width, 0.01, 0.023);
  }
}

function drain(model: Model, x: number, z: number, yaw: number): void {
  const turn: [number, number, number] = [0, yaw, 0];
  model.box(0x4f5659, x, -0.009, z, 0.49, 0.018, 0.61, turn);
  model.box(0x7f8279, x, 0.002, z, 0.435, 0.015, 0.559, turn);
  for (let slot = -2; slot <= 2; slot++) {
    const offset = slot * 0.091;
    model.box(0x3e484c, x + offset * Math.cos(yaw), 0.012, z - offset * Math.sin(yaw), 0.043, 0.011, 0.43, turn);
  }
}

function railStop(model: Model, x: number, rail: number, obstacles: Footprint[], sign: THREE.Material): void {
  const z = rail - 3.71;
  model.part('bevel', 0xa5957c, [x, 0.075, z + 0.32], [8.66, 0.20, 2.57], undefined, false, painted('granite'));
  model.ground(0xcbbba0, x, 0.179, z + 0.32, 8.46, 2.43, painted('granite'));
  model.ground(0xc99d5a, x, 0.184, z + 1.39, 8.04, 0.22, painted('pavers'));
  model.box(charcoal, x, 2.23, z, 5.27, 0.16, 1.67);
  tileRoof(model, x, 2.34, z, 5.49, 1.94, 0x5c827a, 0.29);
  for (const side of [-1, 1]) {
    model.part('bevel', bronze, [x + side * 2.22, 1.23, z - 0.48], [0.13, 2.13, 0.15]);
    model.box(0xa28f73, x + side * 2.22, 0.28, z - 0.48, 0.21, 0.20, 0.25);
    obstacles.push({ x: x + side * 2.22, z: z - 0.48, width: 0.23, depth: 0.25 });
  }
  model.box(0xa4af9d, x, 1.28, z - 0.54, 4.43, 1.47, 0.09, undefined, painted('glass'));
  for (const offset of [-1.45, 0, 1.45]) model.box(bronze, x + offset, 1.29, z - 0.535, 0.059, 1.59, 0.107);
  model.box(cream, x, 1.99, z - 0.54, 4.46, 0.075, 0.13);
  obstacles.push({ x, z: z - 0.54, width: 4.43, depth: 0.14 });
  bench(model, x, 0.178, z - 0.13);
  obstacles.push({ x, z: z - 0.13, width: 1.98, depth: 0.54 });
  model.box(charcoal, x, 2.67, z + 0.88, 1.91, 0.43, 0.13);
  model.part('panel', 0xffffff, [x, 2.67, z + 0.95], [1.77, 0.335, 1], undefined, false, sign);
  contactShade(model, x, 0.182, z + 0.26, 5.95, 2.66, true);
}

function routeSign(): THREE.Material {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const paint = canvas.getContext('2d')!;
  paint.fillStyle = '#355d58';
  paint.fillRect(0, 0, 256, 48);
  paint.fillStyle = '#e3bb65';
  paint.fillRect(0, 0, 50, 48);
  paint.fillStyle = '#394a48';
  paint.font = 'bold 24px monospace';
  paint.fillText('07', 10, 32);
  paint.fillStyle = '#fff1c9';
  paint.font = 'bold 22px "Yu Gothic", sans-serif';
  paint.fillText('電車', 69, 32);
  paint.font = 'bold 15px sans-serif';
  paint.fillText('DEON TRAM', 136, 29);
  return new THREE.MeshStandardMaterial({ map: canvasTexture(canvas), roughness: 0.8 });
}

function perimeter(parent: THREE.Group, half: number, blockCount: number, obstacles: Footprint[]): void {
  const random = seededRandom(4471);
  const span = half * 2;
  for (let face = 0; face < 4; face++) {
    const group = new THREE.Group();
    group.rotation.y = face * Math.PI / 2;
    parent.add(group);
    const edge = new Model(group, false);
    edge.box(0xa49781, 0, 0.041, half - 0.93, span - 2.68, 0.143, 1.86, undefined, painted('granite'));
    edge.ground(0xbbad94, 0, 0.115, half - 0.98, span - 2.68, 1.73, painted('granite'));
    edge.box(0x756d66, 0, 0.158, half - 0.19, span - 0.31, 0.34, 0.34, undefined, painted('brick'));
    edge.box(0xb6aa8e, 0, 0.322, half - 0.19, span - 0.19, 0.105, 0.41, undefined, painted('granite'));
    for (let u = -half + 1.8; u < half; u += 4.9) {
      edge.box(0x878576, u, 0.258, half - 0.25, 0.39, 0.53, 0.45, undefined, painted('brick'));
      edge.box(0xb9ab8e, u, 0.54, half - 0.25, 0.49, 0.09, 0.53, undefined, painted('granite'));
    }

    const sin = Math.round(Math.sin(group.rotation.y));
    const cos = Math.round(Math.cos(group.rotation.y));
    const obstacle = (u: number, z: number, width: number, depth: number) =>
      obstacles.push({ x: u * cos + z * sin, z: z * cos - u * sin,
        width: face % 2 ? depth : width, depth: face % 2 ? width : depth });
    obstacle(0, half - 0.22, span, 0.46);
    const section = span / blockCount;
    for (let tile = 0; tile < blockCount; tile++) {
      const u = -half + (tile + 0.5) * section + (face % 2 ? 9 : -11);
      const z = half - 0.92;
      const scale = 1.37 + random() * 0.26;
      edge.box(0x9c9f77, u, 0.18, z, 4.65, 0.15, 1.38, undefined, painted('brick'));
      edge.ground(0x87915f, u, 0.262, z, 4.45, 1.18, painted('grass'));
      tree(edge, u, 0.262, z, scale, face % 2 ? 'azure' : 'autumn');
      for (const offset of [-1.53, 1.48]) {
        shrub(edge, u + offset, 0.56, z, [0.98, 0.94, 0.95], offset, 'spring');
        flowers(edge, u + offset * 0.69, 0.266, z - 0.32, 0.6, 0xe5b183);
      }
      obstacle(u, z, 4.65, 1.36);
    }
    edge.finish();
  }
}

export function createRoads(parent: THREE.Group, size: number, blockCount: number, roadWidth: number, railZ: number,
  obstacles: Footprint[]): void {
  const group = new THREE.Group();
  const model = new Model(group, false);
  parent.add(group);
  const half = size / 2;
  const block = size / blockCount;
  const lane = roadWidth / 2;
  model.box(0x525e62, 0, -0.435, 0, size, 0.81, size, undefined, painted('asphalt'));
  model.box(0x787b71, 0, -0.907, 0, size + 0.48, 0.155, size + 0.48);
  model.box(0x506665, 0, -1.159, 0, size + 0.86, 0.352, size + 0.86);
  model.ground(asphalt, 0, -0.024, 0, size, size, painted('asphalt'));

  for (let row = 1; row < blockCount; row++) {
    for (let column = 1; column < blockCount; column++) {
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          const x = -half + column * block + side * (lane + 0.84);
          const z = -half + row * block + end * (lane + 0.84);
          model.part('cylinder', charcoal, [x, 0.43, z], [0.165, 0.64, 0.165]);
          model.part('cylinder', 0xb9a27d, [x, 0.638, z], [0.18, 0.067, 0.18]);
          model.part('cylinder', bronze, [x, 0.73, z], [0.189, 0.081, 0.189]);
          obstacles.push({ x, z, width: 0.19, depth: 0.19 });
        }
      }
    }
  }

  for (let axis = 0; axis < 2; axis++) {
    const point = (across: number, along: number): [number, number] =>
      axis === 0 ? [across, along] : [along, across];
    const marking = (color: number, across: number, along: number, width: number, length: number, y = -0.018) => {
      const [x, z] = point(across, along);
      const [w, d] = point(width, length);
      model.ground(color, x, y, z, w, d, painted('road paint'));
    };
    for (let line = 1; line < blockCount; line++) {
      const street = -half + line * block;
      for (let cell = 0; cell < blockCount; cell++) {
        const center = -half + (cell + 0.5) * block;
        for (let offset = -block / 2 + 13.1; offset < block / 2 - 10; offset += 7.7) {
          marking(0xd4b278, street, center + offset, 0.139, 3.65);
        }
        for (const side of [-1, 1]) {
          const [x, z] = point(street + side * (lane - 0.234), center);
          const [w, d] = point(0.46, block - roadWidth);
          model.ground(0x84827a, x, -0.02, z, w, d, painted('granite'));
          marking(0xb8aa93, street + side * (lane - 0.74), center, 0.078, block - roadWidth - 0.93);
          const [dx, dz] = point(street + side * (lane - 0.3), center + 9.8 * side);
          drain(model, dx, dz, axis * Math.PI / 2);
        }
        const [cx, cz] = point(street + ((line + cell) % 2 ? 2.8 : -2.8), center + 6.17);
        if (Math.abs(cz - railZ) > 1.56) cover(model, cx, cz);
      }
      for (let cross = 1; cross < blockCount; cross++) {
        const center = -half + block * cross;
        for (const side of [-1, 1]) {
          for (let bar = -4; bar <= 4; bar++) {
            marking(bar % 3 === 0 ? 0xd7c9ae : 0xf1dec0, street + bar * 1.03, center + side * 7.92, 0.64, 2.29);
          }
          marking(cream, street - side * 2.29, center + side * 10.61, 3.98, 0.19);
        }
      }
    }
  }

  model.ground(0x8b8c81, 0, 0.002, railZ, size, 2.62, painted('granite'));
  for (let x = -half + 0.4; x < half; x += 0.78) {
    model.box(0x82735e, x, 0.006, railZ, 0.139, 0.013, 1.8, undefined, painted('timber'));
  }
  for (const offset of [-0.67, 0.67]) {
    model.box(0x5c6667, 0, 0.015, railZ + offset, size - 0.07, 0.034, 0.112);
    model.box(0xb8b3a0, 0, 0.034, railZ + offset, size - 0.07, 0.014, 0.062);
  }
  const sign = routeSign();
  for (let cell = 0; cell < blockCount; cell++) {
    railStop(model, -half + block * (cell + 0.5) - 3.17, railZ, obstacles, sign);
  }
  model.finish();
  perimeter(parent, half, blockCount, obstacles);
}
