import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model, canvasTexture } from '../diorama/model';

export const tableSize = { width: 2.42, depth: 1.18, height: 0.99 };

function addCuttingMat(group: THREE.Group): void {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 440;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2a514f';
  ctx.fillRect(0, 0, 800, 440);
  for (let x = 20; x <= 780; x += 20) {
    ctx.strokeStyle = x % 100 === 0 ? '#72958b' : '#50776e';
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 420);
    ctx.stroke();
  }
  for (let y = 20; y <= 420; y += 20) {
    ctx.strokeStyle = y % 100 === 0 ? '#72958b' : '#50776e';
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(780, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#9ebaac';
  ctx.strokeRect(20, 20, 760, 400);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.57, 0.87),
    new THREE.MeshStandardMaterial({ map: canvasTexture(canvas), roughness: 0.92 }));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(-0.24, 1.002, 0.015);
  mat.receiveShadow = true;
  group.add(mat);
}

function addBreadboard(model: Model): void {
  const x = -0.24;
  const z = 0.01;
  const top = 1.058;
  model.box(0xc5bca2, x, 1.02, z, 0.73, 0.038, 0.384);
  model.box(0xf3ebd9, x, 1.047, z, 0.714, 0.029, 0.368);
  model.box(0xc1b9a6, x, top + 0.004, z, 0.645, 0.004, 0.021);
  model.box(0xb15444, x, top + 0.004, z - 0.166, 0.636, 0.003, 0.007);
  model.box(0x456f85, x, top + 0.004, z + 0.166, 0.636, 0.003, 0.007);

  // Recessed-looking contacts remain legible from the opening camera.
  for (let row = 0; row < 10; row++) {
    const offsetZ = (row - 4.5) * 0.0255 + (row < 5 ? -0.018 : 0.018);
    for (let column = 0; column < 17; column++) {
      const offsetX = (column - 8) * 0.0375;
      model.box(0x9d9480, x + offsetX, top + 0.005, z + offsetZ, 0.018, 0.0026, 0.017);
      model.box(0x354040, x + offsetX, top + 0.0065, z + offsetZ, 0.0105, 0.0018, 0.0105);
    }
  }
}

function addWire(group: THREE.Group, color: number, points: [number, number, number][]): void {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const wire = new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.009, 7),
    new THREE.MeshStandardMaterial({ color, roughness: 0.54 }));
  wire.castShadow = true;
  group.add(wire);
}

export function createWorktable(): THREE.Group {
  const group = new THREE.Group();
  const model = new Model(group);
  const { width, depth, height } = tableSize;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(width, 0.093, depth, 3, 0.033),
    new THREE.MeshStandardMaterial({ color: 0x9b6140, roughness: 0.8 }));
  slab.position.y = height - 0.0465;
  slab.castShadow = slab.receiveShadow = true;
  group.add(slab);

  const metal = 0x344a46;
  for (const x of [-1.015, 1.015]) {
    for (const z of [-0.435, 0.435]) {
      model.box(metal, x, 0.46, z, 0.095, 0.92, 0.095);
      model.box(0x293933, x, 0.043, z, 0.14, 0.085, 0.14);
      model.part('cylinder', 0xc19568, [x, height + 0.002, z], [0.035, 0.007, 0.035]);
    }
    model.box(metal, x, 0.25, 0, 0.065, 0.063, 0.89);
  }
  model.box(metal, 0, 0.85, 0.44, 2.07, 0.13, 0.07);
  model.box(metal, 0, 0.85, -0.44, 2.07, 0.13, 0.07);
  model.box(0x9e7754, 0, 0.94, 0.593, 2.18, 0.013, 0.005);

  addCuttingMat(group);
  addBreadboard(model);
  // The meter and its rotary switch are physical props on the tabletop.
  model.box(0xa56047, 0.77, 1.063, -0.08, 0.465, 0.145, 0.52, [0, -0.13, 0]);
  model.box(0x394945, 0.77, 1.14, -0.08, 0.403, 0.038, 0.452, [0, -0.13, 0]);
  model.box(0x9bad85, 0.752, 1.163, -0.211, 0.233, 0.01, 0.092, [0, -0.13, 0]);
  model.part('cylinder', 0x172e2b, [0.772, 1.18, -0.029], [0.145, 0.047, 0.145]);
  model.box(0xe4cd98, 0.774, 1.206, -0.052, 0.021, 0.006, 0.037, [0, -0.35, 0]);
  for (const x of [0.71, 0.85]) {
    model.part('cylinder', x < 0.8 ? 0xbc6850 : metal, [x, 1.16, 0.092], [0.039, 0.018, 0.039]);
  }
  model.beam(0xbd8b50, 0.027, [-0.96, 1.027, 0.30], [-0.76, 1.027, 0.371]);
  model.beam(0xa8b2ac, 0.013, [-0.76, 1.027, 0.371], [-0.6, 1.027, 0.422]);
  model.finish();

  addWire(group, 0xd1754d, [[0.71, 1.157, 0.092], [0.64, 1.026, 0.343], [0.44, 1.019, 0.407],
    [0.21, 1.028, 0.31], [-0.025, 1.19, 0.128], [-0.015, 1.066, 0.091]]);
  addWire(group, 0xeac663, [[-0.465, 1.067, -0.09], [-0.406, 1.187, -0.121],
    [-0.35, 1.201, -0.037], [-0.315, 1.067, 0.041]]);
  return group;
}
