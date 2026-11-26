import * as THREE from 'three';
import type { Footprint } from '../game/city';
import type { RepairSite } from '../game/repair-navigation';
import { shopName, townhouse, type Colorway, type ShopSign } from './architecture';
import { Model, seededRandom } from './model';
import { planter } from './neighborhood';
import { bench, cedar, charcoal, contactShade, lantern, streetlamp, tileRoof, utilityLine, type StreetLamp } from './streetscape';
import { painted, windowLight } from './surfaces';
import { flowers, scatteredLeaves, shrub, tree, type TreePalette } from './vegetation';

const districts = [
  ['workshops', 'homes', 'market', 'gardens'],
  ['homes', 'gardens', 'market', 'workshops'],
  ['gardens', 'workshops', 'gardens', 'market'],
  ['homes', 'market', 'gardens', 'homes'],
] as const;

interface DistrictFinish {
  walls: readonly Colorway[];
  shops: readonly ShopSign[];
  landmark: ShopSign;
  canopy: TreePalette;
  paving: number;
  kerb: number;
}

const finishes: Record<typeof districts[number][number], DistrictFinish> = {
  workshops: {
    walls: ['indigo', 'persimmon', 'jade', 'ivory'],
    shops: ['radio', 'bikes', 'print'], landmark: 'crafts', canopy: 'azure', paving: 0xae9f8e, kerb: 0xaaad9f,
  },
  homes: {
    walls: ['ivory', 'ochre', 'jade', 'rose'],
    shops: ['rice', 'bakery', 'cafe'], landmark: 'inn', canopy: 'autumn', paving: 0xc8ad8e, kerb: 0xc5b49a,
  },
  market: {
    walls: ['persimmon', 'jade', 'ochre', 'indigo'],
    shops: ['tea', 'rice', 'bakery', 'crafts'], landmark: 'tea', canopy: 'spring', paving: 0xb88975, kerb: 0xc2ad94,
  },
  gardens: {
    walls: ['rose', 'ivory', 'jade', 'indigo'],
    shops: ['flowers', 'books', 'cafe'], landmark: 'bath', canopy: 'blossom', paving: 0xb7ac98, kerb: 0xc4b2a7,
  },
};

const pavement = 0.11;
const trimStone = 0xe1caa5;

function treeWell(model: Model, obstacles: Footprint[], x: number, z: number, scale: number,
  canopy: TreePalette, random: () => number): void {
  const width = 1.54 * scale;
  contactShade(model, x, pavement + 0.014, z, width + 0.7, width + 0.7, true);
  model.part('bevel', 0xb19e7f, [x, pavement + 0.075, z], [width, 0.15, width], undefined, true, painted('granite'));
  model.ground(0x7d7451, x, pavement + 0.155, z, width - 0.24, width - 0.24, painted('grass'));
  tree(model, x, pavement + 0.155, z, scale, canopy);
  scatteredLeaves(model, x, pavement + 0.017, z, scale * 1.29, canopy, random, 19);
  for (const side of [-1, 1]) {
    flowers(model, x + side * width * 0.28, pavement + 0.157, z + side * width * 0.26, 0.78,
      side < 0 ? 0xf0c57f : 0xcd7b83);
  }
  obstacles.push({ x, z, width: width - 0.1, depth: width - 0.1 });
}

function crate(model: Model, x: number, y: number, z: number, fill: number): void {
  model.part('bevel', 0x9c6847, [x, y + 0.19, z], [0.74, 0.38, 0.63], undefined, true, painted('timber'));
  model.box(0x836047, x, y + 0.38, z, 0.67, 0.028, 0.57);
  for (const edge of [-1, 1]) {
    model.box(0xc59d6d, x, y + 0.32, z + edge * 0.318, 0.75, 0.069, 0.051);
  }
  for (const dx of [-0.22, 0, 0.22]) {
    for (const dz of [-0.13, 0.13]) {
      model.part('bud', fill, [x + dx, y + 0.408, z + dz], [0.16, 0.14, 0.16], undefined, false);
    }
  }
}

