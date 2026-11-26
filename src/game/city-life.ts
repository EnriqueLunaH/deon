import * as THREE from 'three';
import { Model, seededRandom } from '../diorama/model';
import { bird, pedestrian, pet, type Resident } from '../diorama/residents';
import { contactShade } from '../diorama/streetscape';
import type { Footprint } from './city';

type Point = [x: number, z: number];
type Route = THREE.CatmullRomCurve3;
type Animation = (time: number) => void;
export type LifeUpdate = (time: number, camera: THREE.Vector3) => void;

interface Walk {
  speed: number;
  walking: number;
  resting: number;
  phase?: number;
  start?: number;
  stride?: number;
  lateral?: number;
  ahead?: number;
}

const turn = Math.PI * 2;
const point = new THREE.Vector3();
const tangent = new THREE.Vector3();

function clearRoute(points: Point[], y: number, obstacles: readonly Footprint[], clearance: number): Route | undefined {
  const route = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)), true);
  route.arcLengthDivisions = Math.max(200, 32 * points.length);
  const samples = Math.ceil(route.getLength() * 5);
  const margin = clearance + 0.1;
  for (let index = 0; index < samples; index++) {
    route.getPointAt(index / samples, point);
    if (obstacles.some(({ x, z, width, depth }) =>
      Math.abs(point.x - x) < width / 2 + margin && Math.abs(point.z - z) < depth / 2 + margin)) return;
  }
  return route;
}

function walk(actor: Resident, route: Route, {
  speed, walking, resting, phase = 0, start = 0, stride = 0.83, lateral = 0, ahead = 0,
}: Walk): Animation {
  const loopLength = route.getLength();
  const cycle = walking + resting;
  const ramp = Math.min(0.42, walking * 0.24);
  return time => {
    const clock = time + phase;
    const elapsed = clock % cycle;
    const cruising = THREE.MathUtils.clamp(elapsed - ramp, 0, walking - ramp * 2);
    const entering = Math.min(elapsed / ramp, 1);
    const leaving = THREE.MathUtils.clamp((walking - elapsed) / ramp, 0, 1);
    // Integrate the acceleration ramps so steps and world position slow down together.
    const movingTime = Math.floor(clock / cycle) * (walking - ramp) + cruising +
      ramp * (elapsed < ramp ? 0.5 * entering ** 2 : 1 - 0.5 * leaving ** 2);
    const distance = movingTime * speed;
    const along = (distance / loopLength + start) % 1;
    route.getPointAt(along, actor.root.position);
    route.getTangentAt(along, tangent);
    actor.root.position.x += tangent.x * ahead + tangent.z * lateral;
    actor.root.position.z += tangent.z * ahead - tangent.x * lateral;
    actor.root.rotation.y = Math.atan2(tangent.x, tangent.z);
    actor.pose(clock, distance * turn / stride, Math.min(entering, leaving));
  };
}

function fly(actor: Resident, index: number): Animation {
  return time => {
    const phase = time * 0.31 - 1.13 - index * 0.17;
    const radii = 11.4 + index * 0.56;
    const depth = 5.9 + index * 0.37;
    const wingTime = time + index * 0.14;
    const flapping = 0.21 + 0.79 * THREE.MathUtils.smoothstep(Math.sin(wingTime * 2.4), -0.55, 0.4);
    const rise = Math.sin(phase * 2) * 0.36 + Math.cos(phase) * 0.25 + Math.sin(wingTime * 6.25) * 0.1 * flapping;
    actor.root.position.set(0.9 + radii * Math.cos(phase), 7.88 + index * 0.16 + rise, -15.8 + depth * Math.sin(phase));
    actor.root.rotation.set(-Math.cos(phase * 2) * 0.074, Math.atan2(-radii * Math.sin(phase), depth * Math.cos(phase)),
      -0.18 - Math.sin(phase) * 0.065, 'YXZ');
    actor.pose(wingTime, 0, flapping);
  };
}

function neighborhood(parent: THREE.Group) {
  const group = new THREE.Group();
  group.name = 'Neighborhood life';
  parent.add(group);
  const entries: { actor: Resident; animate: Animation }[] = [];
  return {
    add(actor: Resident, animate: Animation, shade?: [width: number, depth: number]): void {
      if (shade) {
        const model = new Model(actor.root, false);
        contactShade(model, 0, 0.019, 0, ...shade);
        model.finish();
      }
      animate(0);
      entries.push({ actor, animate });
      group.add(actor.root);
    },
    update(time: number, camera: THREE.Vector3): void {
      const x = camera.x - parent.position.x;
      const z = camera.z - parent.position.z;
      group.visible = Math.abs(x) <= 99 && Math.abs(z) <= 99;
      if (!group.visible) return;
      for (const { actor, animate } of entries) {
        animate(time);
        const { position } = actor.root;
        actor.root.visible = (x - position.x) ** 2 + (z - position.z) ** 2 < 62 ** 2;
      }
    },
  };
}

