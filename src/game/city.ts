import * as THREE from 'three';
import { townhouse } from '../diorama/architecture';
import { Model, seededRandom } from '../diorama/model';
import { createMarketRow, createTram, planter } from '../diorama/neighborhood';
import { contactShade, streetlamp, type StreetLamp } from '../diorama/streetscape';
import { painted } from '../diorama/surfaces';
import { shrub, tree, type TreePalette } from '../diorama/vegetation';
import { createStreetLighting } from './street-lighting';
import { createWorktable, tableSize } from './worktable';

const blockCount = 4;
const blockSize = 800 / 9;
export const citySize = blockCount * blockSize;
const parkBlock = Math.floor(blockCount / 2);
const firstBlockCenter = (blockSize - citySize) / 2;
const parkCenter = firstBlockCenter + parkBlock * blockSize;
const lawnHeight = 0.035;
const tableInPark = { x: 7.9, y: lawnHeight, z: -1.6 };
export const parkTablePosition = { x: parkCenter + tableInPark.x, y: tableInPark.y, z: parkCenter + tableInPark.z };

const roadWidth = 13;
const lotSize = blockSize - roadWidth;

export interface Footprint {
  x: number;
  z: number;
  width: number;
  depth: number;
}

const roadSurface = 0x4d5555;
const concrete = 0xb8aa94;
const path = 0xd6be9c;
const darkMetal = 0x3a5650;
const wood = 0x8c5f48;
const fallenLeaves: Record<TreePalette, number[]> = {
  spring: [0x698c55, 0x87a15e, 0xa2a66b],
  azure: [0x4d866e, 0x679879, 0x9aab6b],
  autumn: [0xbc783d, 0xd99644, 0xe4b460],
  blossom: [0xbb7770, 0xd4988a, 0xe0b09a],
};

function bench(model: Model, obstacles: Footprint[], x: number, z: number, reverse = false): void {
  const back = reverse ? -1 : 1;
  for (const side of [-0.8, 0.8]) {
    model.box(darkMetal, x + side, 0.31, z, 0.1, 0.52, 0.48);
    model.box(darkMetal, x + side, 0.61, z + back * 0.21, 0.055, 0.74, 0.068);
  }
  for (let slat = -1; slat <= 1; slat++) {
    model.box(wood, x, 0.51, z + slat * 0.16, 1.95, 0.061, 0.144, undefined, painted('timber'));
    model.box(wood, x, 0.65 + (slat + 1) * 0.12, z + back * 0.235, 1.95, 0.102, 0.055, undefined, painted('timber'));
  }
  obstacles.push({ x, z, width: 1.95, depth: 0.5 });
}

