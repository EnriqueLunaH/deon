import * as THREE from 'three';
import { canvasTexture } from '../diorama/model';
import { benchName, benchSize, type BenchBoard, type BenchEquipment, type BenchItem, type BenchLayout, type BenchSource } from './bench-layout';
import { createFaceCanvas, drawBreadboardFace, drawBreadboardParts } from './breadboard-face';
import { Breadboard, type SupplyLeads } from './breadboard';
import type { mountFurniture } from './furniture';
import { itemLabel } from './inventory';
import { tr } from './locale';
import { readSupply, type SupplyReadback } from './power-supply';
import { matSize, supplySize } from './item-dimensions';
import { addBatteryToWorktable, addBreadboardToWorktable, addPowerSupplyToWorktable, batteryPorts } from './worktable';

export function mountBenchWorld(layout: BenchLayout, furniture: ReturnType<typeof mountFurniture>, changed: (shadows?: boolean) => void) {
  const mat = furniture.mat;
  const targets = new Map<THREE.Object3D, BenchEquipment>();
  const props = new Map<BenchEquipment, THREE.Group>();
  const displays = new Map<BenchSource, ReturnType<typeof addPowerSupplyToWorktable>>();
  const unloaded = new Breadboard();
  const faces = new Map<Breadboard, { base: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: THREE.Texture }>();
  const wiring = new Map<BenchBoard, { leads: SupplyLeads; source?: BenchSource; cables: THREE.Group }>();
  const preview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x97e5bd, transparent: true, opacity: 0.6, depthWrite: false }));
  preview.name = 'Equipment placement preview';
  preview.visible = false;
  mat.add(preview);
  const action = document.querySelector<HTMLButtonElement>('#furniture-action')!;
  const caption = action.querySelector('span')!;
  let draft: { item: BenchItem; moving?: BenchEquipment; stored?: BenchEquipment } | undefined;

  function dispose(group: THREE.Group): void {
    group.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      node.geometry.dispose();
      const material = node.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
    });
  }

  function mount(entry: BenchEquipment): void {
    let target: THREE.Group;
    if ('board' in entry) {
      const base = createFaceCanvas();
      const display = createFaceCanvas();
      const { width, height } = entry.board.layout.face;
      base.width = display.width = width;
      base.height = display.height = height;
      drawBreadboardFace(base.getContext('2d')!, entry.board.layout);
      const ctx = display.getContext('2d')!;
      ctx.drawImage(base, 0, 0);
      const texture = canvasTexture(display);
      const prop = addBreadboardToWorktable(mat, texture);
      prop.update(entry.board.layout);
      target = prop.target;
      faces.set(entry.board, { base, ctx, texture });
    } else if (entry.item.kind === 'supply') {
      const display = addPowerSupplyToWorktable(mat);
      display.update(readSupply(unloaded, entry.settings), entry.settings.voltage);
      displays.set(entry, display);
      target = display.target;
    } else {
      target = addBatteryToWorktable(mat, entry.item.pack);
    }
    target.name = benchName(entry);
    target.position.set(entry.position.x, 0.002, entry.position.z);
    props.set(entry, target);
    targets.set(target, entry);
  }

  function drawCables(entry: BenchBoard): void {
    const source = layout.sourceFor(entry);
    const { leads, layout: { size, face } } = entry.board;
    let previous = wiring.get(entry);
    if (previous?.leads === leads && previous.source === source) return;
    if (!previous) {
      const cables = new THREE.Group();
      cables.name = `Source leads for board ${entry.id}`;
      mat.add(cables);
      previous = { cables, leads, source };
      wiring.set(entry, previous);
    }
    const { cables } = previous;
    previous.leads = leads;
    previous.source = source;
    dispose(cables);
    cables.clear();
    if (!source) return;
    const ports = source.item.kind === 'battery' ? batteryPorts(source.item.pack) : undefined;
    for (const [terminal, color, jackX] of [['positive', 0xb43c36, 0.035], ['negative', 0x283530, 0.077]] as const) {
      const contact = leads[terminal];
      if (!contact) continue;
      const port = ports?.[terminal] ?? { x: jackX, y: supplySize.height / 2 - 0.026, z: supplySize.depth / 2 + 0.007 };
      const start = new THREE.Vector3(source.position.x + port.x, port.y + 0.002, source.position.z + port.z);
      const end = new THREE.Vector3(entry.position.x + (contact.x / face.width - 0.5) * (size.width - 0.0024),
        size.height + 0.0035, entry.position.z + (contact.y / face.height - 0.5) * (size.depth - 0.0024));
      const slack = Math.min(0.17, 0.065 + start.distanceTo(end) * 0.12);
      const path = new THREE.CubicBezierCurve3(start,
        new THREE.Vector3(start.x, Math.max(0.015, start.y - 0.012), start.z + slack),
        new THREE.Vector3(end.x, end.y + 0.034, end.z + slack), end);
      cables.add(new THREE.Mesh(new THREE.TubeGeometry(path, 32, 0.0018, 6),
        new THREE.MeshStandardMaterial({ color, roughness: 0.75 })));
    }
  }

  function render(entry: BenchBoard, power: SupplyReadback): void {
    const face = faces.get(entry.board)!;
    face.ctx.drawImage(face.base, 0, 0);
    drawBreadboardParts(face.ctx, entry.board, power);
    face.texture.needsUpdate = true;
    const source = layout.sourceFor(entry);
    if (source) displays.get(source)?.update(power, source.settings.voltage);
    const disconnected = wiring.get(entry)?.source;
    if (disconnected && disconnected !== source && !layout.boardFor(disconnected)) {
      displays.get(disconnected)?.update(readSupply(unloaded, disconnected.settings), disconnected.settings.voltage);
    }
    drawCables(entry);
    changed();
  }

  function hitMat(ray: THREE.Raycaster, margin = 0): THREE.Vector3 | undefined {
    if (!mat.visible) return;
    mat.updateWorldMatrix(true, false);
    const point = new THREE.Vector3();
    const center = mat.getWorldPosition(new THREE.Vector3());
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -center.y);
    if (!ray.ray.intersectPlane(plane, point) || !furniture.canReachMat(point)) return;
    mat.worldToLocal(point);
    if (Math.abs(point.x) <= matSize.width / 2 + margin && Math.abs(point.z) <= matSize.depth / 2 + margin) return point;
  }

  function aimed(ray: THREE.Raycaster): BenchEquipment | undefined {
    if (!mat.visible || (mat.parent === furniture.table && !furniture.table.visible)) return;
    mat.updateWorldMatrix(true, true);
    for (const hit of ray.intersectObjects([...targets.keys()], true)) {
      for (let parent = hit.object.parent; parent && parent !== mat; parent = parent.parent) {
        const entry = targets.get(parent);
        if (entry && furniture.canReachMat(hit.point)) return entry;
      }
    }
  }

  function update(ray: THREE.Raycaster, available: boolean, hovered?: BenchEquipment): void {
    const point = available && draft ? hitMat(ray, 0.1) : undefined;
    const visible = point !== undefined;
    if (visible !== preview.visible) changed();
    preview.visible = visible;
    if (!available || (!draft && !hovered)) return;
    action.hidden = false;
    const valid = Boolean(point && draft && layout.fits(draft.item, point, draft.moving));
    action.setAttribute('aria-disabled', String(Boolean(draft && !valid)));
    const label = draft ? valid ? tr(`Place ${itemLabel(draft.item)}`, `Colocar ${itemLabel(draft.item)}`)
      : tr('Aim at a clear spot on the mat', 'Apunta a un espacio libre del tapete')
      : tr(`Move ${benchName(hovered!)}`, `Mover ${benchName(hovered!)}`);
    if (caption.textContent !== label) caption.textContent = label;
    if (!point || !draft) return;
    const { width, depth } = benchSize(draft.item);
    const color = valid ? 0x97e5bd : 0xfa8f7e;
    if (preview.position.x !== point.x || preview.position.z !== point.z || preview.scale.x !== width ||
        preview.scale.z !== depth || preview.material.color.getHex() !== color) changed();
    preview.position.set(point.x, 0.003, point.z);
    preview.scale.set(width, 1, depth);
    preview.material.color.setHex(color);
    preview.material.depthTest = valid;
  }

  for (const entry of [...layout.boards, ...layout.sources]) mount(entry);
  return {
    aimed, update, render,
    pointsAtMat: (ray: THREE.Raycaster) => Boolean(hitMat(ray)),
    get draft() { return draft?.item; },
    get selectedStored() { return draft?.stored; },
    select(item: BenchItem, stored?: BenchEquipment) { draft = { item, stored }; changed(); },
    store(entry: BenchEquipment) {
      const target = props.get(entry);
      if (!target) return;
      const result = layout.store(entry);
      if (!result) return;
      dispose(target);
      target.removeFromParent();
      props.delete(entry);
      targets.delete(target);
      if ('board' in entry) {
        faces.delete(entry.board);
        const cables = wiring.get(entry)?.cables;
        if (cables) {
          dispose(cables);
          cables.removeFromParent();
          wiring.delete(entry);
        }
        const source = result.source;
        if (source) displays.get(source)?.update(readSupply(unloaded, source.settings), source.settings.voltage);
      } else displays.delete(entry);
      changed(true);
      return result.owner;
    },
    cancel() { draft = undefined; changed(); },
    nearMat() { return furniture.canReachMat(mat.getWorldPosition(new THREE.Vector3())); },
    move(ray: THREE.Raycaster) {
      const moving = aimed(ray);
      if (!moving) return false;
      draft = { item: moving.item, moving };
      changed();
      return true;
    },
    place(ray: THREE.Raycaster) {
      if (!draft) return;
      const point = hitMat(ray);
      if (!point || !layout.fits(draft.item, point, draft.moving)) return;
      const position = { x: point.x, z: point.z };
      const stored = draft.stored;
      if (stored && !layout.restoreEquipment(stored, position)) return;
      const entry = draft.moving ?? stored ?? layout.add(draft.item, position);
      if (draft.moving) {
        entry.position = position;
        props.get(entry)!.position.set(position.x, 0.002, position.z);
        const board = 'board' in entry ? entry : layout.boardFor(entry);
        const previous = board && wiring.get(board);
        if (previous) previous.source = undefined;
      } else mount(entry);
      const board = 'board' in entry ? entry : layout.boardFor(entry);
      if (board) drawCables(board);
      draft = undefined;
      layout.save();
      changed(true);
      return entry;
    },
  };
}
