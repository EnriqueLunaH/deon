import * as THREE from 'three';
import { Model, seededRandom } from '../diorama/model';
import { createMarketRow, createTram, planter, tree } from '../diorama/neighborhood';
import { createWorktable, tableSize } from './worktable';

export const citySize = 800;
const lawnHeight = 0.035;
export const parkTablePosition = { x: 7.9, y: lawnHeight, z: -1.6 };

const blockCount = 9;
const blockSize = citySize / blockCount;
const roadWidth = 13;
const lotSize = blockSize - roadWidth;

export interface Footprint {
  x: number;
  z: number;
  width: number;
  depth: number;
}

const roadSurface = 0x6f7c72;
const concrete = 0xc4b498;
const path = 0xcbb68d;
const darkMetal = 0x3a5650;
const wood = 0x8c5f48;
const hedge = 0x68845a;
const roofing = [0x9c4d3d, 0x557b71, 0x6d766b, 0xad6850, 0x818569];
const stucco = [0xe3c798, 0xb68673, 0xc9ae83, 0xabb6a0, 0xd5beaa, 0xceaa7a];

function bench(model: Model, obstacles: Footprint[], x: number, z: number, reverse = false): void {
  const back = reverse ? -1 : 1;
  for (const side of [-0.8, 0.8]) {
    model.box(darkMetal, x + side, 0.31, z, 0.1, 0.52, 0.48);
    model.box(darkMetal, x + side, 0.61, z + back * 0.21, 0.055, 0.74, 0.068);
  }
  for (let slat = -1; slat <= 1; slat++) {
    model.box(wood, x, 0.51, z + slat * 0.16, 1.95, 0.061, 0.144);
    model.box(wood, x, 0.65 + (slat + 1) * 0.12, z + back * 0.235, 1.95, 0.102, 0.055);
  }
  obstacles.push({ x, z, width: 1.95, depth: 0.5 });
}

function lamp(model: Model, x: number, z: number, height: number): void {
  model.part('cylinder', darkMetal, [x, height / 2, z], [0.12, height, 0.12]);
  model.part('cylinder', darkMetal, [x, 0.22, z], [0.28, 0.44, 0.28]);
  model.box(0xe9cea2, x, height - 0.14, z, 0.35, 0.3, 0.35);
  model.part('cone', darkMetal, [x, height + 0.11, z], [0.61, 0.22, 0.61]);
  model.box(darkMetal, x, height - 0.31, z, 0.44, 0.065, 0.44);
}

