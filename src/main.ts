/**
 * Simulador de Circuitos 3D - Punto de entrada principal
 * Stack: Vite + Three.js + TypeScript
 *
 * Integra todos los sistemas:
 * - SceneManager: Gestiona la escena y renderizado
 * - MeshFactory: Crea geometrías (mesa, protoboard)
 * - LightingSystem: Iluminación y sombras
 * - CameraController: Interacción de cámara
 */

import { SceneManager, MeshFactory, LightingSystem, CameraController } from './systems';

/**
 * Aplicación principal
 */
class CircuitSimulator {
  private sceneManager: SceneManager;
  private meshFactory: MeshFactory;
  private cameraController: CameraController;
  private frameCount: number = 0;

  constructor() {
    // Obtener canvas
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    if (!canvas) {
      throw new Error('Canvas element not found');
    }

    // Inicializar sistemas
    this.sceneManager = new SceneManager(canvas);
    this.meshFactory = new MeshFactory();
    new LightingSystem(this.sceneManager.getScene());
    this.cameraController = new CameraController(this.sceneManager.getCamera());

    // Crear escena
    this.setupScene();

    // Registrar callback de update
    this.sceneManager.onUpdate(() => this.update());

    // Setup keyboard reset
    document.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'r') {
        this.cameraController.reset();
      }
    });

    // Setup performance monitoring
    this.setupPerformanceMonitoring();
  }

  /**
   * Configurar la escena inicial
   */
  private setupScene(): void {
    const scene = this.sceneManager.getScene();

    // Crear mesa
    console.log('Creando mesa...');
    const table = this.meshFactory.createTable({
      width: 3,
      depth: 2,
      height: 0.08,
      position: { x: 0, y: -0.5, z: 0 }
    });
    scene.add(table);

    // Crear protoboard sobre la mesa
    console.log('Creando protoboard...');
    const protoboard = this.meshFactory.createProtobread({
      rows: 10,
      columns: 17,
      position: { x: 0, y: -0.35, z: 0 }
    });
    scene.add(protoboard);

    console.log('✅ Escena configurada correctamente');
  }

  /**
   * Función de actualización en cada frame
   */
  private update(): void {
    // Aquí se pueden agregar animaciones o lógica de actualización
    // Por ahora solo monitoreamos performance
    this.frameCount++;
  }

  /**
   * Configurar monitoreo de performance
   */
  private setupPerformanceMonitoring(): void {
    const fpsElement = document.getElementById('fps');
    const frameTimeElement = document.getElementById('frameTime');

    if (!fpsElement || !frameTimeElement) return;

    // Actualizar cada 500ms
    setInterval(() => {
      const fps = Math.round((this.frameCount * 1000) / 500);
      fpsElement.textContent = fps.toString();
      this.frameCount = 0;
    }, 500);
  }

  /**
   * Destruir la aplicación
   */
  public destroy(): void {
    this.sceneManager.stop();
  }
}

/**
 * Iniciar aplicación cuando el DOM esté listo
 */
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 Iniciando Circuit Simulator...');

  try {
    const app = new CircuitSimulator();
    console.log('✅ Circuit Simulator iniciado exitosamente');

    // Permitir acceso global para debugging
    (window as any).app = app;
  } catch (error) {
    console.error('❌ Error al iniciar Circuit Simulator:', error);
  }
});

// Limpiar al descargar la página
window.addEventListener('beforeunload', () => {
  const app = (window as any).app;
  if (app) {
    app.destroy();
  }
});
