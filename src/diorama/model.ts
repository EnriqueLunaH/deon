import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const gableProfile = new THREE.Shape()
  .moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0, 1).closePath();
const shapes = {
  box: new THREE.BoxGeometry(1, 1, 1),
  bevel: new RoundedBoxGeometry(1, 1, 1, 1, 0.023),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  sphere: new THREE.SphereGeometry(0.5, 14, 10),
  bud: new THREE.IcosahedronGeometry(0.5, 0),
  leaf: new THREE.CircleGeometry(0.5, 5).rotateX(-Math.PI / 2),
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

/** Batches repeating details by shape, material and shadow setting. */
export class Model {
  private batches = new Map<string, {
    geometry: THREE.BufferGeometry;
    shadows: boolean;
    material: THREE.Material;
    instances: { transform: THREE.Matrix4; color: number }[];
  }>();
  private object = new THREE.Object3D();

  constructor(private group: THREE.Group, private castShadows = true) {}

  part(shape: Shape | THREE.BufferGeometry, color: number, position: Coordinates, size: Coordinates, rotation = origin,
    shadows = true, material: THREE.Material = matte): void {
    shadows = shadows && this.castShadows;
    const geometry = typeof shape === 'string' ? shapes[shape] : shape;
    const key = `${geometry.id}:${shadows}:${material.id}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { geometry, shadows, material, instances: [] };
      this.batches.set(key, batch);
    }

    this.object.position.set(...position);
    this.object.scale.set(...size);
    this.object.rotation.set(...rotation, 'YXZ');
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
    const rotation = new THREE.Euler().setFromQuaternion(orientation, 'YXZ');
    this.part('cylinder', color, [center.x, center.y, center.z],
      [radius * 2, distance.length(), radius * 2], [rotation.x, rotation.y, rotation.z], shadows);
  }

  finish(): void {
    const colorValue = new THREE.Color();
    for (const { geometry, shadows, material, instances } of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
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
