import * as THREE from 'three';
import { Model } from './model';

const rind = [0xdd7420, 0xc8621a];
const stem = 0x5d6a2f;

/** The carved face glows when lit. Carved openings stay dark until then. */
export function pumpkinGlow(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x1c0f06, emissive: 0xff7a10, emissiveIntensity: 0, roughness: 0.9 });
}

/**
 * Adds a carved pumpkin of the given diameter to a model. The face points along +z after yaw.
 * Coordinates are in meters, with y at the bottom of the pumpkin.
 */
export function carvePumpkin(model: Model, x: number, y: number, z: number, size: number, yaw: number,
  glow: THREE.Material): void {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const at = (dx: number, dy: number, dz: number): [number, number, number] =>
    [x + dx * cos + dz * sin, y + dy * size, z - dx * sin + dz * cos];

  model.part('sphere', rind[0], at(0, 0.39, 0), [size * 0.86, size * 0.76, size * 0.86], [0, yaw, 0]);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    model.part('sphere', rind[i % 2], at(Math.sin(angle) * size * 0.2, 0.39, Math.cos(angle) * size * 0.2),
      [size * 0.5, size * 0.78, size * 0.66], [0, yaw + angle, 0]);
  }
  model.part('cylinder', stem, at(0, 0.82, 0), [size * 0.09, size * 0.2, size * 0.09], [0.18, yaw, 0.12]);

  // Triangular eyes and nose come from flattened cones; the grin is two angled slots.
  const face = size * 0.47;
  for (const side of [-1, 1]) {
    model.part('cone', 0xffffff, at(side * size * 0.16, 0.5, face), [size * 0.15, size * 0.14, size * 0.04], [0, yaw, 0], false, glow);
    model.part('box', 0xffffff, at(side * size * 0.1, 0.25, face - size * 0.01), [size * 0.2, size * 0.065, size * 0.04],
      [0, yaw, side * 0.22], false, glow);
  }
  model.part('cone', 0xffffff, at(0, 0.38, face + size * 0.01), [size * 0.08, size * 0.08, size * 0.04], [0, yaw, Math.PI], false, glow);
}

interface Doorstep {
  x: number;
  z: number;
  y: number;
  yaw: number;
  width: number;
}

/** Places carved pumpkins beside doorways across the city. They light up together when the player fixes one. */
export function createCityLanterns(parent: THREE.Group, doorsteps: readonly Doorstep[]) {
  const group = new THREE.Group();
  group.name = 'Jack-o’-lanterns';
  const model = new Model(group);
  const glow = pumpkinGlow();
  doorsteps.forEach((site, index) => {
    const sin = Math.sin(site.yaw), cos = Math.cos(site.yaw);
    const across = (index % 2 ? 1 : -1) * THREE.MathUtils.clamp(site.width * 0.32, 0.85, 1.4);
    const outward = 0.42;
    carvePumpkin(model, site.x + across * cos + outward * sin, site.y, site.z - across * sin + outward * cos,
      0.3 + (index % 3) * 0.045, site.yaw + (index % 3 - 1) * 0.3, glow);
  });
  model.finish();
  parent.add(group);

  let level = 0;
  let target = 0;
  return {
    get lit() { return target > 0; },
    setLit(lit: boolean, instant = false): void {
      target = lit ? 1 : 0;
      if (instant) {
        level = target;
        glow.emissiveIntensity = level * 1.5;
      }
    },
    /** Fades the glow over about 1.5 seconds. Returns true while the scene needs redrawing. */
    update(delta: number): boolean {
      if (level === target) return false;
      level = THREE.MathUtils.clamp(level + Math.sign(target - level) * delta / 1.5, 0, 1);
      glow.emissiveIntensity = level * 1.5;
      return true;
    },
  };
}
