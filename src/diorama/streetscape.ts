import * as THREE from 'three';
import { Model, canvasTexture } from './model';
import { lampGlow, lanternGlass, painted } from './surfaces';

export const charcoal = 0x303d44;
export const bronze = 0x46635d;
export const cedar = 0x955943;

export function tileRoof(model: Model, x: number, y: number, z: number,
  width: number, depth: number, color: number, pitch = 0.3, detailed = false, yaw = 0): void {
  const half = depth / 2;
  const slopeLength = half / Math.cos(pitch);
  const rise = half * Math.tan(pitch);
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const at = (u: number, h: number, v: number): [number, number, number] =>
    [x + u * cos + v * sin, y + h, z - u * sin + v * cos];
  model.part('gable', color, at(0, -0.02, 0), [width - 0.35, rise, depth - 0.2], [0, yaw, 0]);
  for (const side of [-1, 1]) {
    const center = side * half / 2;
    const slope: [number, number, number] = [side * pitch, yaw, 0];
    model.part('box', color, at(0, rise / 2, center), [width, 0.16, slopeLength + 0.04], slope,
      true, painted('tiles'));
    model.part('box', charcoal, at(0, -0.075, side * half), [width + 0.1, 0.17, 0.17], [0, yaw, 0]);
    model.part('box', color, at(0, 0.013, side * (half + 0.035)), [width + 0.13, 0.068, 0.15], [0, yaw, 0]);
    for (const edge of [-1, 1]) {
      model.part('box', charcoal, at(edge * width / 2, rise / 2 + 0.04, center),
        [0.17, 0.16, slopeLength + 0.12], slope);
      model.part('box', color, at(edge * width / 2, rise / 2 + 0.13, center),
        [0.19, 0.085, slopeLength + 0.14], slope);
    }
    if (detailed) {
      const columns = Math.round(width / 0.36);
      for (let index = 0; index < columns; index++) {
        const tileX = ((index + 0.5) / columns - 0.5) * width;
        model.part('cylinder', color, at(tileX, 0.05, side * (half + 0.049)),
          [0.2, 0.145, 0.2], [Math.PI / 2 + side * pitch, yaw, 0]);
      }
    }
  }
  model.part('bevel', color, at(0, rise + 0.08, 0), [width + 0.15, 0.21, 0.32], [0, yaw, 0]);
  for (const edge of [-1, 1]) {
    model.part('cylinder', color, at(edge * (width / 2 + 0.02), rise + 0.16, 0),
      [0.32, 0.21, 0.32], [0, yaw, Math.PI / 2]);
  }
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
  height: number, yaw: number, form: 'street' | 'garden' = 'street'): StreetLamp {
  const at = (offset: number, h: number): [number, number, number] =>
    [x + Math.sin(yaw) * offset, y + h, z + Math.cos(yaw) * offset];
  model.part('bevel', 0xa99779, at(0, 0.058), [0.42, 0.116, 0.42], [0, yaw, 0]);
  model.part('cylinder', charcoal, at(0, height * 0.48), [0.13, height * 0.96, 0.13]);
  model.part('cylinder', bronze, at(0, 0.31), [0.25, 0.56, 0.25]);
  for (const offset of [0.18, 0.56, height - 0.66]) {
    model.part('cylinder', 0x9a9069, at(0, offset), [0.18, 0.059, 0.18]);
  }
  const glass = lanternGlass.clone();
  glass.emissiveIntensity = 0;
  const glow = lampGlow().clone();
  glow.visible = false;
  glow.blending = THREE.AdditiveBlending;
  const garden = form === 'garden';
  const lamp = at(garden ? 0.48 : 0.93, height - (garden ? 0.24 : 0.1));
  const [lampX, lampY, lampZ] = lamp;
  if (garden) {
    model.beam(charcoal, 0.055, at(0, height - 0.88), at(0.48, height - 0.53));
    model.beam(bronze, 0.037, at(0, height - 0.49), at(0.48, height - 0.49));
    lantern(model, lampX, lampY, lampZ, 1.04, bronze, glass);
  } else {
    const arm = [at(0, height - 0.28), at(0.19, height + 0.04), at(0.51, height + 0.18),
      at(0.78, height + 0.14), at(0.93, height + 0.021)];
    for (let index = 1; index < arm.length; index++) model.beam(bronze, 0.052, arm[index - 1], arm[index]);
    model.part('cone', bronze, at(0.93, height + 0.016), [0.54, 0.24, 0.54]);
    model.part('cylinder', charcoal, at(0.93, height - 0.09), [0.6, 0.077, 0.6]);
    model.part('sphere', 0xffe2b1, lamp, [0.46, 0.16, 0.46], undefined, false, glass);
  }
  contactShade(model, x, y + 0.008, z, 1.1, 0.95);
  model.ground(0xffffff, lampX, y + 0.021, lampZ, garden ? 5.8 : 7.4, garden ? 5.8 : 7.4, glow);
  return { position: new THREE.Vector3(...lamp), glass, glow };
}