function park(parent: THREE.Group, obstacles: Footprint[]): void {
  const details = new THREE.Group();
  parent.add(details);
  const model = new Model(details);
  const ground = new Model(parent, false);
  const lawnThickness = 0.19;
  ground.box(0x839665, 0, lawnHeight - lawnThickness / 2, 0, lotSize, lawnThickness, lotSize);
  ground.box(concrete, 0, 0.024, 0, 10.7, 0.075, 22.6);
  ground.box(path, 0, 0.036, 0, 6.64, 0.066, lotSize - 1);
  ground.box(path, 0, 0.032, -8.5, lotSize - 1, 0.062, 5.4);
  ground.box(0xd4bf9d, 0, 0.052, 0, 6.8, 0.087, 5.96);
  ground.box(0xb69d7b, 0, 0.094, 0, 5.3, 0.015, 4.08);
  ground.box(0xcbba9d, 0, 0.068, -20.83, 19.5, 0.079, 3.4);
  const random = seededRandom(942);

  for (let row = -5; row <= 5; row++) {
    for (let column = -6; column <= 6; column++) {
      const color = [0xc7b293, 0xc5ac8e, 0xd0bb9b, 0xbfa589][Math.floor(random() * 4)];
      ground.box(color, column * 0.403 + (row % 2) * 0.1, 0.102, row * 0.385,
        0.386, 0.015, 0.366);
    }
  }
  for (let index = 0; index < 135; index++) {
    const x = random() * 70 - 35;
    const z = random() * 70 - 35;
    if (Math.abs(x) < 4 || Math.abs(z + 8.5) < 2.9 || (Math.abs(x) < 12 && Math.abs(z + 26) < 8)) continue;
    ground.box(index % 2 ? 0x77895f : 0x94a674, x, 0.04, z, 0.3 + random() * 1.5, 0.012, 0.39);
  }
  ground.finish();

  const trees: [number, number, number, boolean][] = [
    [-4.2, -3.7, 1.74, false], [4.85, -4.3, 1.92, true], [-8.6, -10.8, 2.23, true],
    [12.1, -9.6, 1.97, false], [-13.7, -14.1, 2.1, false], [13.4, -17, 2.4, true],
    [-8, 5, 2.45, true], [9, 4.7, 2.51, false], [-15.2, 1.9, 1.96, false],
    [15.5, -0.2, 2.22, false], [-19.2, -24, 2.43, false], [21.1, -19.1, 2.53, false],
  ];
  for (const [x, z, scale, flowering] of trees) {
    tree(model, x, 0.06, z, scale, flowering);
    obstacles.push({ x, z, width: 0.37 * scale, depth: 0.37 * scale });
  }
  for (const [x, z] of [[-5.5, -8.2], [5.4, -9.9], [-4.4, 4.9], [4.4, 4.9]]) {
    bench(model, obstacles, x, z, z < -9);
  }
  for (const [x, z] of [[-3.7, -5.8], [3.75, -12], [-3.74, -15.3], [3.7, 6.4], [10.8, -8.4]]) {
    lamp(model, x, z, 3.5);
    obstacles.push({ x, z, width: 0.28, depth: 0.28 });
  }
  for (const [x, z] of [[-4.48, -1.1], [4.28, -0.4], [-8.9, -7], [10.1, -15.2], [-9.6, -16.9]]) {
    planter(model, x, 0.05, z, 2.8);
    obstacles.push({ x, z, width: 2.8, depth: 0.48 });
  }

  // A low stone basin and copper fountain mark the park's northeast garden.
  const basinX = 8.51;
  const basinZ = -14.03;
  model.part('cylinder', 0x9d9780, [basinX, 0.255, basinZ], [4.95, 0.49, 4.95]);
  model.part('cylinder', 0x9fba9a, [basinX, 0.508, basinZ], [4.39, 0.025, 4.39]);
  model.part('cylinder', 0x799b8b, [basinX, 0.527, basinZ], [3.85, 0.014, 3.85]);
  model.part('cylinder', 0x6f9080, [basinX, 0.68, basinZ], [0.62, 0.51, 0.62]);
  model.part('cylinder', 0x9aaa89, [basinX, 0.94, basinZ], [0.86, 0.11, 0.86]);
  model.part('sphere', 0xcbd5b7, [basinX, 1.055, basinZ], [0.28, 0.19, 0.28]);
  obstacles.push({ x: basinX, z: basinZ, width: 4.9, depth: 4.9 });

  for (const side of [-1, 1]) {
    for (let index = 0; index < 13; index++) {
      const x = side * (4.45 + index * 2.36);
      model.box(hedge, x, 0.46, 36.5, 2.32, 0.81, 0.89);
      model.part('leaf', 0x829368, [x, 0.79, 36.51], [2.29, 0.59, 0.94]);
    }
    obstacles.push({ x: side * 18.6, z: 36.5, width: 30.5, depth: 0.88 });
  }
  model.finish();

  const market = createMarketRow();
  market.scale.setScalar(1.16);
  market.position.set(1.35, 0.078, -25.8);
  parent.add(market);
  obstacles.push({ x: 0.48, z: -29.04, width: 16.95, depth: 10.85 });
  const table = createWorktable();
  const { x, y, z } = parkTablePosition;
  table.position.set(x, y, z);
  parent.add(table);
  obstacles.push({ x, z, width: tableSize.width, depth: tableSize.depth });
}

function building(model: Model, obstacles: Footprint[], random: () => number, x: number, z: number): void {
  const width = 16 + random() * 11;
  const depth = 16 + random() * 10;
  const stories = 2 + Math.floor(random() * 3);
  const height = 2.83 * stories;
  const walls = stucco[Math.floor(random() * stucco.length)];
  const roof = roofing[Math.floor(random() * roofing.length)];
  const trim = random() > 0.5 ? wood : darkMetal;
  const front = z + depth / 2;
  model.box(walls, x, height / 2 + 0.09, z, width, height, depth);
  model.box(trim, x, 0.48, z, width + 0.1, 0.74, depth + 0.1);
  model.box(roof, x, height + 0.21, z, width + 0.63, 0.45, depth + 0.61);
  if (random() > 0.43) {
    const roofDepth = depth + 0.51;
    for (const direction of [-1, 1]) {
      model.box(roof, x, height + 0.45 + roofDepth * 0.055, z + direction * roofDepth * 0.25,
        width + 1.2, 0.25, roofDepth * 0.52, [direction * 0.23, 0, 0]);
    }
  } else {
    model.box(concrete, x, height + 1.03, z, 3.4, 1.3, 3.8);
    model.box(roof, x, height + 1.77, z, 3.65, 0.13, 4.05);
  }
  model.box(trim, x, 1.45, front + 0.06, 2.44, 2.75, 0.2);
  model.box(0x527673, x, 1.49, front + 0.181, 1.98, 2.32, 0.07);
  for (let floor = 0; floor < stories; floor++) {
    const y = 1.53 + floor * 2.83;
    const glass = floor ? 0x66837b : 0xb69369;
    for (const direction of [-1, 1]) {
      for (const offset of [-0.31, 0.31]) {
        model.box(trim, x + width * offset, y, z + direction * (depth / 2 + 0.035), 2.45, 1.57, 0.14);
        model.box(glass, x + width * offset, y, z + direction * (depth / 2 + 0.126), 2.09, 1.24, 0.067);
        model.box(trim, x + direction * width / 2, y, z + depth * offset, 0.14, 1.57, 2.54);
        model.box(glass, x + direction * (width / 2 + 0.103), y, z + depth * offset, 0.068, 1.24, 2.22);
      }
    }
  }
  model.box(roof, x, 2.65, front + 0.64, Math.min(width - 1, 12), 0.22, 1.53, [0.18, 0, 0]);
  obstacles.push({ x, z, width, depth });
}

