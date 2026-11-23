/**
 * Tipos compartidos para la aplicación
 */

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface MaterialConfig {
  color: string | number;
  metalness?: number;
  roughness?: number;
  emissive?: string | number;
}

export interface GeometryConfig {
  width: number;
  height: number;
  depth: number;
}

export interface LightConfig {
  intensity: number;
  color?: number | string;
  position?: Vector3D;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface ProtobreadConfig {
  rows: number;
  columns: number;
  position: Vector3D;
}

export interface TableConfig {
  width: number;
  depth: number;
  height: number;
  position: Vector3D;
}
