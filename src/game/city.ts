import * as THREE from 'three';
import { createDistrict } from '../diorama/districts';
import { Model, seededRandom } from '../diorama/model';
import { createMarketRow, createTram, planter } from '../diorama/neighborhood';
import { createRoads } from '../diorama/roads';
import { bench, cedar, contactShade, lantern, streetlamp, tileRoof, type StreetLamp } from '../diorama/streetscape';
import { painted } from '../diorama/surfaces';
import { flowers, scatteredLeaves, shrub, tree, type TreePalette } from '../diorama/vegetation';
import { createDistrictLife, createParkLife, type LifeUpdate } from './city-life';
import type { RepairSite } from './repair-navigation';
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

const concrete = 0xc6b7a1;
const path = 0xd4b897;
const waterRipple = new THREE.RingGeometry(0.483, 0.5, 36).rotateX(-Math.PI / 2);

function gardenPavilion(model: Model, x: number, z: number, obstacles: Footprint[]): void {
  model.part('bevel', 0xa99880, [x, 0.099, z], [5.16, 0.18, 4.18], undefined, true, painted('granite'));
  model.ground(0xc7b597, x, 0.192, z, 4.99, 4, painted('pavers'));
  for (const dx of [-2.05, 2.05]) {
    for (const dz of [-1.5, 1.5]) {
      model.box(0x71817a, x + dx, 0.3, z + dz, 0.34, 0.23, 0.34, undefined, painted('granite'));
      model.box(cedar, x + dx, 1.51, z + dz, 0.2, 2.48, 0.2, undefined, painted('timber'));
      model.beam(cedar, 0.092, [x + dx, 2.21, z + dz], [x + dx * 0.78, 2.7, z + dz]);
      obstacles.push({ x: x + dx, z: z + dz, width: 0.34, depth: 0.34 });
    }
  }
  model.box(cedar, x, 2.77, z, 4.67, 0.16, 3.64, undefined, painted('timber'));
  tileRoof(model, x, 2.86, z, 5.32, 4.34, 0x5c8076, 0.35, true);
  lantern(model, x, 2.35, z + 0.97, 0.87);
  bench(model, x, 0.191, z - 1.54);
  obstacles.push({ x, z: z - 1.54, width: 1.98, depth: 0.53 });
}

function park(parent: THREE.Group, obstacles: Footprint[], lamps: StreetLamp[], repairSites: RepairSite[]): THREE.Group {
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
    ground.ground(0xa88f7a, edge * 27.65, 0.041, 0, 3.67, 55.4, painted('brick'));
    ground.ground(0xc9b293, edge * 27.65, 0.045, 0, 2.98, 55.4, painted('granite'));
  }
  ground.ground(0xad8f74, 0, 0.041, 26.9, 58.95, 3.47, painted('brick'));
  ground.ground(0xd6ba99, 0, 0.047, 26.9, 57.4, 2.81, painted('granite'));
  ground.ground(0xcbb69b, 0, 0.046, -35.25, lotSize - 2.94, 2.44, painted('granite'));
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
    [-32.2, -30.1, 2.18, 'spring'], [31.6, -30.1, 2.12, 'blossom'], [-33.3, -14.5, 2.42, 'autumn'],
    [32.1, -13.1, 2.52, 'azure'], [-32.4, 11.6, 2.06, 'blossom'], [33.8, 14.3, 2.71, 'spring'],
    [-19.1, 31.7, 2.28, 'autumn'], [19.2, 32.4, 2.36, 'spring'], [-8.2, 31.1, 1.89, 'azure'],
    [8.8, 32.7, 1.94, 'blossom'],
  ];
  for (const [x, z, scale, palette] of trees) {
    tree(model, x, lawnHeight, z, scale, palette);
    obstacles.push({ x, z, width: 0.37 * scale, depth: 0.37 * scale });
    scatteredLeaves(model, x, 0.066, z, scale, palette, random, 23);
  }
  for (const [x, z, direction] of [[-5.5, -8.2, 1], [5.4, -9.9, 0], [-4.4, 4.9, 1], [4.4, 4.9, 1],
    [-21.3, 24.6, 0], [22.4, 24.6, 0], [-31.2, -16.9, 1], [31.2, -17.6, 1], [-12.2, -33.4, 1]]) {
    bench(model, x, 0.05, z, direction * Math.PI);
    obstacles.push({ x, z, width: 1.98, depth: 0.54 });
  }
  for (const [x, z, direction] of [[-3.7, -5.8, 1], [3.75, -12, -1], [-3.74, -15.3, 1],
    [3.7, 6.4, -1], [10.8, -8.4, -1], [-12.75, -19.5, 1], [14.2, -19.5, -1], [3.7, 18.9, -1],
    [-29.72, 1.48, 1], [29.75, 1.48, -1], [-17.5, 28.73, 2], [17.5, 28.73, 2],
    [-26.2, -32.64, 2], [22.8, -32.64, 2]]) {
    const lamp = streetlamp(model, x, 0.048, z, 3.18, direction * Math.PI / 2, 'garden');
    lamp.position.add(parent.position);
    lamps.push(lamp);
    obstacles.push({ x, z, width: 0.42, depth: 0.42 });
  }
  for (const [x, z] of [[-4.48, -1.1], [4.28, -0.4], [-8.9, -7], [10.1, -15.2], [-9.6, -16.9]]) {
    planter(model, x, 0.05, z, 2.8);
    obstacles.push({ x, z, width: 2.8, depth: 0.48 });
  }
  for (const [x, z, direction] of [[-4.9, -11.9, 0], [16.2, -13.65, 1], [-31.6, 5.9, 1],
    [31.65, -4.8, 1], [-17.7, 28.9, 0], [13.5, 29.6, 0], [19, -32, 0], [-19.4, -31.5, 0]]) {
    planter(model, x, 0.044, z, 3.64, direction * Math.PI / 2);
    obstacles.push({ x, z, width: direction ? 0.54 : 3.7, depth: direction ? 3.7 : 0.54 });
    for (let patch = -2; patch <= 2; patch++) {
      flowers(model, x + (direction ? 0.68 : patch * 0.57), 0.038, z + (direction ? patch * 0.57 : 0.71),
        1.08, patch % 2 ? 0xe5b676 : 0xce8894);
    }
  }
  gardenPavilion(model, -18.2, 20.9, obstacles);

  // A low stone basin and copper fountain mark the park's northeast garden.
  const basinX = 8.51;
  const basinZ = -14.03;
  contactShade(model, basinX, 0.057, basinZ, 6.8, 6.8);
  model.part('cylinder', 0x6d7a72, [basinX, 0.22, basinZ], [4.91, 0.38, 4.91]);
  model.part('cylinder', 0xb6a38b, [basinX, 0.092, basinZ], [5.08, 0.19, 5.08]);
  model.part('cylinder', 0xcbbea2, [basinX, 0.438, basinZ], [5.06, 0.15, 5.06]);
  model.part('cylinder', 0x58867e, [basinX, 0.522, basinZ], [4.74, 0.025, 4.74]);
  for (const [index, width] of [1.17, 2.21, 3.28, 4.12].entries()) {
    model.part(waterRipple, index % 2 ? 0x82aba2 : 0x9db8a6, [basinX, 0.537, basinZ], [width, 1, width],
      undefined, false);
  }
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
  market.entrances.forEach(({ x, z, width, name }, index) => repairSites.push({ id: `P-${index + 1}`, shop: name,
    x: parent.position.x + market.group.position.x + x * marketScale,
    z: parent.position.z + market.group.position.z + z * marketScale, y: 0.047, yaw: 0, width: width * marketScale }));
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

