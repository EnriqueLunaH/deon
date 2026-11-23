/**
 * MeshFactory - Factory para crear geometrías 3D
 * Responsabilidades:
 * - Crear mesa 3D realista
 * - Crear protoboard con huecos individuales
 * - Proporcionar materiales reutilizables
 * - Optimizar geometrías (usar instancing donde sea posible)
 */

import * as THREE from 'three';
import type { Vector3D, TableConfig, ProtobreadConfig } from '../types';

export class MeshFactory {
  private materials: Map<string, THREE.Material> = new Map();

  constructor() {
    this.initializeMaterials();
  }

  /**
   * Inicializar materiales reutilizables
   */
  private initializeMaterials(): void {
    // Material para mesa (MDF gris)
    this.materials.set(
      'table',
      new THREE.MeshStandardMaterial({
        color: 0x888888,
        metalness: 0.1,
        roughness: 0.8,
        side: THREE.FrontSide
      })
    );

    // Material para base de protoboard (plástico beige)
    this.materials.set(
      'protoboard-base',
      new THREE.MeshStandardMaterial({
        color: 0xf5f5dc,
        metalness: 0.0,
        roughness: 0.9,
        side: THREE.FrontSide
      })
    );

    // Material para pistas de cobre
    this.materials.set(
      'copper',
      new THREE.MeshStandardMaterial({
        color: 0xb87333,
        metalness: 0.8,
        roughness: 0.2,
        side: THREE.FrontSide
      })
    );

    // Material para huecos (negro oscuro - interior)
    this.materials.set(
      'hole',
      new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        metalness: 0.3,
        roughness: 0.8,
        side: THREE.DoubleSide
      })
    );
  }

  /**
   * Obtener material por nombre
   */
  private getMaterial(name: string): THREE.Material {
    const material = this.materials.get(name);
    if (!material) {
      throw new Error(`Material '${name}' not found`);
    }
    return material;
  }

  /**
   * Crear mesa 3D realista
   * Dimensiones: ~1.5m x 1m (escala relativa)
   */
  public createTable(config?: Partial<TableConfig>): THREE.Mesh {
    const defaultConfig: TableConfig = {
      width: 3,
      depth: 2,
      height: 0.08,
      position: { x: 0, y: -0.5, z: 0 }
    };

    const finalConfig = { ...defaultConfig, ...config };

    // Crear geometría de caja
    const geometry = new THREE.BoxGeometry(
      finalConfig.width,
      finalConfig.height,
      finalConfig.depth
    );

    // Crear mesh
    const mesh = new THREE.Mesh(geometry, this.getMaterial('table'));
    mesh.position.set(
      finalConfig.position.x,
      finalConfig.position.y,
      finalConfig.position.z
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  /**
   * Crear protoboard realista (170 puntos = 17x10 huecos)
   */
  public createProtobread(config?: Partial<ProtobreadConfig>): THREE.Group {
    const defaultConfig: ProtobreadConfig = {
      rows: 10,
      columns: 17,
      position: { x: 0, y: 0, z: 0 }
    };

    const finalConfig = { ...defaultConfig, ...config };

    const group = new THREE.Group();

    // 1. Crear base de plástico (tablero principal)
    const baseWidth = 2.0; // ~54.6mm para 17 huecos
    const baseDepth = 1.17; // ~31.3mm para 10 huecos
    const baseHeight = 0.08;

    const baseGeometry = new THREE.BoxGeometry(baseWidth, baseHeight, baseDepth);
    const baseMesh = new THREE.Mesh(baseGeometry, this.getMaterial('protoboard-base'));
    baseMesh.position.y = 0.04;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // 2. Crear pistas de cobre (rayitas entre filas de huecos)
    this.addCopperTracks(group, baseWidth);

    // 3. Crear huecos cilíndricos (optimizado con instancing)
    this.addHoles(group, finalConfig.rows, finalConfig.columns, baseWidth, baseDepth);

    // Posicionar grupo completo
    group.position.set(
      finalConfig.position.x,
      finalConfig.position.y,
      finalConfig.position.z
    );

    return group;
  }

  /**
   * Agregar pistas de cobre a la protoboard
   */
  private addCopperTracks(group: THREE.Group, baseWidth: number): void {
    // Crear linea de cobre horizontal (separador entre filas de huecos)
    // Típicamente hay una línea central que separa las dos regiones
    const trackWidth = baseWidth * 0.9;
    const trackDepth = 0.015;
    const trackHeight = 0.001;

    const trackGeometry = new THREE.BoxGeometry(trackWidth, trackHeight, trackDepth);
    const track = new THREE.Mesh(trackGeometry, this.getMaterial('copper'));
    track.position.y = 0.041; // Justo sobre la base
    track.position.z = 0; // Centro
    track.castShadow = true;
    track.receiveShadow = true;
    group.add(track);

    // Agregar pequeñas pistas alrededor de los huecos (opcional - solo para realismo)
    // Esto es visualmente sutil pero mejora la apariencia
  }

  /**
   * Agregar huecos cilíndricos a la protoboard (optimizado con instancing)
   */
  private addHoles(
    group: THREE.Group,
    rows: number,
    columns: number,
    baseWidth: number,
    baseDepth: number
  ): void {
    // Dimensiones de los huecos
    const holeRadius = 0.004; // ~0.8mm
    const holeDepth = 0.015; // Profundidad

    // Espaciado entre huecos
    const holeSpacingX = baseWidth / (columns + 1);
    const holeSpacingZ = baseDepth / (rows + 1);

    // Crear geometría de cilindro para los huecos
    const holeGeometry = new THREE.CylinderGeometry(
      holeRadius, // Radio superior
      holeRadius, // Radio inferior
      holeDepth, // Altura
      8, // Segmentos radiales (8 es suficiente para cilindros pequeños)
      1, // Segmentos de altura
      false // Abrir arriba/abajo? No
    );

    // Crear material para huecos
    const holeMaterial = this.getMaterial('hole');

    // Crear instancias de huecos
    const totalHoles = rows * columns;
    const instancedGeometry = holeGeometry.clone();
    const instancedMesh = new THREE.InstancedMesh(
      instancedGeometry,
      holeMaterial,
      totalHoles
    );

    // Posicionar cada hueco
    const dummy = new THREE.Object3D();
    let index = 0;

    // Crear dos filas de huecos (típico de protoboard: fila arriba y fila abajo de la línea central)
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = (col - (columns - 1) / 2) * holeSpacingX;
        const z = (row - (rows - 1) / 2) * holeSpacingZ;
        const y = 0.05; // Altura de los huecos sobre la base

        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        instancedMesh.setMatrixAt(index, dummy.matrix);
        index++;
      }
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
    instancedMesh.castShadow = true;
    instancedMesh.receiveShadow = true;
    group.add(instancedMesh);
  }

  /**
   * Crear un componente simple (cubo) para pruebas
   */
  public createTestCube(position: Vector3D): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const material = new THREE.MeshStandardMaterial({ color: 0xff0000 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position.x, position.y, position.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