export function utilityLine(model: Model, start: [number, number, number], end: [number, number, number],
  yaw: number): void {
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const height = 5.35;
  for (const [x, y, z] of [start, end]) {
    model.part('cylinder', cedar, [x, y + height / 2, z], [0.2, height, 0.2], undefined, true, painted('timber'));
    model.part('cylinder', charcoal, [x, y + 0.36, z], [0.25, 0.72, 0.25]);
    model.part('box', charcoal, [x, y + height - 0.1, z], [0.087, 0.13, 0.82], [0, yaw, 0]);
    for (const side of [-0.32, 0.32]) {
      model.part('cylinder', 0xa4ac88, [x + dx * side, y + height + 0.025, z + dz * side], [0.123, 0.15, 0.123]);
    }
  }
  const [x, y, z] = start;
  model.part('cylinder', 0x798579, [x + dx * 0.2, y + 4.47, z + dz * 0.2], [0.34, 0.55, 0.34]);
  const sag = Math.hypot(end[0] - x, end[2] - z) * 0.038;
  for (const side of [-0.32, 0.32]) {
    const at = (t: number): [number, number, number] => [
      THREE.MathUtils.lerp(x, end[0], t) + side * dx,
      THREE.MathUtils.lerp(y, end[1], t) + height + 0.09 - Math.sin(t * Math.PI) * sag,
      THREE.MathUtils.lerp(z, end[2], t) + side * dz,
    ];
    for (let segment = 0; segment < 8; segment++) {
      model.beam(charcoal, 0.018, at(segment / 8), at((segment + 1) / 8), false);
    }
  }
}

export function bench(model: Model, x: number, y: number, z: number, yaw = 0): void {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const angle: [number, number, number] = [0, yaw, 0];
  const piece = (color: number, u: number, h: number, v: number, w: number, height: number, d: number,
    material?: THREE.Material) =>
    model.part('box', color, [x + u * cos + v * sin, y + h, z - u * sin + v * cos], [w, height, d],
      angle, true, material);
  for (const side of [-0.79, 0.79]) {
    piece(charcoal, side, 0.069, 0, 0.17, 0.137, 0.5);
    piece(bronze, side, 0.27, 0, 0.096, 0.48, 0.4);
    piece(bronze, side, 0.62, -0.225, 0.068, 0.71, 0.081);
  }
  for (let slat = -1; slat <= 1; slat++) {
    piece(cedar, 0, 0.51, slat * 0.153, 1.98, 0.069, 0.14, painted('timber'));
    piece(0xaf7454, 0, 0.66 + (slat + 1) * 0.127, -0.234, 1.98, 0.105, 0.065, painted('timber'));
  }
}

const contactMaterials = new Map<boolean, THREE.MeshBasicMaterial>();

export function contactShade(model: Model, x: number, y: number, z: number, width: number, depth: number,
  rectangular = false): void {
  let material = contactMaterials.get(rectangular);
  if (!material) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const paint = canvas.getContext('2d')!;
    const pixels = paint.createImageData(64, 64);
    for (let row = 0; row < 64; row++) {
      for (let column = 0; column < 64; column++) {
        const u = Math.abs(column - 31.5) / 31.5;
        const v = Math.abs(row - 31.5) / 31.5;
        const distance = rectangular ? Math.max(u, v) : Math.hypot(u, v);
        const pixel = (row * 64 + column) * 4;
        const alpha = Math.round(105 * (1 - THREE.MathUtils.smoothstep(distance, rectangular ? 0.61 : 0.09, 0.995)));
        pixels.data.set([255, 255, 255, alpha], pixel);
      }
    }
    paint.putImageData(pixels, 0, 0);
    material = new THREE.MeshBasicMaterial({
      color: 0x272d30, map: canvasTexture(canvas), transparent: true, depthWrite: false,
    });
    contactMaterials.set(rectangular, material);
  }
  model.ground(0xffffff, x, y, z, width, depth, material);
}