function vendingMachine(model: Model, x: number, z: number, yaw: number, color: number): void {
  const at = (u: number, y: number, v: number): [number, number, number] =>
    [x + u * Math.cos(yaw) + v * Math.sin(yaw), pavement + y, z - u * Math.sin(yaw) + v * Math.cos(yaw)];
  const angle: [number, number, number] = [0, yaw, 0];
  model.part('bevel', color, at(0, 0.9, 0), [0.89, 1.8, 0.65], angle);
  model.part('box', charcoal, at(0, 0.09, 0), [0.88, 0.18, 0.64], angle);
  model.part('box', 0xe3cfa2, at(0, 1.31, 0.334), [0.73, 0.82, 0.047], angle);
  model.part('box', 0xffdeb2, at(-0.056, 1.38, 0.365), [0.55, 0.55, 0.024], angle, false, windowLight());
  for (let row = 0; row < 3; row++) {
    model.part('box', 0x66766a, at(-0.056, 1.13 + row * 0.19, 0.382), [0.55, 0.022, 0.048], angle);
    for (let column = 0; column < 5; column++) {
      const tint = [0xbc6957, 0x72968b, 0xd2a664, 0x69879d][(column + row) % 4];
      model.part('box', tint, at((column - 2) * 0.097 - 0.056, 1.187 + row * 0.19, 0.39),
        [0.061, 0.088, 0.031], angle, false);
    }
  }
  model.part('box', charcoal, at(0.295, 0.99, 0.367), [0.091, 0.24, 0.034], angle);
  model.part('box', charcoal, at(-0.035, 0.42, 0.346), [0.54, 0.17, 0.047], angle);
}

function courtyard(model: Model, ground: Model, obstacles: Footprint[], finish: DistrictFinish,
  district: keyof typeof finishes, random: () => number): void {
  const planted = district === 'homes' || district === 'gardens';
  ground.ground(planted ? 0xd5bd98 : 0xcbb6a1, 0, pavement, 0, 32, 32, painted('granite'));
  ground.ground(finish.paving, 0, pavement + 0.006, 0, 3.25, 37.6, painted('brick'));
  ground.ground(finish.paving, 0, pavement + 0.009, 0, 34.6, 3.25, painted('brick'));
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = side * 8.75;
      const z = end * 8.75;
      if (planted) {
        ground.box(0xab957a, x, 0.15, z, 10.4, 0.14, 10.4, undefined, painted('brick'));
        ground.ground(0x96a572, x, 0.224, z, 10.04, 10.04, painted('grass'));
        const scale = 1.95 + random() * 0.41;
        tree(model, x + side, 0.224, z + end, scale, side > 0 ? finish.canopy : 'spring');
        obstacles.push({ x: x + side, z: z + end, width: scale * 0.27, depth: scale * 0.27 });
        scatteredLeaves(model, x + side, 0.233, z + end, scale, finish.canopy, random);
        for (let index = -2; index <= 2; index++) {
          shrub(model, x + index * 1.36, 0.52 + random() * 0.18, z - end * 3.46, [1.77, 1.28, 1.57],
            index * 0.73, index % 2 ? 'azure' : 'spring');
          flowers(model, x + index * 1.36, 0.236, z - end * 4.55, 0.89,
            district === 'gardens' ? 0xcc859b : 0xe5b36d);
        }
        obstacles.push({ x, z: z - end * 3.46, width: 6.95, depth: 1.4 });
        bench(model, x, pavement, z - end * 6.02, end === 1 ? Math.PI : 0);
        obstacles.push({ x, z: z - end * 6.02, width: 1.98, depth: 0.53 });
      } else if (side === end) {
        treeWell(model, obstacles, x + side * 1.8, z + end * 1.8, 1.82, finish.canopy, random);
        planter(model, x - side * 1.15, pavement, z - end * 3.12, 3.4, 0, 'spring');
        obstacles.push({ x: x - side * 1.15, z: z - end * 3.12, width: 3.43, depth: 0.52 });
        const benchX = x - side * 2.6;
        const benchZ = z + end * 1.3;
        bench(model, benchX, pavement, benchZ, end > 0 ? Math.PI : 0);
        obstacles.push({ x: benchX, z: benchZ, width: 1.98, depth: 0.54 });
      } else {
        const workshop = district === 'workshops';
        const roof = workshop ? 0x688482 : 0xb06551;
        ground.ground(0xbda489, x, pavement + 0.004, z, 7.32, 5.7, painted('brick'));
        for (const dx of [-2.94, 2.94]) {
          for (const dz of [-1.99, 1.99]) {
            model.box(cedar, x + dx, 1.44, z + dz, 0.17, 2.65, 0.17, undefined, painted('timber'));
            obstacles.push({ x: x + dx, z: z + dz, width: 0.19, depth: 0.19 });
          }
        }
        tileRoof(model, x, 2.79, z, 7.05, 5.18, roof, 0.27);
        model.box(cedar, x, 0.62, z + end * 1.43, 5.24, 1.02, 0.83, undefined, painted('timber'));
        model.box(0xcb9b70, x, 1.14, z + end * 1.43, 5.39, 0.11, 0.97, undefined, painted('timber'));
        obstacles.push({ x, z: z + end * 1.43, width: 5.39, depth: 0.97 });
        for (let index = 0; index < 4; index++) {
          const dx = x + (index - 1.5) * 1.12;
          const dz = z + end * 1.43;
          if (workshop) {
            model.part('bevel', 0x869587, [dx, 1.39, dz], [0.74, 0.39, 0.53], undefined, true, painted('metal'));
            model.box(0xc2a782, dx, 1.597, dz, 0.81, 0.07, 0.6);
            model.box(charcoal, dx, 1.38, dz - end * 0.277, 0.26, 0.081, 0.04);
          } else {
            crate(model, dx, 1.195, dz, [0xce8b46, 0xa3ae61, 0xbb6650, 0xd5b061][index]);
          }
        }
        lantern(model, x, 2.29, z - end * 1.53, 0.86);
        contactShade(model, x, pavement + 0.017, z, 8.09, 6.45, true);
      }
    }
  }
}