export function createCity() {
  const group = new THREE.Group();
  const obstacles: Footprint[] = [];
  const lamps: StreetLamp[] = [];
  const repairSites: RepairSite[] = [];
  const neighborhoods: LifeUpdate[] = [];
  const rail = parkCenter - blockSize / 2 - 2.85;
  createRoads(group, citySize, blockCount, roadWidth, rail, obstacles);
  const streetObstacles = [...obstacles];
  for (let row = 0; row < blockCount; row++) {
    for (let column = 0; column < blockCount; column++) {
      if (row === parkBlock && column === parkBlock) continue;
      const district = createDistrict(column, row, lotSize);
      const x = firstBlockCenter + column * blockSize;
      const z = firstBlockCenter + row * blockSize;
      district.group.position.set(x, 0, z);
      group.add(district.group);
      for (const site of district.repairSites) repairSites.push({ ...site, x: site.x + x, z: site.z + z });
      const towardPark = Math.abs(parkBlock - column) > Math.abs(parkBlock - row)
        ? (column < parkBlock ? 1 : 3) : (row < parkBlock ? 0 : 2);
      const sidewalkObstacles = streetObstacles.filter(item => Math.abs(item.x - x) < (lotSize + item.width) / 2 + 1 &&
        Math.abs(item.z - z) < (lotSize + item.depth) / 2 + 1).map(item => ({ ...item, x: item.x - x, z: item.z - z }));
      neighborhoods.push(createDistrictLife(district.group, [...district.obstacles, ...sidewalkObstacles], lotSize, district.pavement,
        towardPark, row * blockCount + column));
      for (const item of district.obstacles) obstacles.push({ ...item, x: item.x + x, z: item.z + z });
      for (const lamp of district.lamps) {
        lamp.position.add(district.group.position);
        lamps.push(lamp);
      }
    }
  }
  const parkGroup = new THREE.Group();
  parkGroup.position.set(parkCenter, 0, parkCenter);
  group.add(parkGroup);
  const parkObstacles: Footprint[] = [];
  const worktable = park(parkGroup, parkObstacles, lamps, repairSites);
  neighborhoods.push(createParkLife(parkGroup, parkObstacles));
  for (const footprint of parkObstacles) {
    obstacles.push({ ...footprint, x: footprint.x + parkCenter, z: footprint.z + parkCenter });
  }
  const car = createTram(group);
  const tramStartX = parkCenter - 28;
  const tramLimit = citySize / 2 - 3;
  car.position.set(tramStartX, 0.04, rail);
  const tramShade = new Model(car, false);
  contactShade(tramShade, 0, 0.008, 0, 5.2, 2.01, true);
  tramShade.finish();
  return {
    group,
    obstacles,
    worktable,
    repairSites,
    map: { size: citySize, blockSize, parkCenter, lotSize },
    updateLighting: createStreetLighting(group, lamps),
    update(time: number, camera: THREE.Vector3) {
      car.position.x = ((time * 8 + tramStartX + tramLimit) % (2 * tramLimit)) - tramLimit;
      for (const update of neighborhoods) update(time, camera);
    },
  };
}
