import type { Footprint } from './city';
import type { MapPoint } from './repair-navigation';

export interface CityMap {
  size: number;
  blockSize: number;
  parkCenter: number;
  lotSize: number;
}

export function prepareRepairMap(canvas: HTMLCanvasElement, map: CityMap, obstacles: readonly Footprint[]) {
  const paint = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const buildings = obstacles.filter(({ width, depth }) => width >= 3 && depth >= 2.3);
  return ([player, ...route]: readonly MapPoint[], destination: MapPoint, heading: number): void => {
    const frame = [player, ...route, destination];
    const minX = Math.min(...frame.map(p => p.x)), maxX = Math.max(...frame.map(p => p.x));
    const minZ = Math.min(...frame.map(p => p.z)), maxZ = Math.max(...frame.map(p => p.z));
    const scale = Math.min((width - 70) / Math.max(20, maxX - minX), (height - 70) / Math.max(19, maxZ - minZ));
    const x = (value: number) => (value - (minX + maxX) / 2) * scale + width / 2;
    const z = (value: number) => (value - (minZ + maxZ) / 2) * scale + height / 2;
    const rectangle = (cx: number, cz: number, w: number, d: number) => paint.fillRect(x(cx - w / 2), z(cz - d / 2), w * scale, d * scale);

    paint.fillStyle = '#243635';
    paint.fillRect(0, 0, width, height);
    for (let cx = (map.blockSize - map.size) / 2; cx < map.size / 2; cx += map.blockSize) {
      for (let cz = (map.blockSize - map.size) / 2; cz < map.size / 2; cz += map.blockSize) {
        paint.fillStyle = Math.abs(cx - map.parkCenter) < 1 && Math.abs(cz - map.parkCenter) < 1 ? '#526b55' : '#485752';
        rectangle(cx, cz, map.lotSize, map.lotSize);
      }
    }
    paint.fillStyle = '#72816b';
    rectangle(map.parkCenter, map.parkCenter, 6.6, map.lotSize);
    rectangle(map.parkCenter, map.parkCenter - 8.5, map.lotSize, 5.4);
    paint.fillStyle = '#2b4140';
    for (const building of buildings) rectangle(building.x, building.z, building.width, building.depth);

    if (route.length) {
      paint.beginPath();
      paint.moveTo(x(player.x), z(player.z));
      for (const point of route) paint.lineTo(x(point.x), z(point.z));
      paint.lineJoin = paint.lineCap = 'round';
      paint.strokeStyle = '#1f2929';
      paint.lineWidth = 12;
      paint.stroke();
      paint.strokeStyle = '#ffca79';
      paint.lineWidth = 6;
      paint.stroke();
    }

    paint.save();
    paint.translate(x(destination.x), z(destination.z));
    paint.rotate(Math.PI / 4);
    paint.fillStyle = '#ffca79';
    paint.strokeStyle = '#2c3834';
    paint.lineWidth = 4;
    paint.fillRect(-9, -9, 18, 18);
    paint.strokeRect(-9, -9, 18, 18);
    paint.restore();

    paint.save();
    paint.translate(x(player.x), z(player.z));
    paint.rotate(-heading);
    paint.beginPath();
    paint.moveTo(0, -15);
    paint.lineTo(11, 10);
    paint.lineTo(0, 6);
    paint.lineTo(-11, 10);
    paint.closePath();
    paint.fillStyle = '#bff7e2';
    paint.strokeStyle = '#223a37';
    paint.lineWidth = 4;
    paint.stroke();
    paint.fill();
    paint.restore();
    paint.fillStyle = '#b9c9bb';
    paint.font = '600 18px system-ui';
    paint.textAlign = 'right';
    paint.fillText('N', width - 13, 24);
  };
}
