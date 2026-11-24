import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model, canvasTexture } from '../diorama/model';
import { breadboardSize } from './breadboard';

export const tableSize = { width: 2.82, depth: 1.18, height: 0.99 };

export function addBreadboardToWorktable(table: THREE.Group, texture: THREE.Texture): void {
  const { width, depth, height } = breadboardSize;
  const board = new THREE.Group();
  board.position.set(0, tableSize.height + 0.002, 0.23);

  const body = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, 0.0012),
    new THREE.MeshStandardMaterial({ color: 0xdeddd1, roughness: 0.8 }));
  body.position.y = height / 2;
  body.castShadow = body.receiveShadow = true;
  board.add(body);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.0024, depth - 0.0024),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = height + 0.0001;
  face.receiveShadow = true;
  board.add(face);
  table.add(board);
}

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
  mat.position.set(0, tableSize.height + 0.002, 0);
  mat.receiveShadow = true;
  group.add(mat);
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
  const legX = width / 2 - 0.195;
  const legZ = depth / 2 - 0.155;
  for (const x of [-legX, legX]) {
    for (const z of [-legZ, legZ]) {
      model.box(metal, x, 0.46, z, 0.095, 0.92, 0.095);
      model.box(0x293933, x, 0.043, z, 0.14, 0.085, 0.14);
      model.part('cylinder', 0xc19568, [x, height + 0.002, z], [0.035, 0.007, 0.035]);
    }
    model.box(metal, x, 0.25, 0, 0.065, 0.063, 2 * legZ + 0.02);
  }
  for (const z of [-legZ, legZ]) {
    model.box(metal, 0, 0.85, z, 2 * legX + 0.04, 0.13, 0.07);
  }
  model.box(0x9e7754, 0, 0.94, depth / 2 + 0.003, width - 0.24, 0.013, 0.005);
  model.finish();
  addCuttingMat(group);
  return group;
}