function park(parent: THREE.Group, obstacles: Footprint[], lamps: StreetLamp[]): THREE.Group {
  const details = new THREE.Group();
  parent.add(details);
  const model = new Model(details);
  const ground = new Model(parent, false);
  ground.box(0x858665, 0, -0.071, 0, lotSize, 0.2, lotSize);
  ground.ground(0x839c66, 0, lawnHeight, 0, lotSize, lotSize, painted('grass'));
  ground.ground(concrete, 0, 0.038, 0, 10.7, 22.6, painted('pavers'));
  ground.ground(path, 0, 0.043, 0, 6.64, lotSize, painted('pavers'));
  ground.ground(path, 0, 0.046, -8.5, lotSize - 0.02, 5.4, painted('pavers'));
  ground.ground(0xcab799, 0.75, 0.047, -18.44, 26.4, 12, painted('granite'));
  ground.ground(0x9b816e, 0.75, 0.052, -22.7, 26.4, 0.52, painted('pavers'));
  ground.ground(0xd5bd9e, 0, 0.052, 0, 6.82, 6.02, painted('granite'));
  ground.ground(0x998477, 0, 0.057, 0, 5.52, 4.71, painted('granite'));
  ground.ground(0xe0c6a2, 0, 0.061, 0, 5.04, 4.23, painted('pavers'));
  for (const edge of [-1, 1]) {
    ground.ground(0x8e8070, edge * 3.32, 0.048, 0, 0.19, lotSize, painted('granite'));
    ground.ground(0x8e8070, 0, 0.048, -8.5 + edge * 2.68, lotSize, 0.19, painted('granite'));
    ground.ground(concrete, edge * (lotSize / 2 - 0.72), 0.049, 0, 1.44, lotSize, painted('granite'));
    ground.ground(concrete, 0, 0.049, edge * (lotSize / 2 - 0.72), lotSize - 2.88, 1.44, painted('granite'));
  }
  const random = seededRandom(942);

  ground.ground(0xac9280, 0, 0.049, 13.2, 6.63, 0.34, painted('pavers'));
  ground.finish();

  const trees: [number, number, number, TreePalette][] = [
    [-4.2, -3.7, 1.74, 'blossom'], [12.5, 3.6, 1.92, 'autumn'], [-8.6, -10.8, 2.23, 'azure'],
    [12.1, -9.6, 1.97, 'azure'], [-13.7, -14.1, 2.1, 'spring'], [13.4, -17, 2.4, 'autumn'],
    [-8, 5, 2.45, 'autumn'], [9, 4.7, 2.51, 'spring'], [-15.2, 1.9, 1.96, 'spring'],
    [15.5, -0.2, 2.22, 'spring'], [-17.5, -22, 2.43, 'azure'], [18.1, -20.2, 2.53, 'spring'],
    [-24.4, -9.5, 2.71, 'blossom'], [22.2, -6.4, 2.66, 'azure'], [23.5, 14.9, 2.71, 'spring'],
    [-21.6, 13.2, 2.8, 'azure'], [-11.6, 21.5, 2.59, 'spring'], [11.6, 21.7, 2.75, 'autumn'],
  ];
  for (const [x, z, scale, palette] of trees) {
    tree(model, x, lawnHeight, z, scale, palette);
    obstacles.push({ x, z, width: 0.37 * scale, depth: 0.37 * scale });
    const scatter = fallenLeaves[palette];
    for (let index = 0; index < 21; index++) {
      const angle = random() * Math.PI * 2;
      const distance = (0.31 + random() * 0.7) * scale;
      const dx = x + Math.cos(angle) * distance;
      const dz = z + Math.sin(angle) * distance;
      // Fallen leaves can sit over the stone paths as well as the lawn.
      model.part('leaf', scatter[index % scatter.length], [dx, 0.066, dz],
        [0.055 + random() * 0.11, 1, 0.039 + random() * 0.065], [0, angle, 0], false);
    }
  }
  for (const [x, z] of [[-5.5, -8.2], [5.4, -9.9], [-4.4, 4.9], [4.4, 4.9]]) {
    bench(model, obstacles, x, z, z < -9);
  }
  for (const [x, z, direction] of [[-3.7, -5.8, 1], [3.75, -12, -1], [-3.74, -15.3, 1],
    [3.7, 6.4, -1], [10.8, -8.4, -1], [-12.75, -19.5, 1], [14.2, -19.5, -1], [3.7, 18.9, -1]]) {
    const lamp = streetlamp(model, x, 0.048, z, 3.18, direction);
    lamp.position.add(parent.position);
    lamps.push(lamp);
    obstacles.push({ x, z, width: 0.42, depth: 0.42 });
  }
  for (const [x, z] of [[-4.48, -1.1], [4.28, -0.4], [-8.9, -7], [10.1, -15.2], [-9.6, -16.9]]) {
    planter(model, x, 0.05, z, 2.8);
    obstacles.push({ x, z, width: 2.8, depth: 0.48 });
  }

  // A low stone basin and copper fountain mark the park's northeast garden.
  const basinX = 8.51;
  const basinZ = -14.03;
  contactShade(model, basinX, 0.057, basinZ, 6.8, 6.8);
  model.part('cylinder', 0x6d7a72, [basinX, 0.22, basinZ], [4.91, 0.38, 4.91]);
  model.part('cylinder', 0xb6a38b, [basinX, 0.092, basinZ], [5.08, 0.19, 5.08]);
  model.part('cylinder', 0xcbbea2, [basinX, 0.438, basinZ], [5.06, 0.15, 5.06]);
  model.part('cylinder', 0x6a8e86, [basinX, 0.522, basinZ], [4.63, 0.025, 4.63]);
  model.part('cylinder', 0x87a99a, [basinX, 0.539, basinZ], [3.98, 0.014, 3.98]);
  model.part('cylinder', 0x627c69, [basinX, 0.8, basinZ], [0.62, 0.55, 0.62]);
  model.part('cylinder', 0x9b946d, [basinX, 1.08, basinZ], [0.92, 0.14, 0.92]);
  model.part('sphere', 0xd3d6b0, [basinX, 1.236, basinZ], [0.28, 0.19, 0.28]);
  obstacles.push({ x: basinX, z: basinZ, width: 4.9, depth: 4.9 });

  for (const side of [-1, 1]) {
    for (let index = 0; index < 13; index++) {
      const x = side * (4.45 + index * 2.36);
      for (let tuft = -1; tuft <= 1; tuft++) {
        const yaw = random() * Math.PI * 2;
        const offset = x + tuft * 0.78;
        const z = 36.5 + (random() - 0.5) * 0.15;
        shrub(model, offset, 0.35, z, [1.1, 0.94, 0.96], yaw);
        shrub(model, offset + 0.13, 0.64 + random() * 0.13, z, [0.78, 0.67, 0.75], yaw + 0.9,
          (index + tuft) % 4 === 0 ? 'azure' : 'spring');
      }
    }
    obstacles.push({ x: side * 18.6, z: 36.5, width: 30.5, depth: 0.88 });
  }
  model.finish();

  const market = createMarketRow();
  const marketScale = 1.16;
  market.group.scale.setScalar(marketScale);
  market.group.position.set(1.35, 0.043, -25.8);
  parent.add(market.group);
  for (const { x, z, width, depth } of market.footprints) {
    obstacles.push({
      x: market.group.position.x + x * marketScale,
      z: market.group.position.z + z * marketScale,
      width: width * marketScale,
      depth: depth * marketScale,
    });
  }
  const table = createWorktable();
  const { x, y, z } = tableInPark;
  table.position.set(x, y, z);
  parent.add(table);
  obstacles.push({ x, z, width: tableSize.width, depth: tableSize.depth });
  return table;
}

