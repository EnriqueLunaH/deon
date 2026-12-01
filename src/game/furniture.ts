import * as THREE from 'three';
import type { createCity, Footprint } from './city';
import { tr } from './locale';
import { eyeHeight } from './player';
import { createCuttingMat, createWorktable, matSize, tableSize } from './worktable';

export type Furniture = 'table' | 'mat';
type Pose = { x: number; y: number; z: number; turn: number };
type Placement = Pose | 'table';

const saveKey = 'deon.furniture';
const pickupRange = 3.65;
const quarterTurn = Math.PI / 2;
const center = new THREE.Vector2();

function readPose(value: unknown): Pose | undefined {
  if (!value || typeof value !== 'object') return;
  const { x, y, z, turn } = value as Partial<Pose>;
  if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number' &&
      [x, y, z].every(Number.isFinite) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn < 4) {
    return { x, y, z, turn };
  }
}

function footprint(pose: Pose, size: typeof tableSize): Footprint {
  const across = pose.turn % 2 === 1;
  return { x: pose.x, z: pose.z, width: across ? size.depth : size.width,
    depth: across ? size.width : size.depth, bottom: pose.y, top: pose.y + size.height };
}

function overlaps(a: Footprint, b: Footprint, padding = 0.04): boolean {
  return (a.top ?? Infinity) > (b.bottom ?? -Infinity) && (a.bottom ?? -Infinity) < (b.top ?? Infinity) &&
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 + padding &&
    Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + padding;
}

