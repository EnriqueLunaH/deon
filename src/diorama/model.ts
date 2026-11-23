import * as THREE from 'three';

const shapes = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  sphere: new THREE.SphereGeometry(0.5, 14, 10),
  leaf: new THREE.IcosahedronGeometry(0.5, 1),
  cone: new THREE.ConeGeometry(0.5, 1, 14),
};

type Shape = keyof typeof shapes;
type Coordinates = [number, number, number];
const origin: Coordinates = [0, 0, 0];

/** Batches repeating details into one draw call per shape, color and shadow setting. */
export class Model {
  private batches = new Map<string, {
    shape: Shape;
    color: number;
    shadows: boolean;
    transforms: THREE.Matrix4[];
  }>();
  private object = new THREE.Object3D();

  constructor(private group: THREE.Group) {}

  part(shape: Shape, color: number, position: Coordinates, size: Coordinates, rotation = origin, shadows = true): void {
    const key = `${shape}:${color}:${shadows}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { shape, color, shadows, transforms: [] };
      this.batches.set(key, batch);
    }

    this.object.position.set(...position);
    this.object.scale.set(...size);
    this.object.rotation.set(...rotation);
    this.object.updateMatrix();
    batch.transforms.push(this.object.matrix.clone());
  }

  box(color: number, x: number, y: number, z: number, width: number, height: number, depth: number, rotation = origin): void {
    this.part('box', color, [x, y, z], [width, height, depth], rotation);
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
    for (const { shape, color, shadows, transforms } of this.batches.values()) {
      const material = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
      const mesh = new THREE.InstancedMesh(shapes[shape], material, transforms.length);
      transforms.forEach((transform, index) => mesh.setMatrixAt(index, transform));
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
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