export function createDistrict(column: number, row: number, lotSize: number) {
  const key = districts[row][column];
  const finish = finishes[key];
  const random = seededRandom(817236 + (column + row * 4) * 7867);
  const group = new THREE.Group();
  const model = new Model(group);
  const ground = new Model(group, false);
  const obstacles: Footprint[] = [];
  const repairSites: RepairSite[] = [];
  const lamps: StreetLamp[] = [];
  const edge = lotSize / 2;
  ground.box(0x92836e, 0, 0.018, 0, lotSize, 0.17, lotSize, undefined, painted('granite'));
  ground.ground(finish.paving, 0, 0.105, 0, lotSize - 0.045, lotSize - 0.045, painted('pavers'));

  const landmarkSide = (column * 3 + row * 2 + 2) % 4;
  for (let face = 0; face < 4; face++) {
    const yaw = face * Math.PI / 2;
    const sin = Math.round(Math.sin(yaw));
    const cos = Math.round(Math.cos(yaw));
    const at = (u: number, y: number, v: number): [number, number, number] => [u * cos + v * sin, y, -u * sin + v * cos];
    const surface = (color: number, y: number, v: number, w: number, d: number, material: THREE.Material, u = 0) =>
      ground.part('ground', color, at(u, y, v), [w, 1, d], [0, yaw, 0], false, material);
    const addObstacle = (x: number, z: number, width: number, depth: number) =>
      obstacles.push({ x, z, width: face % 2 === 0 ? width : depth, depth: face % 2 === 0 ? depth : width });
    const frontage = face % 2 === 0 ? lotSize : lotSize - 10.12;
    surface(finish.kerb, pavement, edge - 2.52, frontage, 5.04, painted('granite'));
    surface(0xba9d81, 0.116, edge - 4.76, frontage, 0.31, painted('brick'));
    ground.part('box', trimStone, at(0, 0.079, edge - 0.139), [face % 2 === 0 ? lotSize : lotSize - 0.568, 0.11, 0.273],
      [0, yaw, 0], false, painted('granite'));

    // The short rows stop before the corners to leave alleys into the courtyard.
    const doors = face % 2 === 0 ? [-26.2, -8.9, 8.5, 25.9] : [-12.6, 0, 12.6];
    doors.forEach((u, index) => {
      const width = (face % 2 === 0 ? 11.12 : 8.64) + random() * 1.63;
      const depth = 8.55 + random() * 2.23;
      const wall = edge - 6.1 - random() * 0.49;
      const [x, , z] = at(u, pavement, wall - depth / 2);
      const landmark = face === landmarkSide && index === 1;
      const colorway = finish.walls[(column + row + face + index) % finish.walls.length];
      const sign = landmark ? finish.landmark : finish.shops[(face + index) % finish.shops.length];
      const workshop = key === 'workshops' && index % 2 === 0;
      const home = (key === 'homes' && index !== 1) || (key === 'gardens' && index % 2 === 1);
      const kind = landmark ? 'landmark' : workshop ? 'workshop' : home ? 'house' : 'shop';
      townhouse(model, { x, z, width, depth, facing: face, kind, colorway, sign }, random);
      addObstacle(x, z, width + 0.16, depth + 0.16);
      const [doorX, doorY, doorZ] = at(u, pavement, wall);
      repairSites.push({ id: `${row + 1}${column + 1}-${face + 1}${index + 1}`, shop: kind === 'house' ? undefined : shopName(sign),
        x: doorX, y: doorY, z: doorZ, yaw, width });
      surface(0xd2b695, 0.113, wall + 0.95, width * 0.9, 1.88, painted('brick'), u);
      if ((index + face) % 2 === 1) {
        const [px, py, pz] = at(u - width * 0.34, pavement + 0.01, wall + 1.24);
        planter(model, px, py, pz, landmark ? 2.3 : 1.64, yaw, finish.canopy === 'blossom' ? 'azure' : 'spring');
        addObstacle(px, pz, landmark ? 2.36 : 1.7, 0.53);
      }
      if (key === 'market' && index % 2 === 0) {
        for (let item = 0; item < 3; item++) {
          const [cx, cy, cz] = at(u + width * 0.15 + item * 0.76, pavement, wall + 1.12);
          crate(model, cx, cy, cz, [0xdd9857, 0x8a9f5e, 0xca7655][item]);
          obstacles.push({ x: cx, z: cz, width: 0.74, depth: 0.63 });
        }
      }
    });

    const treeU = (column + row + face) % 2 === 0 ? -28.8 : 28.8;
    const [tx, , tz] = at(treeU, pavement, edge - 2.77);
    treeWell(model, obstacles, tx, tz, 1.47 + random() * 0.35, finish.canopy, random);
    if (key !== 'workshops') {
      const [qx, , qz] = at(-treeU, pavement, edge - 3.63);
      treeWell(model, obstacles, qx, qz, 1.28 + random() * 0.34, face % 2 ? 'spring' : 'azure', random);
    }
    const [lx, ly, lz] = at(face % 2 === 0 ? 13.8 : -16.4, pavement, edge - 0.99);
    lamps.push(streetlamp(model, lx, ly, lz, key === 'gardens' ? 3.1 : 3.65, yaw, key === 'gardens' ? 'garden' : 'street'));
    addObstacle(lx, lz, 0.42, 0.42);

    const [bx, by, bz] = at(-treeU * 0.66, pavement, edge - 2.35);
    bench(model, bx, by, bz, yaw);
    addObstacle(bx, bz, 1.98, 0.54);
    if (face === landmarkSide || (key === 'workshops' && face % 2 === 0)) {
      const props = at(3.04, pavement, edge - 5.43);
      vendingMachine(model, props[0], props[2], yaw, face % 2 ? 0x569087 : 0xbe6453);
      addObstacle(props[0], props[2], 0.91, 0.68);
    }
    if (face === landmarkSide || (key === 'market' && face === (landmarkSide + 2) % 4)) {
      const start = at(-23, pavement, edge - 1.44);
      const end = at(23, pavement, edge - 1.44);
      utilityLine(model, start, end, yaw);
      addObstacle(start[0], start[2], 0.28, 0.28);
      addObstacle(end[0], end[2], 0.28, 0.28);
    }
  }
  courtyard(model, ground, obstacles, finish, key, random);
  ground.finish();
  model.finish();
  return { group, obstacles, lamps, pavement, repairSites };
}
