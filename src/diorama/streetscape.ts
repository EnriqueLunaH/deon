import * as THREE from 'three';
import { Model } from './model';
import { lampGlow, lanternGlass, painted } from './surfaces';

export const charcoal = 0x333d3c;
export const bronze = 0x46544a;
export const cedar = 0x8e5740;

export function tileRoof(model: Model, x: number, y: number, z: number,
  width: number, depth: number, color: number, pitch = 0.3, detailed = false): void {
  const half = depth / 2;
  const slopeLength = half / Math.cos(pitch);
  const rise = half * Math.tan(pitch);
  model.part('gable', color, [x, y - 0.02, z], [width - 0.35, rise, depth - 0.2]);
  for (const side of [-1, 1]) {
    const center = z + side * half / 2;
    model.box(color, x, y + rise / 2, center, width, 0.16, slopeLength + 0.04,
      [side * pitch, 0, 0], painted('tiles'));
    model.box(charcoal, x, y - 0.075, z + side * half, width + 0.1, 0.17, 0.17);
    for (const edge of [-1, 1]) {
      model.box(color, x + edge * width / 2, y + rise / 2 + 0.08, center,
        0.16, 0.14, slopeLength + 0.12, [side * pitch, 0, 0]);
    }
    if (detailed) {
      const columns = Math.round(width / 0.312);
      for (let index = 0; index < columns; index++) {
        const tileX = x + ((index + 0.5) / columns - 0.5) * width;
        model.part('cylinder', color, [tileX, y + 0.044, z + side * (half + 0.024)],
          [0.19, 0.14, 0.19], [Math.PI / 2 + side * pitch, 0, 0]);
      }
    }
  }
  model.box(color, x, y + rise + 0.08, z, width + 0.1, 0.18, 0.28, undefined, painted('tiles'));
}

export function lantern(model: Model, x: number, y: number, z: number, scale = 1, color = bronze,
  glass = lanternGlass): void {
  const place = (offset: number) => y + offset * scale;
  model.part('cylinder', color, [x, place(-0.24), z], [0.4 * scale, 0.08 * scale, 0.4 * scale]);
  model.part('cylinder', 0xffe3b1, [x, y, z], [0.4 * scale, 0.45 * scale, 0.4 * scale],
    undefined, false, glass);
  for (const dx of [-0.134, 0.134]) {
    for (const dz of [-0.134, 0.134]) {
      model.box(color, x + dx * scale, y, z + dz * scale, 0.036 * scale, 0.48 * scale, 0.036 * scale);
    }
  }
  model.part('cylinder', color, [x, place(0.23), z], [0.46 * scale, 0.11 * scale, 0.46 * scale]);
  model.part('cone', color, [x, place(0.36), z], [0.61 * scale, 0.2 * scale, 0.61 * scale]);
  model.part('sphere', 0x867454, [x, place(0.48), z], [0.095 * scale, 0.12 * scale, 0.095 * scale]);
}

export interface StreetLamp {
  position: THREE.Vector3;
  glass: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
}

export function streetlamp(model: Model, x: number, y: number, z: number,
  height: number, direction: number): StreetLamp {
  const lampX = x + direction * 0.62;
  model.part('cylinder', charcoal, [x, y + height * 0.48, z], [0.112, height * 0.96, 0.112]);
  model.part('cylinder', bronze, [x, y + 0.31, z], [0.248, 0.62, 0.248]);
  model.part('cylinder', 0x938872, [x, y + 0.071, z], [0.42, 0.142, 0.42]);
  for (const offset of [0.18, 0.57, height - 0.64, height - 0.21]) {
    model.part('cylinder', 0x79826b, [x, y + offset, z], [0.163, 0.055, 0.163]);
  }
  if (direction) {
    model.beam(charcoal, 0.054, [x, y + height - 0.46, z], [lampX, y + height - 0.13, z]);
    model.beam(bronze, 0.033, [x, y + height - 0.95, z], [lampX - direction * 0.12, y + height - 0.19, z]);
  }
  const glass = lanternGlass.clone();
  glass.emissiveIntensity = 0;
  const glow = lampGlow().clone();
  glow.visible = false;
  glow.blending = THREE.AdditiveBlending;
  const lampY = y + height + 0.08;
  lantern(model, lampX, lampY, z, 0.96, bronze, glass);
  model.ground(0xffffff, lampX, y + 0.015, z, 7, 7, glow);
  return { position: new THREE.Vector3(lampX, lampY, z), glass, glow };
}

export function contactShade(model: Model, x: number, y: number, z: number, width: number, depth: number): void {
  model.ground(0xffffff, x, y, z, width, depth, contactMaterial());
}

let contact: THREE.MeshBasicMaterial | undefined;
function contactMaterial(): THREE.MeshBasicMaterial {
  if (contact) return contact;
  // Reuse the same radial falloff as the light pools.
  contact = lampGlow().clone();
  contact.color.set(0x171e12);
  contact.opacity = 0.96;
  return contact;
}
