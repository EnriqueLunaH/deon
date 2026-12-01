import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model, canvasTexture } from '../diorama/model';
import type { BreadboardLayout, SupplyLeads } from './breadboard';
import { tr } from './locale';
import type { SupplyReadback } from './power-supply';
import { voltageKnobDegrees } from './voltage-knob';

export const tableSize = { width: 2.82, depth: 1.18, height: 0.99 };
const legX = tableSize.width / 2 - 0.195;
const legZ = tableSize.depth / 2 - 0.155;
const fastenerDiameter = 0.035;
const matClearance = 0.045;
export const matSize = { width: 2 * (legX - matClearance) - fastenerDiameter, depth: 0.87, height: 0.006 };
const boardDepthPosition = 0.23;
const matHeight = tableSize.height + matSize.height + 0.002;

export function addBreadboardToWorktable(table: THREE.Group, texture: THREE.Texture) {
  const board = new THREE.Group();
  board.position.set(0, matHeight, boardDepthPosition);

  const body = new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xdeddd1, roughness: 0.8 }));
  body.castShadow = body.receiveShadow = true;
  board.add(body);

  const face = new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
  face.rotation.x = -Math.PI / 2;
  face.receiveShadow = true;
  board.add(face);
  table.add(board);

  let previousLayout: BreadboardLayout | undefined;
  function update(layout: BreadboardLayout): boolean {
    if (layout === previousLayout) return false;
    previousLayout = layout;
    const { width, depth, height } = layout.size;
    body.geometry.dispose();
    body.geometry = new RoundedBoxGeometry(width, height, depth, 2, 0.0012);
    body.position.y = height / 2;
    face.geometry.dispose();
    face.geometry = new THREE.PlaneGeometry(width - 0.0024, depth - 0.0024);
    face.position.y = height + 0.0001;
    return true;
  }
  return { target: board, update };
}

export function addPowerSupplyToWorktable(table: THREE.Group) {
  const width = 0.21;
  const height = 0.105;
  const depth = 0.15;
  const supply = new THREE.Group();
  supply.position.set(0.255, matHeight + height / 2, 0.19);
  table.add(supply);

  const body = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: 0x646e69, roughness: 0.65 }));
  body.castShadow = body.receiveShadow = true;
  supply.add(body);

  const display = document.createElement('canvas');
  display.width = 256;
  display.height = 120;
  const ctx = display.getContext('2d')!;
  const texture = canvasTexture(display);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.056),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(-0.032, 0.012, depth / 2 + 0.001);
  supply.add(screen);

  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16),
    new THREE.MeshStandardMaterial({ color: 0x262d2a }));
  knob.rotation.x = Math.PI / 2;
  const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.007, 0.001),
    new THREE.MeshStandardMaterial({ color: 0xe8f2de }));
  indicator.position.set(0, 0.008, 0.0055);
  const dial = new THREE.Group();
  dial.position.set(0.061, 0.02, depth / 2 + 0.004);
  dial.add(knob, indicator);
  supply.add(dial);

  const terminals = [
    { terminal: 'positive', x: 0.035, color: 0xb43c36 },
    { terminal: 'negative', x: 0.077, color: 0x283530 },
  ] as const;
  const cables = new THREE.Group();
  table.add(cables);
  for (const { x, color } of terminals) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
      new THREE.MeshStandardMaterial({ color }));
    post.rotation.x = Math.PI / 2;
    post.position.set(x, -0.026, depth / 2 + 0.003);
    supply.add(post);
  }

  let previousLeads: SupplyLeads | undefined;
  function update(power: SupplyReadback, leads: SupplyLeads, setVoltage: number, layout: BreadboardLayout): void {
    dial.rotation.z = THREE.MathUtils.degToRad(-voltageKnobDegrees(setVoltage));
    ctx.fillStyle = '#102520';
    ctx.fillRect(0, 0, 256, 120);
    ctx.fillStyle = power.mode === 'Off' ? '#9eaea3' : '#9fe9c3';
    ctx.font = '600 24px monospace';
    const mode = !power.converged ? tr('NO READ', 'SIN LECTURA') : power.shorted ? tr('CC / SHORT', 'CC / CORTO')
      : power.mode === 'Off' ? tr('OFF', 'APAGADA') : power.mode;
    ctx.fillText(mode, 14, 29);
    ctx.font = 'bold 30px monospace';
    ctx.fillText(power.converged ? `${power.voltage.toFixed(2)} V` : '— V', 14, 69);
    ctx.fillText(power.converged ? `${power.current.toFixed(1)} mA` : '— mA', 14, 105);
    texture.needsUpdate = true;
    if (previousLeads === leads) return;
    previousLeads = leads;
    for (const cable of cables.children as THREE.Mesh<THREE.TubeGeometry, THREE.MeshStandardMaterial>[]) {
      cable.geometry.dispose();
      cable.material.dispose();
    }
    cables.clear();
    const { size, face } = layout;
    for (const { terminal, x, color } of terminals) {
      const contact = leads[terminal];
      if (!contact) continue;
      const start = new THREE.Vector3(supply.position.x + x, supply.position.y - 0.026, supply.position.z + depth / 2 + 0.007);
      const end = new THREE.Vector3(
        (contact.x / face.width - 0.5) * (size.width - 0.0024),
        matHeight + size.height + 0.0015,
        boardDepthPosition + (contact.y / face.height - 0.5) * (size.depth - 0.0024),
      );
      const curve = new THREE.CubicBezierCurve3(start,
        new THREE.Vector3(start.x, start.y - 0.015, start.z + 0.11),
        new THREE.Vector3(end.x + 0.08, end.y + 0.025, end.z + 0.075),
        end);
      cables.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.0018, 6),
        new THREE.MeshStandardMaterial({ color, roughness: 0.75 })));
    }
  }
  return { target: supply, update };
}