function createBlocks(parent: THREE.Group, obstacles: Footprint[], lamps: StreetLamp[]): void {
  const random = seededRandom(817236);
  const chunkSize = 2;
  const chunkColumns = Math.ceil(blockCount / chunkSize);
  const chunks = Array.from({ length: chunkColumns ** 2 }, () => {
    const group = new THREE.Group();
    parent.add(group);
    return { details: new Model(group), ground: new Model(group, false) };
  });

  for (let blockZ = 0; blockZ < blockCount; blockZ++) {
    for (let blockX = 0; blockX < blockCount; blockX++) {
      if (blockX === parkBlock && blockZ === parkBlock) continue;
      const chunkX = Math.floor(blockX / chunkSize);
      const chunkZ = Math.floor(blockZ / chunkSize);
      const { details, ground } = chunks[chunkZ * chunkColumns + chunkX];
      const x = firstBlockCenter + blockX * blockSize;
      const z = firstBlockCenter + blockZ * blockSize;
      const edge = lotSize / 2;
      ground.box(0x9a8978, x, 0.012, z, lotSize, 0.14, lotSize);
      ground.ground(0x9b9780, x, 0.084, z, lotSize - 3.1, lotSize - 3.1, painted('pavers'));
      for (const side of [-1, 1]) {
        ground.ground(concrete, x + side * (edge - 0.84), 0.09, z, 1.68, lotSize, painted('granite'));
        ground.ground(concrete, x, 0.09, z + side * (edge - 0.84), lotSize - 3.37, 1.68, painted('granite'));
        ground.ground(0xb39c80, x + side * (edge - 1.84), 0.091, z, 0.26, lotSize - 3.4, painted('pavers'));
        ground.ground(0xb39c80, x, 0.091, z + side * (edge - 1.84), lotSize - 3.4, 0.26, painted('pavers'));
      }
      ground.ground(0x8c9a68, x, 0.095, z, 15.3, 19.4, painted('grass'));
      ground.ground(0xc6b399, x, 0.101, z, 2.16, 19.4, painted('granite'));
      for (const lotZ of [-1, 1]) {
        for (const lotX of [-1, 1]) {
          const width = 12 + random() * 6.4;
          const depth = 11.8 + random() * 6.2;
          const homeX = x + lotX * (21 + random() * 5.2);
          const homeZ = z + lotZ * (20.1 + random() * 5.4);
          const facing = random() > 0.44 ? (lotZ === 1 ? 0 : 2) : (lotX === 1 ? 1 : 3);
          townhouse(details, { x: homeX, z: homeZ, width, depth, facing }, random);
          obstacles.push({ x: homeX, z: homeZ, width, depth });
        }
      }
      for (const side of [-1, 1]) {
        const treeX = x + side * (5.5 + random() * 1.05);
        const treeZ = z + side * (5.4 + random() * 2);
        const scale = 1.53 + random() * 0.83;
        const tint = random();
        tree(details, treeX, 0.095, treeZ, scale, tint > 0.85 ? 'autumn' : tint > 0.55 ? 'azure' : 'spring');
        obstacles.push({ x: treeX, z: treeZ, width: 0.28 * scale, depth: 0.28 * scale });
        const lampX = x + side * (edge - 1.16);
        const lampZ = z - side * (edge - 1.15);
        lamps.push(streetlamp(details, lampX, 0.09, lampZ, 3.65, -side));
        obstacles.push({ x: lampX, z: lampZ, width: 0.42, depth: 0.42 });
      }
      const distanceToPark = Math.abs(blockX - parkBlock) + Math.abs(blockZ - parkBlock);
      const streetSides = distanceToPark <= 3 ? [-1, 1] : [(blockX + blockZ) % 2 ? -1 : 1];
      for (const side of streetSides) {
        const width = 8 + random() * 1.8;
        const depth = 7.8 + random() * 3.3;
        const shopZ = z + side * (28 + random() * 1.5);
        townhouse(details, { x, z: shopZ, width, depth, facing: side === 1 ? 0 : 2 }, random);
        obstacles.push({ x, z: shopZ, width, depth });
      }
    }
  }
  for (const { ground, details } of chunks) {
    ground.finish();
    details.finish();
  }
}

