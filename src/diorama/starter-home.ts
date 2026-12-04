import * as THREE from 'three';
import type { Footprint } from '../game/city';
import { addBed, bedSize } from './bed';
import { Model, canvasTexture, seededRandom } from './model';
import { lantern, tileRoof } from './streetscape';
import { painted } from './surfaces';

const width = 8.2;
const depth = 8.6;
const lower = 0.15;
const upper = 3.03;
const ceiling = 5.9;
const outside = 0.035;
const stairLeft = 2.04;
const stairStart = 2.42;
const stairEnd = -2.65;
const doorX = -1.58;
const doorWidth = 1.72;
const wood = 0x785745;
const lacquer = 0x536f65;
const cream = 0xf1d9ad;

type Opening = { center: number; width: number; bottom: number; top: number };

export function createStarterHome(x: number, z: number) {
  const group = new THREE.Group();
  group.name = 'Starter home';
  group.position.set(x, 0, z);
  const model = new Model(group);
  const obstacles: Footprint[] = [];
  const touch = (u: number, v: number, w: number, d: number, bottom: number, top: number) => {
    obstacles.push({ x: x + u, z: z + v, width: w, depth: d, bottom, top });
  };
  const plaster = painted('plaster');
  const timber = painted('timber');
  const doorway = { center: doorX, width: doorWidth, bottom: lower, top: 2.48 };
  const window = (center: number, w: number, floor: number): Opening => ({
    center, width: w, bottom: floor + 0.84, top: floor + 2.1,
  });
  const wallDepth = 0.23;
  const glass = new THREE.MeshStandardMaterial({ color: 0x92bcc0, roughness: 0.5, transparent: true, opacity: 0.21, depthWrite: false, side: THREE.DoubleSide });

  function wall(alongX: boolean, fixed: number, span: number, floor: number, roof: number, color: number,
    openings: Opening[], openDoor = false): void {
    const beam = (t: number, low: number, high: number, length: number, thickness: number, tint: number,
      material: THREE.Material, offset = 0) => {
      const p = fixed + offset;
      model.box(tint, alongX ? t : p, (low + high) / 2, alongX ? p : t,
        alongX ? length : thickness, high - low, alongX ? thickness : length, undefined, material);
    };
    const collision = (from: number, to: number) => {
      const mid = (from + to) / 2;
      touch(alongX ? mid : fixed, alongX ? fixed : mid, alongX ? to - from : wallDepth,
        alongX ? wallDepth : to - from, floor, roof);
    };
    let edge = -span / 2;
    for (const opening of openings) {
      const { center, width: w, bottom, top } = opening;
      const left = center - w / 2;
      const right = center + w / 2;
      beam((edge + left) / 2, floor, roof, left - edge, wallDepth, color, plaster);
      if (bottom > floor) beam(center, floor, bottom, w, wallDepth, color, plaster);
      beam(center, top, roof, w, wallDepth, color, plaster);
      for (const side of [-1, 1]) {
        beam(center + side * (w / 2 + 0.04), bottom, top + 0.075, 0.105, 0.31, wood, timber);
      }
      beam(center, top, top + 0.11, w + 0.15, 0.32, wood, timber);
      if (opening !== doorway) {
        beam(center, bottom - 0.085, bottom + 0.045, w + 0.28, 0.39, lacquer, timber);
        beam(center, bottom, top, 0.044, 0.08, wood, timber);
        beam(center, (bottom + top) / 2, (bottom + top) / 2 + 0.052, w, 0.08, wood, timber);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, top - bottom), glass);
        pane.position.set(alongX ? center : fixed, (bottom + top) / 2, alongX ? fixed : center);
        pane.rotation.y = alongX ? 0 : Math.PI / 2;
        group.add(pane);
      }
      edge = right;
    }
    beam((edge + span / 2) / 2, floor, roof, span / 2 - edge, wallDepth, color, plaster);
    if (openDoor) {
      collision(-span / 2, doorX - doorWidth / 2);
      collision(doorX + doorWidth / 2, span / 2);
    } else {
      collision(-span / 2, span / 2);
    }
  }

  wall(true, depth / 2, width, lower, upper, 0xd4a778, [doorway, window(1.52, 2.24, lower)], true);
  wall(true, -depth / 2, width, lower, upper, cream, [window(-1.63, 2.88, lower)]);
  wall(false, -width / 2, depth, lower, upper, 0xe5bc90, [window(0.78, 2.66, lower)]);
  wall(false, width / 2, depth, lower, upper, cream, [window(-0.56, 1.6, lower)]);
  wall(true, depth / 2, width, upper, ceiling, 0xb3cbc0, [window(-1.88, 1.86, upper), window(1.22, 2.42, upper)]);
  wall(true, -depth / 2, width, upper, ceiling, 0xcaddce, [window(-0.12, 2.25, upper)]);
  wall(false, -width / 2, depth, upper, ceiling, 0xa8c7b6, [window(-0.35, 2.06, upper)]);
  wall(false, width / 2, depth, upper, ceiling, 0xa8c7b6, [window(-0.42, 1.86, upper)]);

  model.box(0xaaa092, 0, lower / 2, 0, width + 0.08, lower, depth + 0.06, undefined, painted('granite'));
  model.box(0xb68764, 0, lower - 0.025, 0, width, 0.052, depth, undefined, timber);
  for (let offset = -depth / 2 + 0.19; offset < depth / 2; offset += 0.36) {
    model.box(0x8b644c, 0, lower + 0.002, offset, width - 0.25, 0.004, 0.012);
  }
  const upperFloor = (left: number, right: number, back: number, front: number) => {
    model.box(0xad805f, (left + right) / 2, upper - 0.084, (back + front) / 2,
      right - left, 0.168, front - back, undefined, timber);
  };
  upperFloor(-width / 2, stairLeft, -depth / 2, depth / 2);
  upperFloor(stairLeft, width / 2, -depth / 2, stairEnd);
  upperFloor(stairLeft, width / 2, stairStart, depth / 2);

  const risers = 17;
  const run = (stairStart - stairEnd) / risers;
  const rise = (upper - lower) / risers;
  for (let index = 0; index < risers; index++) {
    const stepZ = stairStart - (index + 0.5) * run;
    const stepY = lower + (index + 1) * rise;
    model.box(wood, 3.03, stepY - rise / 2, stepZ, 1.9, rise, run + 0.013, undefined, timber);
    model.box(0xc3976b, 3.03, stepY - 0.021, stepZ + 0.024, 1.96, 0.042, run + 0.028, undefined, timber);
  }
  const stairMiddle = (stairStart + stairEnd) / 2;
  model.box(0xdec6a6, stairLeft - 0.065, lower + 1.46, stairMiddle, 0.13, 2.92, stairStart - stairEnd, undefined, plaster);
  touch(stairLeft - 0.07, stairMiddle, 0.17, stairStart - stairEnd, lower, upper + 0.84);
  touch(3.08, stairStart, 2.02, 0.11, upper - 0.1, upper + 0.88);
  for (let post = 0; post < 14; post++) {
    const v = stairEnd + (stairStart - stairEnd) * post / 13;
    model.box(wood, stairLeft - 0.07, upper + 0.39, v, 0.056, 0.78, 0.06);
  }
  model.box(wood, stairLeft - 0.07, upper + 0.78, stairMiddle, 0.12, 0.095, stairStart - stairEnd + 0.1);
  for (let post = 0; post < 7; post++) model.box(wood, stairLeft + 0.31 * post, upper + 0.39, stairStart, 0.056, 0.78, 0.06);
  model.box(wood, 3.02, upper + 0.78, stairStart, 2.07, 0.095, 0.12);

  for (const side of [-1, 1]) {
    model.box(wood, 0, upper - 0.07, side * depth / 2, width + 0.14, 0.19, 0.29, undefined, timber);
    model.box(wood, side * width / 2, upper - 0.07, 0, 0.29, 0.19, depth, undefined, timber);
  }
  model.box(cream, 0, ceiling - 0.03, 0, width, 0.095, depth, undefined, plaster);
  tileRoof(model, 0, ceiling + 0.01, 0, width + 0.87, depth + 0.83, lacquer, 0.37, true);
  model.box(0x854b39, doorX, 2.59, 4.71, 2.57, 0.105, 1.06, [0.11, 0, 0], painted('tiles'));
  for (const side of [-1, 1]) {
    model.beam(wood, 0.046, [doorX + 1.06 * side, 2.16, 4.41], [doorX + 1.06 * side, 2.56, 5.04]);
  }
  model.box(0xa69c8a, doorX, 0.071, 4.68, 2.07, 0.14, 0.94, undefined, painted('granite'));
  model.box(0xb3a891, doorX, 0.055, 5.44, 2.36, 0.092, 0.6, undefined, painted('pavers'));
  for (let step = 0; step < 6; step++) {
    model.part('bevel', step % 2 ? 0xb5aa90 : 0xd5c3a5,
      [doorX - step * 0.18, 0.041, 6.15 + step * 0.74], [1.26, 0.025, 0.55],
      [0, (step % 3 - 1) * 0.11, 0], true, painted('granite'));
  }
  const porchGlass = new THREE.MeshStandardMaterial({ color: 0x9a8064, roughness: 0.55, emissive: 0xffbd6d, emissiveIntensity: 0 });
  const porchLight = new THREE.PointLight(0xffc784, 18, 5);
  porchLight.position.set(doorX + 1.31, 2.1, 4.66);
  porchLight.visible = false;
  lantern(model, doorX + 1.31, 2.1, 4.53, 0.66, undefined, porchGlass);
  group.add(porchLight);
  model.beam(0x6d766d, 0.049, [3.78, 0.28, 4.5], [3.78, 5.75, 4.5]);
  model.beam(0x6d766d, 0.049, [3.78, 5.75, 4.5], [3.78, 5.91, 4.82]);
  model.box(wood, 0.82, upper - 0.086, 4.64, 3.94, 0.16, 0.73, undefined, timber);
  for (let rail = 0; rail < 12; rail++) model.box(lacquer, -1.03 + rail * 0.334, upper + 0.41, 4.97, 0.045, 0.79, 0.052);
  model.box(lacquer, 0.82, upper + 0.81, 4.97, 3.9, 0.08, 0.09);

  const random = seededRandom(592);
  for (const [u, y, v] of [[1.21, 3.25, 4.78], [-3.08, lower, -3.53], [2.99, lower, 5.17], [-3.21, upper, 3.46]]) {
    model.part('cylinder', 0xb37450, [u, y + 0.16, v], [0.51, 0.35, 0.5]);
    model.part('cylinder', 0xc08c67, [u, y + 0.317, v], [0.55, 0.078, 0.54]);
    for (let leaf = 0; leaf < 11; leaf++) {
      model.part('bud', leaf % 3 === 0 ? 0x9cb87a : 0x67865f,
        [u + (random() - 0.5) * 0.57, y + 0.43 + random() * 0.34, v + (random() - 0.5) * 0.55],
        [0.23, 0.29, 0.22], [random(), random(), random()]);
    }
  }

  // The back room is a small loft, with a built-in seat and books under the window.
  model.part('bevel', 0xa88162, [-1.91, upper + 0.2, -3.47], [3.2, 0.41, 0.91], undefined, true, timber);
  model.part('bevel', 0xa7b99e, [-1.92, upper + 0.44, -3.42], [2.96, 0.19, 0.74]);
  for (const [i, color] of [0xc18874, 0xe4bf80, 0x709b91, 0xbc9f85, 0x798a75].entries()) {
    model.box(color, -3.63 + i * 0.12, upper + 0.63, -3.57, 0.10, 0.27 + (i % 3) * 0.045, 0.21);
  }
  touch(-1.91, -3.47, 3.2, 0.91, upper, upper + 0.49);

  // A bed against the west wall of the loft, its foot toward the stairs.
  const bedHead = -width / 2 + 0.15;
  const bedMiddle = 1.78;
  const bed = addBed(model, group, bedHead, bedMiddle, upper);
  touch(bed.center.u, bed.center.v, bedSize.length, bedSize.width, upper, upper + bedSize.height);
  touch(bed.stand.u, bed.stand.v, 0.45, 0.42, upper, upper + 0.68);

  const print = document.createElement('canvas');
  print.width = 192;
  print.height = 144;
  const ink = print.getContext('2d')!;
  ink.fillStyle = '#eee0bc';
  ink.fillRect(0, 0, 192, 144);
  ink.fillStyle = '#cf885a';
  ink.beginPath();
  ink.arc(128, 51, 22, 0, Math.PI * 2);
  ink.fill();
  for (const [color, y, peak] of [['#729891', 105, 71], ['#486964', 129, 91]] as const) {
    ink.fillStyle = color;
    ink.beginPath();
    ink.moveTo(0, y);
    ink.quadraticCurveTo(55, peak - 43, 98, peak + 10);
    ink.quadraticCurveTo(129, y + 5, 192, peak);
    ink.lineTo(192, 144);
    ink.lineTo(0, 144);
    ink.fill();
  }
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.73),
    new THREE.MeshStandardMaterial({ map: canvasTexture(print), roughness: 0.89 }));
  model.box(wood, 0.95, 1.82, -4.15, 1.11, 0.87, 0.075, undefined, timber);
  picture.position.set(0.95, 1.82, -4.109);
  group.add(picture);

  let loftLight!: THREE.PointLight;
  for (const floor of [lower, upper]) {
    model.part('cylinder', lacquer, [-0.45, floor + 2.56, 0], [0.36, 0.3, 0.36]);
    model.part('sphere', 0xffe6bb, [-0.45, floor + 2.405, 0], [0.25, 0.085, 0.25]);
    const light = new THREE.PointLight(0xffddb1, floor === lower ? 26 : 21, 7.5);
    light.position.set(-0.45, floor + 2.32, 0);
    group.add(light);
    if (floor === upper) loftLight = light;
  }
  model.finish();

  function floorAt(worldX: number, worldZ: number, previous: number): number {
    const u = worldX - x, v = worldZ - z;
    if (Math.abs(u) > width / 2 || Math.abs(v) > depth / 2) return outside;
    if (u >= stairLeft && v > stairEnd && v < stairStart) {
      return lower + (upper - lower) * (stairStart - v) / (stairStart - stairEnd);
    }
    if (u >= stairLeft && v <= stairEnd) return upper;
    return previous >= upper - 0.28 ? upper : lower;
  }

  const world = (u: number, y: number, v: number) => new THREE.Vector3(x + u, y, z + v);
  const bedEnd = bedHead + bedSize.length;
  return {
    group, obstacles, floorAt,
    loftLight,
    bed: {
      bounds: new THREE.Box3(world(bedHead - 0.05, upper, bedMiddle - bedSize.width / 2 - 0.55),
        world(bedEnd + 0.05, upper + 1.2, bedMiddle + bedSize.width / 2 + 0.05)),
      /** Eye position with the head on the pillow. */
      pillow: world(bedHead + 0.4, upper + 0.8, bedMiddle),
      sitting: world(bedHead + 0.75, upper + 1.22, bedMiddle),
      /** Where the player stands after getting up, at floor level. */
      bedside: world(bedHead + 1.35, upper, bedMiddle - bedSize.width / 2 - 0.62),
      foot: world(bedEnd + 0.62, upper, bedMiddle),
      /** A spot in the open loft, by the stair railing, about four and a half meters from the pillow. */
      lurk: world(0.5, upper, -0.9),
      room: world(2.2, upper + 1.35, -0.4),
      setClock: bed.setClock,
    },
    spawn: new THREE.Vector3(x + doorX, lower, z + 2.73),
    table: new THREE.Vector3(x + doorX, lower, z - 0.03),
    porch: { id: 'porch', x: x + doorX, y: outside, z: z + depth / 2, width: width - 0.6, yaw: 0 },
    porchLamp: porchLight.position.clone().add(group.position),
    inside(worldX: number, worldZ: number) {
      return Math.abs(worldX - x) <= width / 2 && Math.abs(worldZ - z) <= depth / 2;
    },
        breakPorchLight() {
      porchGlass.color.setHex(0x9a8064);
      porchGlass.emissiveIntensity = 0;
      porchLight.visible = false;
    },
    restorePorchLight() {
      porchGlass.color.setHex(0xffdfaa);
      porchGlass.emissiveIntensity = 2;
      porchLight.visible = true;
    },
    clearances: [
      { x: x + doorX, z: z + 4.18, width: doorWidth + 0.08, depth: 1.12, bottom: outside, top: lower + 0.85 },
      { x: x + 3.07, z: z + stairStart + 0.42, width: 1.91, depth: 1.06, bottom: lower, top: lower + 0.85 },
      { x: x + 3.07, z: z + stairEnd - 0.42, width: 1.91, depth: 1.06, bottom: upper, top: upper + 0.85 },
      { x: x + doorX, z: z + 2.73, width: 0.88, depth: 0.88, bottom: lower, top: lower + 0.85 },
    ],
  };
}

