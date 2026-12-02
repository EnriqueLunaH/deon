import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model, canvasTexture } from '../diorama/model';
import type { BreadboardLayout } from './breadboard';
import { batterySizes, matSize, supplySize, tableFastenerDiameter, tableLegX, tableSize } from './item-dimensions';
import { tr } from './locale';
import type { SupplyReadback } from './power-supply';
import { voltageKnobDegrees } from './voltage-knob';

const legZ = tableSize.depth / 2 - 0.155;

export function addBreadboardToWorktable(table: THREE.Object3D, texture: THREE.Texture) {
  const board = new THREE.Group();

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

export function addPowerSupplyToWorktable(table: THREE.Object3D) {
  const { width, height, depth } = supplySize;
  const supply = new THREE.Group();
  table.add(supply);

  const body = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: 0x646e69, roughness: 0.65 }));
  body.position.y = height / 2;
  body.castShadow = body.receiveShadow = true;
  supply.add(body);

  const display = document.createElement('canvas');
  display.width = 512;
  display.height = 240;
  const ctx = display.getContext('2d')!;
  ctx.scale(2, 2);
  const texture = canvasTexture(display);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.056),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(-0.032, height / 2 + 0.012, depth / 2 + 0.001);
  supply.add(screen);

  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16),
    new THREE.MeshStandardMaterial({ color: 0x262d2a }));
  knob.rotation.x = Math.PI / 2;
  const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.007, 0.001),
    new THREE.MeshStandardMaterial({ color: 0xe8f2de }));
  indicator.position.set(0, 0.008, 0.0055);
  const dial = new THREE.Group();
  dial.position.set(0.061, height / 2 + 0.02, depth / 2 + 0.004);
  dial.add(knob, indicator);
  supply.add(dial);

  const terminals = [
    { terminal: 'positive', x: 0.035, color: 0xb43c36 },
    { terminal: 'negative', x: 0.077, color: 0x283530 },
  ] as const;
  for (const { x, color } of terminals) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
      new THREE.MeshStandardMaterial({ color }));
    post.rotation.x = Math.PI / 2;
    post.position.set(x, height / 2 - 0.026, depth / 2 + 0.003);
    supply.add(post);
  }

  function update(power: SupplyReadback, setVoltage: number): void {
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
  }
  return { target: supply, update };
}

export function batteryPorts(pack: '9v' | '2aa') {
  const { width, height } = batterySizes[pack];
  return {
    positive: { x: width / 2 - 0.005, y: height + 0.003, z: 0.00635 },
    negative: { x: width / 2 - 0.005, y: height + 0.003, z: -0.00635 },
  };
}

export function addBatteryToWorktable(table: THREE.Object3D, pack: '9v' | '2aa'): THREE.Group {
  const { width, height, depth } = batterySizes[pack];
  const battery = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: pack === '9v' ? 0x714c37 : 0x3a575b, roughness: 0.77 }));
  body.position.y = height / 2;
  body.castShadow = body.receiveShadow = true;
  battery.add(body);
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = Math.round(canvas.width * depth / width);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = pack === '9v' ? '#714c37' : '#3a575b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#eee0ae';
  ctx.font = 'bold 65px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(pack === '9v' ? 'NiMH' : '2 × AA', canvas.width * 0.42, canvas.height * 0.6);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.003, depth - 0.003),
    new THREE.MeshStandardMaterial({ map: canvasTexture(canvas) }));
  label.rotation.x = -Math.PI / 2;
  label.position.y = height + 0.001;
  battery.add(label);
  const ports = batteryPorts(pack);
  for (const [name, color] of [['positive', 0xb43c36], ['negative', 0x283530]] as const) {
    const { x, y, z } = ports[name];
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0024, 16),
      new THREE.MeshStandardMaterial({ color }));
    post.position.set(x, y, z);
    battery.add(post);
  }
  table.add(battery);
  return battery;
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
  for (const x of [-tableLegX, tableLegX]) {
    for (const z of [-legZ, legZ]) {
      model.box(metal, x, 0.46, z, 0.095, 0.92, 0.095);
      model.box(0x293933, x, 0.043, z, 0.14, 0.085, 0.14);
      model.part('cylinder', 0xc19568, [x, height + 0.002, z], [tableFastenerDiameter, 0.007, tableFastenerDiameter]);
    }
    model.box(metal, x, 0.25, 0, 0.065, 0.063, 2 * legZ + 0.02);
  }
  for (const z of [-legZ, legZ]) {
    model.box(metal, 0, 0.85, z, 2 * tableLegX + 0.04, 0.13, 0.07);
  }
  model.box(0x9e7754, 0, 0.94, depth / 2 + 0.003, width - 0.24, 0.013, 0.005);
  model.finish();
  return group;
}
