import type { Footprint } from './city';

export interface MapPoint { x: number; z: number }

export interface RepairSite extends MapPoint {
  id: string;
  shop?: string;
  y: number;
  yaw: number;
  width: number;
}

export interface RepairStop {
  site: RepairSite;
  entrance: MapPoint;
  station: MapPoint;
  arrival: MapPoint;
}

export const distanceTo = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.z - b.z);

export function createRepairNavigation(size: number, obstacles: readonly Footprint[]) {
  const side = Math.ceil(size / 1.12);
  const step = size / side;
  const half = size / 2;
  const blocked = new Uint8Array(side * side);
  const cell = (coordinate: number) => Math.floor((coordinate + half) / step);
  const indexAt = ({ x, z }: MapPoint) => {
    const i = cell(x), j = cell(z);
    return i >= 0 && i < side && j >= 0 && j < side ? j * side + i : -1;
  };
  const pointAt = (index: number): MapPoint => ({ x: (index % side + 0.5) * step - half,
    z: (Math.floor(index / side) + 0.5) * step - half });
  const margin = 0.34 + step / 2;
  for (const { x, z, width, depth } of obstacles) {
    const fromX = Math.max(0, Math.ceil((x - width / 2 - margin + half) / step - 0.5));
    const toX = Math.min(side - 1, Math.floor((x + width / 2 + margin + half) / step - 0.5));
    const fromZ = Math.max(0, Math.ceil((z - depth / 2 - margin + half) / step - 0.5));
    const toZ = Math.min(side - 1, Math.floor((z + depth / 2 + margin + half) / step - 0.5));
    for (let row = fromZ; row <= toZ; row++) {
      if (fromX <= toX) blocked.fill(1, row * side + fromX, row * side + toX + 1);
    }
  }

  function walkable(point: MapPoint): boolean {
    const index = indexAt(point);
    return index !== -1 && !blocked[index];
  }

  function clearLine(a: MapPoint, b: MapPoint): boolean {
    const steps = Math.ceil(distanceTo(a, b) / (step * 0.25));
    for (let i = 1; i < steps; i++) {
      if (!walkable({ x: a.x + (b.x - a.x) * i / steps, z: a.z + (b.z - a.z) * i / steps })) return false;
    }
    return true;
  }

  const next = new Int32Array(blocked.length);
  const queue = new Int32Array(blocked.length);
  let target = -1;
  function route(from: MapPoint, to: MapPoint): MapPoint[] {
    const goal = indexAt(to);
    if (goal < 0 || blocked[goal]) return [];
    if (target !== goal) {
      target = goal;
      next.fill(-1);
      next[goal] = goal;
      let tail = 0;
      queue[tail++] = goal;
      const visit = (neighbor: number, parent: number) => {
        if (next[neighbor] !== -1 || blocked[neighbor]) return;
        next[neighbor] = parent;
        queue[tail++] = neighbor;
      };
      for (let head = 0; head < tail; head++) {
        const index = queue[head];
        const column = index % side;
        if (column > 0) visit(index - 1, index);
        if (column < side - 1) visit(index + 1, index);
        if (index >= side) visit(index - side, index);
        if (index < next.length - side) visit(index + side, index);
      }
    }
    let start = indexAt(from);
    // A player can hug scenery more closely than the route grid allows.
    if (start < 0 || next[start] < 0) {
      let nearest = Infinity;
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          const candidate = indexAt({ x: from.x + dx * step, z: from.z + dz * step });
          if (candidate < 0 || next[candidate] < 0) continue;
          const distance = distanceTo(from, pointAt(candidate));
          if (distance >= nearest) continue;
          start = candidate;
          nearest = distance;
        }
      }
    }
    if (start < 0 || next[start] < 0) return [];
    if (walkable(from) && clearLine(from, to)) return [from, to];
    const path = [from, pointAt(start)];
    while (start !== goal) {
      start = next[start];
      path.push(pointAt(start));
    }
    path.push(to);
    const waypoints = [from];
    for (let i = 0; i < path.length - 1;) {
      let end = Math.min(i + 24, path.length - 1);
      while (end > i + 1 && (!walkable(path[i]) || !clearLine(path[i], path[end]))) end--;
      waypoints.push(path[end]);
      i = end;
    }
    return waypoints;
  }

  function stops(sites: readonly RepairSite[]): RepairStop[] {
    const result: RepairStop[] = [];
    for (const site of sites) {
      const sin = Math.round(Math.sin(site.yaw)), cos = Math.round(Math.cos(site.yaw));
      const at = (across: number, outward: number): MapPoint => ({
        x: site.x + across * cos + outward * sin, z: site.z - across * sin + outward * cos,
      });
      const entrance = [at(0, 2.55), at(-0.55, 3.15), at(0.55, 3.65)].find(walkable);
      if (!entrance) continue;
      for (const outward of [2.65, 3.35, 4.35]) {
        const offset = Math.min(site.width * 0.38, 3.35);
        const side = [-offset, offset].find(across => [at(across, outward), at(across, outward + 1.15)].every(walkable) &&
          clearLine(entrance, at(across, outward + 1.15)));
        if (side === undefined) continue;
        result.push({ site, entrance, station: at(side, outward), arrival: at(side, outward + 1.15) });
        break;
      }
    }
    return result;
  }

  return { route, stops };
}