function createRoads(parent: THREE.Group): number {
  const group = new THREE.Group();
  const model = new Model(group, false);
  parent.add(group);
  const half = citySize / 2;
  model.box(0x424846, 0, -0.49, 0, citySize, 0.92, citySize);
  model.ground(roadSurface, 0, -0.026, 0, citySize, citySize, painted('asphalt'));

  for (let line = 1; line < blockCount; line++) {
    const street = -half + blockSize * line;
    for (let cell = 0; cell < blockCount; cell++) {
      const start = -half + blockSize * cell + roadWidth / 2 + 3;
      for (let offset = 0; offset < lotSize - 5; offset += 10.1) {
        model.box(0xd0ba85, street, -0.018, start + offset, 0.12, 0.01, 4);
        model.box(0xd0ba85, start + offset, -0.018, street, 4, 0.01, 0.12);
      }
      for (const side of [-1, 1]) {
        const edge = street + side * (roadWidth / 2 - 0.37);
        model.ground(0x817b70, edge, -0.021, start + (lotSize - 6) / 2, 0.34, lotSize - 2, painted('pavers'));
        model.ground(0x817b70, start + (lotSize - 6) / 2, -0.021, edge, lotSize - 2, 0.34, painted('pavers'));
      }
    }
    for (let crossing = 1; crossing < blockCount; crossing++) {
      const center = -half + blockSize * crossing;
      for (const side of [-1, 1]) {
        for (let bar = 0; bar < 7; bar++) {
          const offset = (bar - 3) * 1.26;
          const color = bar % 3 === 0 ? 0xcfc9b8 : 0xe5dac3;
          model.box(color, street + offset, -0.015, center + side * 7.45, 0.65, 0.01, 2.04);
          model.box(color, center + side * 7.45, -0.015, street + offset, 2.04, 0.01, 0.65);
        }
      }
    }
  }

  const railZ = parkCenter - blockSize / 2 - 2.85;
  model.ground(0x777d73, 0, 0.004, railZ, citySize, 2.79, painted('granite'));
  for (const offset of [-0.64, 0.64]) {
    model.box(0xb9b7a2, 0, 0.026, railZ + offset, citySize - 0.09, 0.022, 0.072);
  }
  for (let x = -half + 0.42; x < half; x += 0.89) {
    model.box(0x827a66, x, 0.019, railZ, 0.13, 0.01, 1.63);
  }
  model.finish();
  return railZ;
}

export function createCity() {
  const group = new THREE.Group();
  const obstacles: Footprint[] = [];
  const lamps: StreetLamp[] = [];
  const rail = createRoads(group);
  createBlocks(group, obstacles, lamps);
  const parkGroup = new THREE.Group();
  parkGroup.position.set(parkCenter, 0, parkCenter);
  group.add(parkGroup);
  const parkObstacles: Footprint[] = [];
  const worktable = park(parkGroup, parkObstacles, lamps);
  for (const footprint of parkObstacles) {
    obstacles.push({ ...footprint, x: footprint.x + parkCenter, z: footprint.z + parkCenter });
  }
  const car = createTram(group);
  const tramStartX = parkCenter - 28;
  const tramLimit = citySize / 2 - 3;
  car.position.set(tramStartX, 0.04, rail);
  // A baked contact patch follows the tram without invalidating the park's shadow map.
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.55, 1.54),
    new THREE.MeshBasicMaterial({ color: 0x303d36, transparent: true, opacity: 0.32, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.006;
  car.add(contact);
  return {
    group,
    obstacles,
    worktable,
    updateLighting: createStreetLighting(group, lamps),
    update(time: number) {
      car.position.x = ((time * 8 + tramStartX + tramLimit) % (2 * tramLimit)) - tramLimit;
    },
  };
}
