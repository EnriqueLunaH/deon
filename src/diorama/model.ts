import * as THREE from 'three';

const gableProfile = new THREE.Shape()
  .moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0, 1).closePath();
const canopy = new THREE.IcosahedronGeometry(0.5, 1);
const foliage = canopy.getAttribute('position');
const leafColors = new Float32Array(foliage.count * 3);
for (let index = 0; index < foliage.count; index++) {
  const x = foliage.getX(index);
  const y = foliage.getY(index);
  const z = foliage.getZ(index);
  const dapple = Math.sin(x * 23 + y * 15) * Math.cos(z * 18 - y * 9);
  const bulge = 1 + dapple * 0.14 + Math.sin(y * 13 + z * 8) * 0.075;
  foliage.setXYZ(index, x * bulge, y * bulge, z * bulge);
  const shade = 0.79 + y * 0.25 + dapple * 0.13;
  leafColors.set([shade * 1.075, shade, shade * 0.93], index * 3);
}
canopy.setAttribute('color', new THREE.BufferAttribute(leafColors, 3));
canopy.computeVertexNormals();

const shapes = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  sphere: new THREE.SphereGeometry(0.5, 14, 10),
  leaf: canopy,
  cone: new THREE.ConeGeometry(0.5, 1, 14),
  ground: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  panel: new THREE.PlaneGeometry(1, 1),
  gable: new THREE.ExtrudeGeometry(gableProfile, { depth: 1, bevelEnabled: false })
    .translate(0, 0, -0.5).rotateY(-Math.PI / 2),
};

type Shape = keyof typeof shapes;
type Coordinates = [number, number, number];
const origin: Coordinates = [0, 0, 0];
const matte = new THREE.MeshStandardMaterial({ roughness: 0.88 });
const foliageMatte = new THREE.MeshStandardMaterial({ roughness: 0.97, vertexColors: true });

/** Batches repeating details by shape, material and shadow setting. */
export class Model {
  private batches = new Map<string, {
    shape: Shape;
    shadows: boolean;
    material: THREE.Material;
    instances: { transform: THREE.Matrix4; color: number }[];
  }>();
  private object = new THREE.Object3D();

  constructor(private group: THREE.Group, private castShadows = true) {}

  part(shape: Shape, color: number, position: Coordinates, size: Coordinates, rotation = origin,
    shadows = true, material: THREE.Material = shape === 'leaf' ? foliageMatte : matte): void {
    shadows = shadows && this.castShadows;
    const key = `${shape}:${shadows}:${material.id}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { shape, shadows, material, instances: [] };
      this.batches.set(key, batch);
    }

    this.object.position.set(...position);
    this.object.scale.set(...size);
    this.object.rotation.set(...rotation);
    this.object.updateMatrix();
    batch.instances.push({ transform: this.object.matrix.clone(), color });
  }

  box(color: number, x: number, y: number, z: number, width: number, height: number, depth: number,
    rotation = origin, material: THREE.Material = matte): void {
    this.part('box', color, [x, y, z], [width, height, depth], rotation, true, material);
  }

  ground(color: number, x: number, y: number, z: number, width: number, depth: number, material: THREE.Material): void {
    this.part('ground', color, [x, y, z], [width, 1, depth], origin, false, material);
  }

  beam(color: number, radius: number, start: Coordinates, end: Coordinates, shadows = true): void {
    const center = new THREE.Vector3(...start).lerp(new THREE.Vector3(...end), 0.5);
    const distance = new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
    const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), distance.clone().normalize());
    const rotation = new THREE.Euler().setFromQuaternion(orientation);
    this.part('cylinder', color, [center.x, center.y, center.z],
      [radius * 2, distance.length(), radius * 2], [rotation.x, rotation.y, rotation.z], shadows);
  }

  finish(): void {
    const colorValue = new THREE.Color();
    for (const { shape, shadows, material, instances } of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(shapes[shape], material, instances.length);
      instances.forEach(({ transform, color }, index) => {
        mesh.setMatrixAt(index, transform);
        mesh.setColorAt(index, colorValue.setHex(color));
      });
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
  }
}

export function seededRandom(seed: number): () => number {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
