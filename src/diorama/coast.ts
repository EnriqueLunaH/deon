import * as THREE from 'three';

export const regionSize = { units: 80, metersPerUnit: 10_000 };
export const districtLocation = new THREE.Vector2(-1.5, 14.2);
const half = regionSize.units / 2;
const islands = [
  { x: -9, z: -6, width: 21, depth: 31, angle: -0.51, elevation: 14 },
  { x: 8, z: -14, width: 13, depth: 15, angle: 0.34, elevation: 6.2 },
  { x: 23, z: 11, width: 9.5, depth: 14, angle: -0.48, elevation: 8.8 },
  { x: -20, z: 24, width: 9, depth: 6.8, angle: -0.37, elevation: 6 },
  { x: 17, z: 28, width: 4.3, depth: 5.5, angle: 0.4, elevation: 4.5 },
  { x: 30, z: -22, width: 4.7, depth: 7, angle: -0.23, elevation: 4.1 },
].map(island => ({
  ...island,
  cos: Math.cos(island.angle),
  sin: Math.sin(island.angle),
}));

function elevation(x: number, z: number): number {
  let coast = -8;
  for (const island of islands) {
    const dx = x - island.x;
    const dz = z - island.z;
    const axisX = dx * island.cos + dz * island.sin;
    const axisZ = dz * island.cos - dx * island.sin;
    const radius = Math.hypot(axisX / island.width, axisZ / island.depth);
    coast = Math.max(coast, (1 - radius) * island.elevation);
  }
  const texture = Math.sin(x * 0.39 + z * 0.18) * 0.55
    + Math.cos(z * 0.52 - x * 0.17) * 0.4 + Math.sin(x * 0.98 - z * 0.73) * 0.18;
  const shore = coast + texture;
  const ridge = 1.22 + 0.28 * Math.sin(x * 0.35 - z * 0.26) + 0.17 * Math.cos(z * 0.57 + x * 0.58);
  return shore > 0 ? shore * ridge : shore;
}

const levels = [-8, -4, -1, 0.12, 0.75, 3.8, 7.8, 12, 18];
const palette = [0x377987, 0x478e98, 0x6eb2a8, 0xb1c8a0, 0xc9b58a, 0x7e9b68, 0x54775b, 0x7d8271, 0xd2c4a3]
  .map(color => new THREE.Color(color));

function terrainColor(height: number, color: THREE.Color): THREE.Color {
  const index = levels.findIndex(level => height < level);
  if (index === -1) return color.copy(palette[palette.length - 1]);
  if (index === 0) return color.copy(palette[0]);
  return color.copy(palette[index - 1]).lerp(palette[index],
    (height - levels[index - 1]) / (levels[index] - levels[index - 1]));
}

function surface(height: number): number {
  return Math.max(0, height) * 0.69;
}

export function createCoast(): THREE.Group {
  const group = new THREE.Group();
  const sides = new THREE.MeshStandardMaterial({ color: 0x38646b, roughness: 0.88 });
  // The colored terrain closes the slab in place of the +Y face.
  const top = new THREE.MeshBasicMaterial({ visible: false });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(regionSize.units, 2.1, regionSize.units),
    [sides, sides, top, sides, sides, sides]);
  slab.position.y = -1.05;
  group.add(slab);

  const terrain = new THREE.PlaneGeometry(regionSize.units, regionSize.units, 184, 184);
  terrain.rotateX(-Math.PI / 2);
  const position = terrain.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();

  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const height = elevation(x, z);
    position.setY(index, surface(height));
    terrainColor(height, color).multiplyScalar(0.98 + 0.02 * Math.cos(x * 3.2 + z * 4.1)).toArray(colors, index * 3);
  }
  terrain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  group.add(new THREE.Mesh(terrain, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));

  // The same geographic point is highlighted on the model and the inset map.
  const height = surface(elevation(districtLocation.x, districtLocation.y));
  const marker = new THREE.Group();
  marker.position.set(districtLocation.x, height + 0.73, districtLocation.y);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.03, 32),
    new THREE.MeshBasicMaterial({ color: 0xb34430, side: THREE.DoubleSide, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2, 8),
    new THREE.MeshBasicMaterial({ color: 0xf5dec2, toneMapped: false }));
  stem.position.y = 1;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xb34430, toneMapped: false }));
  dot.position.y = 2.15;
  marker.add(ring, stem, dot);
  group.add(marker);
  return group;
}

export function drawRegionMap(canvas: HTMLCanvasElement, pin: HTMLButtonElement): void {
  const context = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const side = Math.min(width, height);
  const offsetX = (width - side) / 2;
  const offsetY = (height - side) / 2;
  const map = context.createImageData(width, height);
  const color = new THREE.Color();

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = (column - offsetX) / side * regionSize.units - half;
      const z = (row - offsetY) / side * regionSize.units - half;
      const altitude = elevation(x, z);
      terrainColor(altitude, color);
      const contour = altitude > 0.7 && altitude % 2.1 < 0.12;
      if (contour) color.multiplyScalar(0.83);
      const index = (row * width + column) * 4;
      color.convertLinearToSRGB();
      map.data[index] = color.r * 255;
      map.data[index + 1] = color.g * 255;
      map.data[index + 2] = color.b * 255;
      map.data[index + 3] = 255;
    }
  }
  context.putImageData(map, 0, 0);
  context.strokeStyle = 'rgba(233,255,242,0.25)';
  context.lineWidth = 1;
  for (let x = 22; x < width; x += 42) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = 13; y < height; y += 42) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  const markerX = offsetX + (districtLocation.x + half) / regionSize.units * side;
  const markerY = offsetY + (districtLocation.y + half) / regionSize.units * side;
  pin.style.left = `${markerX / width * 100}%`;
  pin.style.top = `${markerY / height * 100}%`;
}
