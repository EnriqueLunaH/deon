/**
 * SceneManager - Gestiona la escena de Three.js, renderizado y loop de animación
 * Responsabilidades:
 * - Inicializar y configurar escena, cámara y renderer
 * - Gestionar el loop de animación
 * - Manejar redimensionamiento de ventana
 * - Configurar propiedades de renderizado (sombras, anti-aliasing, etc.)
 */

import * as THREE from 'three';

export class SceneManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private animationFrameId: number | null = null;
  private updateCallbacks: Array<(deltaTime: number) => void> = [];
  private lastTime: number = 0;

  constructor(private canvas: HTMLCanvasElement) {
    // Inicializar escena
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcccccc); // Fondo gris neutral
    this.scene.fog = new THREE.Fog(0xcccccc, 100, 200); // Niebla para profundidad

    // Inicializar cámara
    this.camera = this.createCamera();

    // Inicializar renderer
    this.renderer = this.createRenderer(canvas);

    // Manejar redimensionamiento
    const resizeObserver = new ResizeObserver(() => this.onWindowResize());
    resizeObserver.observe(canvas);

    // Iniciar loop de animación
    this.animate();
  }

  /**
   * Crear cámara con perspectiva inicial para vista de trabajo
   */
  private createCamera(): THREE.PerspectiveCamera {
    const width = Math.max(this.canvas.clientWidth, 1);
    const height = Math.max(this.canvas.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(
      75, // FOV
      width / height, // Aspect ratio
      0.1, // Near plane
      1000 // Far plane
    );

    // Posición inicial: arriba inclinada a ~45° sobre la mesa
    camera.position.set(0, 2.5, 3);
    camera.lookAt(0, 0, 0);

    return camera;
  }

  /**
   * Crear renderer con configuración optimizada
   */
  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      precision: 'highp',
      powerPreference: 'high-performance'
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limitar a 2x para performance
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    // Configurar sombras
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap; // Cambiar a PCFShadowMap (correcto)

    return renderer;
  }

  /**
   * Manejar redimensionamiento de ventana
   */
  private onWindowResize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  /**
   * Registrar callback para ser ejecutado en cada frame
   */
  public onUpdate(callback: (deltaTime: number) => void): void {
    this.updateCallbacks.push(callback);
  }

  /**
   * Loop de animación principal
   */
  private animate = (): void => {
    this.animationFrameId = requestAnimationFrame(this.animate);

    // Calcular delta time
    const now = performance.now();
    const deltaTime = this.lastTime ? (now - this.lastTime) / 1000 : 0;
    this.lastTime = now;

    // Ejecutar callbacks de actualización
    for (const callback of this.updateCallbacks) {
      callback(deltaTime);
    }

    // Renderizar escena
    this.renderer.render(this.scene, this.camera);
  };

  /**
   * Detener el loop de animación
   */
  public stop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Getters para acceso a componentes principales
   */
  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  /**
   * Obtener información de performance
   */
  public getStats(): { fps: number; frameTime: number } {
    return {
      fps: Math.round(1000 / 16.67), // Aproximado
      frameTime: 0 // Implementar con stats.js si es necesario
    };
  }
}