export function createCuttingMat(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  const gridStep = 20;
  canvas.height = 440;
  canvas.width = Math.round(canvas.height * matSize.width / matSize.depth / gridStep) * gridStep;
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2a514f';
  ctx.fillRect(0, 0, width, height);
  for (let x = gridStep; x < width; x += gridStep) {
    ctx.strokeStyle = x % 100 === 0 ? '#72958b' : '#50776e';
    ctx.beginPath();
    ctx.moveTo(x, gridStep);
    ctx.lineTo(x, height - gridStep);
    ctx.stroke();
  }
  for (let y = gridStep; y < height; y += gridStep) {
    ctx.strokeStyle = y % 100 === 0 ? '#72958b' : '#50776e';
    ctx.beginPath();
    ctx.moveTo(gridStep, y);
    ctx.lineTo(width - gridStep, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#9ebaac';
  ctx.strokeRect(gridStep, gridStep, width - 2 * gridStep, height - 2 * gridStep);
  ctx.fillStyle = '#8fafa0';
  for (const y of [5, 11, height - 12, height - 6]) {
    ctx.fillRect(0, y, width, 3);
  }
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(matSize.width, matSize.depth).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: canvasTexture(canvas), roughness: 0.92 }));
  mat.name = 'Striped cutting mat';
  mat.receiveShadow = true;
  return mat;
}

export function createWorktable(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Movable worktable';
  const model = new Model(group);
  const { width, depth, height } = tableSize;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(width, 0.093, depth, 3, 0.033),
    new THREE.MeshStandardMaterial({ color: 0x9b6140, roughness: 0.8 }));
  slab.position.y = height - 0.0465;
  slab.castShadow = slab.receiveShadow = true;
  group.add(slab);

  const metal = 0x344a46;
  for (const x of [-legX, legX]) {
    for (const z of [-legZ, legZ]) {
      model.box(metal, x, 0.46, z, 0.095, 0.92, 0.095);
      model.box(0x293933, x, 0.043, z, 0.14, 0.085, 0.14);
      model.part('cylinder', 0xc19568, [x, height + 0.002, z], [fastenerDiameter, 0.007, fastenerDiameter]);
    }
    model.box(metal, x, 0.25, 0, 0.065, 0.063, 2 * legZ + 0.02);
  }
  for (const z of [-legZ, legZ]) {
    model.box(metal, 0, 0.85, z, 2 * legX + 0.04, 0.13, 0.07);
  }
  model.box(0x9e7754, 0, 0.94, depth / 2 + 0.003, width - 0.24, 0.013, 0.005);
  model.finish();
  return group;
}
