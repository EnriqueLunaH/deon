/**
 * LightingSystem - Gestiona la iluminación y sombras de la escena
 * Responsabilidades:
 * - Configurar luces ambientales, direccionales y puntuales
 * - Habilitar y optimizar shadow mapping
 * - Proporcionar control sobre intensidad de luces
 */

import * as THREE from 'three';

export class LightingSystem {
  private ambientLight: THREE.AmbientLight;
  private directionalLight: THREE.DirectionalLight;
  private workLight: THREE.PointLight | null = null;

  constructor(scene: THREE.Scene) {
    // Luz ambiental (iluminación base suave)
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(this.ambientLight);

    // Luz direccional (sol/iluminación principal)
    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
    this.directionalLight.position.set(5, 8, 5); // Ángulo de ~45°
    this.directionalLight.castShadow = true;

    // Configurar shadow mapping para luz direccional
    this.directionalLight.shadow.mapSize.width = 2048;
    this.directionalLight.shadow.mapSize.height = 2048;
    this.directionalLight.shadow.camera.left = -10;
    this.directionalLight.shadow.camera.right = 10;
    this.directionalLight.shadow.camera.top = 10;
    this.directionalLight.shadow.camera.bottom = -10;
    this.directionalLight.shadow.camera.near = 0.5;
    this.directionalLight.shadow.camera.far = 50;
    this.directionalLight.shadow.bias = -0.0001; // Ajustar para artefactos de shadow

    scene.add(this.directionalLight);

    // Luz de trabajo (puntual, arriba de la protoboard) - Opcional
    this.addWorkLight(scene);
  }

  /**
   * Agregar luz puntual de trabajo (arriba de la protoboard)
   */
  private addWorkLight(scene: THREE.Scene): void {
    this.workLight = new THREE.PointLight(0xffffff, 0.3);
    this.workLight.position.set(0, 3, 0); // Arriba del centro
    this.workLight.castShadow = true;
    this.workLight.shadow.mapSize.width = 1024;
    this.workLight.shadow.mapSize.height = 1024;
    scene.add(this.workLight);
  }

  /**
   * Establecer intensidad de luz ambiental
   */
  public setAmbientIntensity(intensity: number): void {
    this.ambientLight.intensity = Math.max(0, Math.min(1, intensity));
  }

  /**
   * Establecer intensidad de luz direccional
   */
  public setDirectionalIntensity(intensity: number): void {
    this.directionalLight.intensity = Math.max(0, Math.min(2, intensity));
  }

  /**
   * Establecer intensidad de luz de trabajo
   */
  public setWorkLightIntensity(intensity: number): void {
    if (this.workLight) {
      this.workLight.intensity = Math.max(0, Math.min(1, intensity));
    }
  }

  /**
   * Obtener referencias a las luces
   */
  public getLights() {
    return {
      ambient: this.ambientLight,
      directional: this.directionalLight,
      work: this.workLight
    };
  }

  /**
   * Habilitar/deshabilitar sombras
   */
  public setShadowsEnabled(enabled: boolean): void {
    this.directionalLight.castShadow = enabled;
    if (this.workLight) {
      this.workLight.castShadow = enabled;
    }
  }
}