function createBlocks(parent: THREE.Group, obstacles: Footprint[]): void {
  const random = seededRandom(817236);
  const half = (blockCount - 1) / 2;
  const chunkSize = 3;
  const chunkColumns = Math.ceil(blockCount / chunkSize);
  const chunks = Array.from({ length: chunkColumns ** 2 }, () => {
    const group = new THREE.Group();
    parent.add(group);
    return new Model(group);
  });

  for (let blockZ = -half; blockZ <= half; blockZ++) {
    for (let blockX = -half; blockX <= half; blockX++) {
      if (blockX === 0 && blockZ === 0) continue;
      const chunkX = Math.floor((blockX + half) / chunkSize);
      const chunkZ = Math.floor((blockZ + half) / chunkSize);
      const model = chunks[chunkZ * chunkColumns + chunkX];
      const x = blockX * blockSize;
      const z = blockZ * blockSize;
      model.box(concrete, x, 0.022, z, lotSize, 0.11, lotSize);
      model.box(0x96a183, x, 0.059, z, lotSize - 3, 0.057, lotSize - 3);
      for (const lotZ of [-1, 1]) {
        for (const lotX of [-1, 1]) {
          building(model, obstacles, random, x + lotX * (16 + random() * 3), z + lotZ * (16 + random() * 3));
        }
      }
      for (const side of [-1, 1]) {
        const treeX = x + side * (28 + random() * 4);
        const scale = 1.5 + random() * 1.05;
        tree(model, treeX, 0.087, z + 34, scale, random() > 0.8);
        obstacles.push({ x: treeX, z: z + 34, width: 0.28 * scale, depth: 0.28 * scale });
      }
      lamp(model, x + lotSize / 2 - 0.85, z + lotSize / 2 - 0.85, 4.3);
    }
  }
  chunks.forEach(model => model.finish());
}

function createRoads(parent: THREE.Group): number {
  const group = new THREE.Group();
  const model = new Model(group, false);
  parent.add(group);
  const half = citySize / 2;
  model.box(roadSurface, 0, -0.49, 0, citySize, 0.92, citySize);

  for (let line = 1; line < blockCount; line++) {
    const street = -half + blockSize * line;
    for (let cell = 0; cell < blockCount; cell++) {
      const start = -half + blockSize * cell + roadWidth / 2 + 3;
      for (let offset = 0; offset < lotSize - 5; offset += 9) {
        model.box(0xd8cba4, street, -0.01, start + offset, 0.11, 0.019, 4);
        model.box(0xd8cba4, start + offset, -0.01, street, 4, 0.019, 0.11);
      }
    }
    for (const side of [-1, 1]) {
      for (let bar = 0; bar < 7; bar++) {
        const offset = (bar - 3) * 1.28;
        model.box(0xdad4b9, street + offset, -0.008, -blockSize / 2 + side * 7.5, 0.64, 0.025, 1.82);
        model.box(0xdad4b9, -blockSize / 2 + side * 7.5, -0.008, street + offset, 1.82, 0.025, 0.64);
      }
    }
  }

  const railZ = -blockSize / 2 - 2.85;
  model.box(0x68776f, 0, -0.005, railZ, citySize, 0.047, 2.79);
  for (const offset of [-0.64, 0.64]) {
    model.box(0xb9b7a2, 0, 0.026, railZ + offset, citySize - 0.09, 0.022, 0.072);
  }
  for (let x = -half + 0.42; x < half; x += 0.89) {
    model.box(0x827a66, x, 0.019, railZ, 0.13, 0.01, 1.63);
  }
  model.finish();
  return railZ;
}

export function createCity(): { group: THREE.Group; obstacles: Footprint[]; update: (time: number) => void } {
  const group = new THREE.Group();
  const obstacles: Footprint[] = [];
  const rail = createRoads(group);
  createBlocks(group, obstacles);
  park(group, obstacles);
  const car = createTram(group);
  car.position.set(-28, 0.04, rail);
  // A baked contact patch follows the tram without invalidating the park's shadow map.
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.55, 1.54),
    new THREE.MeshBasicMaterial({ color: 0x303d36, transparent: true, opacity: 0.32, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.006;
  car.add(contact);
  return {
    group,
    obstacles,
    update(time) {
      car.position.x = ((time * 8 + 369) % 794) - 397;
    },
  };
}
