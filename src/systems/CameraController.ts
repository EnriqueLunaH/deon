/**
 * CameraController - Gestiona la interacción y el movimiento de cámara
 * Responsabilidades:
 * - Órbita alrededor del centro con mouse drag
 * - Zoom con scroll del mouse
 * - Pan suave con teclas WASD
 * - Mantener perspectiva de trabajo intuitiva
 */

import * as THREE from 'three';

interface CameraState {
  radius: number; // Distancia desde el centro
  phi: number; // Ángulo vertical (arriba-abajo)
  theta: number; // Ángulo horizontal (izquierda-derecha)
  target: THREE.Vector3; // Punto de interés
  panX: number;
  panZ: number;
}

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private state: CameraState;
  private isDragging: boolean = false;
  private previousMousePosition: { x: number; y: number } = { x: 0, y: 0 };

  // Configuración de sensibilidad
  private readonly MOUSE_SENSITIVITY = 0.005;
  private readonly ZOOM_SENSITIVITY = 0.1;
  private readonly PAN_SPEED = 0.05;
  private readonly RADIUS_MIN = 2;
  private readonly RADIUS_MAX = 10;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;

    // Estado inicial de cámara
    this.state = {
      radius: 5,
      phi: Math.PI / 2.5, // ~72° desde arriba (perspectiva de trabajo)
      theta: Math.PI / 4, // ~45° alrededor
      target: new THREE.Vector3(0, 0, 0),
      panX: 0,
      panZ: 0
    };

    this.setupEventListeners();
    this.updateCameraPosition();
  }

  /**
   * Configurar event listeners para interacción
   */
  private setupEventListeners(): void {
    // Mouse events
    document.addEventListener('mousedown', (e) => this.onMouseDown(e));
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('mouseup', () => this.onMouseUp());

    // Scroll para zoom
    document.addEventListener('wheel', (e) => this.onMouseWheel(e), { passive: false });

    // Teclado para pan
    document.addEventListener('keydown', (e) => this.onKeyDown(e));
  }

  /**
   * Manejar inicio de drag del mouse
   */
  private onMouseDown(event: MouseEvent): void {
    this.isDragging = true;
    this.previousMousePosition = { x: event.clientX, y: event.clientY };
  }

  /**
   * Manejar movimiento del mouse (órbita)
   */
  private onMouseMove(event: MouseEvent): void {
    if (!this.isDragging) return;

    const deltaX = event.clientX - this.previousMousePosition.x;
    const deltaY = event.clientY - this.previousMousePosition.y;

    // Actualizar ángulos
    this.state.theta -= deltaX * this.MOUSE_SENSITIVITY;
    this.state.phi -= deltaY * this.MOUSE_SENSITIVITY;

    // Limitar phi para evitar gimbal lock
    this.state.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.state.phi));

    this.previousMousePosition = { x: event.clientX, y: event.clientY };
    this.updateCameraPosition();
  }

  /**
   * Manejar fin de drag del mouse
   */
  private onMouseUp(): void {
    this.isDragging = false;
  }

  /**
   * Manejar scroll para zoom
   */
  private onMouseWheel(event: WheelEvent): void {
    event.preventDefault();

    const direction = event.deltaY > 0 ? 1 : -1;
    this.state.radius += direction * this.ZOOM_SENSITIVITY;

    // Limitar radio
    this.state.radius = Math.max(
      this.RADIUS_MIN,
      Math.min(this.RADIUS_MAX, this.state.radius)
    );

    this.updateCameraPosition();
  }

  /**
   * Manejar entrada de teclado (WASD para pan)
   */
  private onKeyDown(event: KeyboardEvent): void {
    switch (event.key.toLowerCase()) {
      case 'w':
        this.state.panZ -= this.PAN_SPEED;
        break;
      case 's':
        this.state.panZ += this.PAN_SPEED;
        break;
      case 'a':
        this.state.panX -= this.PAN_SPEED;
        break;
      case 'd':
        this.state.panX += this.PAN_SPEED;
        break;
      default:
        return;
    }

    this.updateCameraPosition();
  }

  /**
   * Actualizar posición de cámara basada en estado
   */
  private updateCameraPosition(): void {
    // Calcular posición en coordenadas esféricas
    const x = this.state.radius * Math.sin(this.state.phi) * Math.cos(this.state.theta);
    const y = this.state.radius * Math.cos(this.state.phi);
    const z = this.state.radius * Math.sin(this.state.phi) * Math.sin(this.state.theta);

    // Aplicar pan
    const target = new THREE.Vector3(
      this.state.target.x + this.state.panX,
      this.state.target.y,
      this.state.target.z + this.state.panZ
    );

    this.camera.position.set(x + target.x, y + target.y, z + target.z);
    this.camera.lookAt(target);
  }

  /**
   * Resetear cámara a posición inicial
   */
  public reset(): void {
    this.state = {
      radius: 5,
      phi: Math.PI / 2.5,
      theta: Math.PI / 4,
      target: new THREE.Vector3(0, 0, 0),
      panX: 0,
      panZ: 0
    };
    this.updateCameraPosition();
  }

  /**
   * Establecer punto de interés (target)
   */
  public setTarget(target: THREE.Vector3): void {
    this.state.target = target.clone();
    this.updateCameraPosition();
  }

  /**
   * Obtener estado actual
   */
  public getState(): Readonly<CameraState> {
    return { ...this.state };
  }
}