export function createParkLife(parent: THREE.Group, obstacles: readonly Footprint[]): LifeUpdate {
  const life = neighborhood(parent);
  const paths = (points: Point[], clearance: number, height = 0.051) => clearRoute(points, height, obstacles, clearance);

  const companionRoute = paths([[5.2, -6.85], [1.9, -6.4], [-1.45, -4.7], [-1.55, -0.9], [-0.35, 2],
    [1.34, 1.5], [1.2, -2.85], [3.1, -5.25], [5.8, -5.64], [8.8, -4.95], [8.63, -7.06]], 1.06);
  if (companionRoute) {
    const person = pedestrian(0);
    const dog = pet('dog', 0);
    const pace = { speed: 1.16, walking: 9.6, resting: 2, phase: 0.81 };
    life.add(person, walk(person, companionRoute, pace), [0.98, 0.77]);
    life.add(dog, walk(dog, companionRoute, { ...pace, lateral: 0.77, ahead: 0.43, stride: 0.56 }), [0.79, 1.16]);
  }

  const addWalker = (actor: Resident, route: Route | undefined, options: Walk, shade: [number, number]) => {
    if (route) life.add(actor, walk(actor, route, options), shade);
  };

  addWalker(pedestrian(1), paths([[7.15, -10.59], [8.57, -10.66], [9.78, -10.29], [10.02, -9.42],
    [9.81, -8.6], [8.35, -8.67], [7.19, -8.59], [7.12, -9.37]], 0.38),
  { speed: 0.98, walking: 7.5, resting: 2.7, phase: 1.38 }, [0.98, 0.77]);
  addWalker(pedestrian(2), paths([[-11, -20.49], [-7.7, -19.04], [-1.8, -19.08], [4.2, -19.38], [7.5, -20.03],
    [7, -18.55], [3.6, -17.56], [-2.6, -17.67], [-7.9, -17.9], [-10.5, -18.85]], 0.4),
  { speed: 1.06, walking: 8.4, resting: 3.4, phase: 3.2, start: 0.26 }, [0.98, 0.77]);

  addWalker(pet('cat', 0), paths([[5.38, -2.36], [4.61, -2.95], [4.72, -4.02], [5.61, -4.4],
    [6.41, -3.91], [6.12, -2.72]], 0.35),
  { speed: 0.65, walking: 2.8, resting: 2.4, phase: 0.36, stride: 0.53 }, [0.75, 1.13]);
  addWalker(pet('cat', 1), paths([[0.23, -21.4], [-1.51, -21.29], [-2.44, -20.59], [-1.42, -20.07],
    [0.22, -20.18], [1.3, -20.82]], 0.35),
  { speed: 0.63, walking: 2.65, resting: 2.7, phase: 2.2, stride: 0.5 }, [0.75, 1.13]);
  addWalker(pet('dog', 1), paths([[-1, 9.4], [-1.8, 14.8], [0, 18.3], [2.05, 16.1], [1.6, 10.15], [0.55, 7.6]], 0.47),
    { speed: 1.26, walking: 4.3, resting: 2, phase: 0.67, stride: 0.63 }, [0.79, 1.16]);

  for (const [index, x, z] of [[0, 2.96, -2.71], [1, 3.93, -1.71]]) {
    const groundBird = bird(index);
    addWalker(groundBird, paths([[x, z], [x - 0.47, z - 0.29], [x - 0.33, z - 0.68], [x + 0.27, z - 0.62]], 0.24),
      { speed: 0.62, walking: 1.37, resting: 2.15, phase: index + 0.85, stride: 0.34 }, [0.52, 0.67]);
  }
  for (let index = 0; index < 4; index++) {
    const flyingBird = bird(index, true);
    flyingBird.root.scale.setScalar([1.14, 0.98, 1.18, 1.03][index]);
    life.add(flyingBird, fly(flyingBird, index));
  }
  return life.update;
}

function sidewalkRoute(face: number, edge: number, pavement: number, obstacles: readonly Footprint[], variant: number): Route | undefined {
  const sin = Math.round(Math.sin(face * Math.PI / 2));
  const cos = Math.round(Math.cos(face * Math.PI / 2));
  const spans = [[-21, -3], [-8, 9], [1, 13], [17, 21], [-33, -25], [25, 33]];
  const at = (along: number, inset: number): Point => [along * cos + (edge - inset) * sin, -along * sin + (edge - inset) * cos];
  for (let index = 0; index < spans.length; index++) {
    const [left, right] = spans[(variant + index) % spans.length];
    const route = clearRoute([at(left, 1.13), at(left + 1, 0.72), at(right - 1, 0.72), at(right, 1.13),
      at(right - 1, 1.56), at(left + 1, 1.56)], pavement, obstacles, 0.42);
    if (route) return route;
  }
}

export function createDistrictLife(parent: THREE.Group, obstacles: readonly Footprint[], lotSize: number, pavement: number,
  face: number, seed: number): LifeUpdate {
  const random = seededRandom(37642 + seed * 6891);
  const life = neighborhood(parent);
  const animalKind = (seed + Math.floor(seed / 3)) % 3;
  for (let index = 0; index < 3; index++) {
    const variant = Math.floor(random() * 12);
    const route = sidewalkRoute((face + index) % 4, lotSize / 2, pavement, obstacles, variant);
    if (!route) continue;
    const animal = index === 2;
    const foraging = animalKind === 2;
    const actor = animal
      ? (foraging ? bird(variant) : pet(animalKind === 0 ? 'dog' : 'cat', variant))
      : pedestrian(variant);
    life.add(actor, walk(actor, route, {
      speed: (animal ? 0.57 : 0.93) + random() * 0.29,
      walking: animal ? 2.7 : 8.5,
      resting: 1.6 + random() * 1.8,
      phase: random() * 6,
      start: random(),
      stride: animal ? (foraging ? 0.31 : 0.56) : 0.83,
    }), animal ? (foraging ? [0.52, 0.67] : [0.79, 1.16]) : [0.98, 0.77]);
  }
  return life.update;
}