export function mountFurniture(city: ReturnType<typeof createCity>, camera: THREE.PerspectiveCamera, changed: (shadows?: boolean) => void) {
  const action = document.querySelector<HTMLButtonElement>('#furniture-action')!;
  const caption = action.querySelector('span')!;
  const reticle = document.querySelector<HTMLElement>('#furniture-reticle')!;
  const table = createWorktable();
  const mat = createCuttingMat();
  const half = city.map.size / 2;
  const preview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x97e5bd, transparent: true, opacity: 0.47, depthWrite: false, polygonOffset: true,
      polygonOffsetFactor: -2, polygonOffsetUnits: -5 }));
  preview.visible = false;
  preview.name = 'Furniture placement preview';
  city.group.add(table, preview);

  const defaultPose = { x: city.home.table.x, y: city.home.table.y, z: city.home.table.z, turn: 0 };
  let tablePose = defaultPose;
  let matPose: Placement = 'table';
  const tableCollider = footprint(tablePose, tableSize);
  const obstacles = [...city.obstacles, tableCollider];
  const raycaster = new THREE.Raycaster(undefined, undefined, 0, pickupRange);
  const ray = new THREE.Ray();
  const bounds = new THREE.Box3();
  const hit = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const target = new THREE.Vector3();
  const local = new THREE.Vector3();
  const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const terminal = new THREE.Vector3();
  let carrying: Furniture | undefined;

  function usableFloor(pose: Pose, area: Footprint): boolean {
    const dx = area.width / 2, dz = area.depth / 2;
    if (Math.abs(pose.x) + dx > half || Math.abs(pose.z) + dz > half) return false;
    return [[0, 0], [-dx, -dz], [-dx, dz], [dx, -dz], [dx, dz]].every(([x, z]) =>
      Math.abs(city.home.floorAt(pose.x + x, pose.z + z, pose.y) - pose.y) < 0.035);
  }

  function validFloorPose(item: Furniture, pose: Pose): boolean {
    const area = footprint(pose, item === 'table' ? tableSize : matSize);
    return usableFloor(pose, area) && !city.obstacles.some(obstacle => overlaps(area, obstacle)) &&
      (item === 'mat' ? !overlaps(area, tableCollider)
        : !city.home.clearances.some(obstacle => overlaps(area, obstacle)));
  }

  function applyTable(pose: Pose): void {
    table.position.set(pose.x, pose.y, pose.z);
    table.rotation.y = pose.turn * quarterTurn;
    table.visible = true;
    Object.assign(tableCollider, footprint(pose, tableSize));
    table.updateMatrixWorld(true);
  }

  function applyMat(pose: Placement): void {
    if (pose === 'table') {
      table.add(mat);
      mat.position.set(0, tableSize.height + matSize.height, 0);
      mat.rotation.y = 0;
    } else {
      city.group.add(mat);
      mat.position.set(pose.x, pose.y + matSize.height, pose.z);
      mat.rotation.y = pose.turn * quarterTurn;
    }
    mat.visible = true;
    mat.updateMatrixWorld(true);
  }

  try {
    const saved = JSON.parse(window.localStorage.getItem(saveKey) ?? 'null');
    const restoredTable = readPose(saved?.table);
    if (restoredTable && validFloorPose('table', restoredTable)) tablePose = restoredTable;
    applyTable(tablePose);
    const restoredMat = readPose(saved?.mat);
    if (restoredMat && validFloorPose('mat', restoredMat)) matPose = restoredMat;
  } catch {
    // Storage may be disabled. The room still starts with its default furniture.
    applyTable(tablePose);
  }
  applyMat(matPose);

  function save(): void {
    try {
      window.localStorage.setItem(saveKey, JSON.stringify({ table: tablePose, mat: matPose }));
    } catch {
      // Positions remain available for the current visit.
    }
  }

  function blocked(origin: THREE.Vector3, end: THREE.Vector3): boolean {
    const distance = origin.distanceTo(end);
    if (distance === 0) return false;
    ray.set(origin, direction.subVectors(end, origin).divideScalar(distance));
    for (const { x, z, width, depth, bottom = 0, top = 3.5 } of city.obstacles) {
      if (Math.abs(x - origin.x) > distance + width / 2 || Math.abs(z - origin.z) > distance + depth / 2) continue;
      bounds.min.set(x - width / 2, bottom, z - depth / 2);
      bounds.max.set(x + width / 2, top, z + depth / 2);
      if (ray.intersectBox(bounds, hit) && origin.distanceTo(hit) < distance - 0.035) return true;
    }
    return false;
  }

  function aimedItem(): Furniture | undefined {
    const nearTable = camera.position.distanceToSquared(table.position) <= (pickupRange + 1.5) ** 2;
    const matOnGround = mat.parent !== table && camera.position.distanceToSquared(mat.position) <= pickupRange ** 2;
    if (!nearTable && !matOnGround) return;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(center, camera);
    const { x, z, width, depth } = tableCollider;
    bounds.min.set(x - width / 2, tablePose.y, z - depth / 2);
    bounds.max.set(x + width / 2, tablePose.y + tableSize.height, z + depth / 2);
    const tablePoint = nearTable ? raycaster.ray.intersectBox(bounds, target) : null;
    const tableDistance = tablePoint ? camera.position.distanceTo(tablePoint) : Infinity;
    const matHit = matOnGround || mat.parent === table ? raycaster.intersectObject(mat, false)[0] : undefined;
    if (matHit && matHit.distance <= tableDistance && !blocked(camera.position, matHit.point)) return 'mat';
    if (tablePoint && tableDistance <= pickupRange && !blocked(camera.position, tablePoint)) return 'table';
  }

  function candidate(item: Furniture): { placement: Placement; valid: boolean } {
    const { position } = camera;
    const floor = position.y - eyeHeight;
    camera.getWorldDirection(direction);
    raycaster.ray.set(position, direction);
    if (item === 'mat' && table.visible) {
      surface.constant = -(table.position.y + tableSize.height);
      if (raycaster.ray.intersectPlane(surface, hit) && hit.distanceTo(position) <= pickupRange) {
        terminal.copy(hit);
        table.worldToLocal(local.copy(hit));
        if (Math.abs(local.x) <= tableSize.width / 2 && Math.abs(local.z) <= tableSize.depth / 2 &&
            !blocked(position, terminal)) return { placement: 'table', valid: true };
      }
    }
    const planar = Math.hypot(raycaster.ray.direction.x, raycaster.ray.direction.z);
    const lookDistance = raycaster.ray.direction.y < -0.08
      ? eyeHeight * planar / -raycaster.ray.direction.y : 2.65;
    const distance = THREE.MathUtils.clamp(lookDistance, item === 'table' ? 1.98 : 1.22, 3.58);
    const snap = (value: number) => Math.round(value * 8) / 8;
    const x = snap(position.x + raycaster.ray.direction.x / planar * distance);
    const z = snap(position.z + raycaster.ray.direction.z / planar * distance);
    const y = city.home.floorAt(x, z, floor);
    const turn = (Math.round(camera.rotation.y / quarterTurn) % 4 + 4) % 4;
    const pose = { x, y, z, turn };
    const player = { x: position.x, z: position.z, width: 0.66, depth: 0.66, bottom: floor, top: position.y };
    const valid = Math.abs(y - floor) < 0.19 && validFloorPose(item, pose) &&
      !overlaps(footprint(pose, item === 'table' ? tableSize : matSize), player) &&
      !blocked(position, target.set(x, y + 0.08, z));
    return { placement: pose, valid };
  }

  function update(available: boolean): void {
    const item = available && (carrying ?? aimedItem());
    const placement = available && carrying ? candidate(carrying) : undefined;
    const name = item === 'table' ? tr('worktable', 'mesa') : tr('cutting mat', 'tapete');
    action.hidden = reticle.hidden = !item;
    action.setAttribute('aria-disabled', String(placement?.valid === false));
    const label = placement
      ? placement.valid ? tr(`Place ${name}`, `Colocar ${name}`) : tr('Find a clear spot', 'Busca un espacio libre')
      : tr(`Pick up ${name}`, `Recoger ${name}`);
    if (item && caption.textContent !== label) caption.textContent = label;

    const visible = Boolean(placement?.valid);
    if (preview.visible !== visible) changed();
    preview.visible = visible;
    if (!placement?.valid) return;
    const onTable = placement.placement === 'table';
    const pose = placement.placement === 'table' ? tablePose : placement.placement;
    const height = pose.y + (onTable ? tableSize.height : 0) + 0.019;
    if (preview.position.x !== pose.x || preview.position.y !== height || preview.position.z !== pose.z ||
        preview.rotation.y !== pose.turn * quarterTurn) changed();
    preview.position.set(pose.x, height, pose.z);
    const size = carrying === 'table' ? tableSize : matSize;
    preview.scale.set(size.width, 1, size.depth);
    preview.rotation.y = pose.turn * quarterTurn;
  }

  function interact(): boolean {
    if (!carrying) {
      const item = aimedItem();
      if (!item) return false;
      carrying = item;
      if (item === 'table') {
        table.visible = false;
        tableCollider.top = tableCollider.bottom;
      } else {
        mat.visible = false;
      }
    } else {
      const { placement, valid } = candidate(carrying);
      if (!valid) return true;
      if (carrying === 'table' && placement !== 'table') {
        tablePose = placement;
        applyTable(tablePose);
      } else if (carrying === 'mat') {
        matPose = placement;
        applyMat(matPose);
      }
      carrying = undefined;
      save();
    }
    changed(true);
    update(true);
    return true;
  }

  return {
    table, obstacles, update, interact,
    get carrying() { return carrying; },
    nearTable() {
      return table.visible && Math.abs(camera.position.y - eyeHeight - tablePose.y) < 0.45 &&
        Math.hypot(camera.position.x - tablePose.x, camera.position.z - tablePose.z) <= 3.5 &&
        !blocked(camera.position, target.set(tablePose.x, tablePose.y + tableSize.height, tablePose.z));
    },
  };
}
