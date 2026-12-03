import * as THREE from 'three';
import { citySize, type Footprint } from './city';
import { requestGamePointer } from './pointer-lock';

export const eyeHeight = 1.6;
const radius = 0.26;
const moveKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);

export class Player {
  private keys = new Set<string>();
  private controlsEnabled = true;
  private yaw = 0;
  private pitch = 0;
  private lookPointer: number | null = null;
  private movePointer: number | null = null;
  private moveOrigin = new THREE.Vector2();
  private lookPosition = new THREE.Vector2();
  private touchMovement = new THREE.Vector2();

  constructor(private camera: THREE.PerspectiveCamera, private canvas: HTMLCanvasElement,
    private obstacles: readonly Footprint[], private spawn: THREE.Vector3,
    private floorAt: (x: number, z: number, previous: number) => number) {
    camera.rotation.order = 'YXZ';
    this.reset();
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.clearInput);
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== canvas) this.clearInput();
    });
    document.addEventListener('mousemove', event => {
      if (this.controlsEnabled && document.pointerLockElement === canvas) this.look(event.movementX, event.movementY);
    });
    canvas.addEventListener('pointerdown', this.pointerDown);
    canvas.addEventListener('pointermove', this.pointerMove);
    canvas.addEventListener('pointerup', this.pointerEnd);
    canvas.addEventListener('pointercancel', this.pointerEnd);
    canvas.addEventListener('lostpointercapture', this.pointerEnd);
  }

  private reset(): void {
    this.camera.position.copy(this.spawn).y += eyeHeight;
    this.yaw = 0;
    this.pitch = -0.245;
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.clearInput();
  }

  private clearInput = (): void => {
    this.keys.clear();
    this.touchMovement.set(0, 0);
    this.movePointer = this.lookPointer = null;
  };

  setControlsEnabled(enabled: boolean): void {
    this.controlsEnabled = enabled;
    this.clearInput();
  }

  visit(x: number, z: number, facingX: number, facingZ: number): boolean {
    const floor = this.floorAt(x, z, 0);
    if (this.obstacles.some(obstacle => floor < (obstacle.top ?? Infinity) &&
        floor + eyeHeight > (obstacle.bottom ?? -Infinity) &&
        Math.abs(x - obstacle.x) < obstacle.width / 2 + radius &&
        Math.abs(z - obstacle.z) < obstacle.depth / 2 + radius)) return false;
    this.camera.position.set(x, floor + eyeHeight, z);
    this.yaw = Math.atan2(x - facingX, z - facingZ);
    this.pitch = -0.34;
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.clearInput();
    return true;
  }

  lookAt({ x, y, z }: THREE.Vector3): void {
    const position = this.camera.position;
    const dx = position.x - x, dz = position.z - z;
    this.yaw = Math.atan2(dx, dz);
    this.pitch = THREE.MathUtils.clamp(Math.atan2(y - position.y, Math.hypot(dx, dz)), -1.48, 1.48);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private keyDown = (event: KeyboardEvent): void => {
    if (!this.controlsEnabled) return;
    const key = event.key.toLowerCase();
    if (key === 'r') this.reset();
    if (!moveKeys.has(key)) return;
    this.keys.add(key);
    event.preventDefault();
  };

  private keyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private pointerDown = (event: PointerEvent): void => {
    if (!this.controlsEnabled || event.button !== 0 || document.pointerLockElement === this.canvas) return;
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'touch' && event.clientX < this.canvas.clientWidth / 2) {
      if (this.movePointer !== null) return;
      this.movePointer = event.pointerId;
      this.moveOrigin.set(event.clientX, event.clientY);
      return;
    }

    this.lookPointer = event.pointerId;
    this.lookPosition.set(event.clientX, event.clientY);
    if (event.pointerType === 'mouse') {
      requestGamePointer(this.canvas);
    }
  };

  private pointerMove = (event: PointerEvent): void => {
    if (event.pointerId === this.movePointer) {
      this.touchMovement.set((event.clientX - this.moveOrigin.x) / 44, (this.moveOrigin.y - event.clientY) / 44);
      this.touchMovement.clampLength(0, 1);
    }
    if (event.pointerId === this.lookPointer && document.pointerLockElement !== this.canvas) {
      this.look(event.clientX - this.lookPosition.x, event.clientY - this.lookPosition.y);
      this.lookPosition.set(event.clientX, event.clientY);
    }
  };

  private pointerEnd = (event: PointerEvent): void => {
    if (event.pointerId === this.movePointer) {
      this.movePointer = null;
      this.touchMovement.set(0, 0);
    }
    if (event.pointerId === this.lookPointer) this.lookPointer = null;
  };

  private look(x: number, y: number): void {
    this.yaw -= x * 0.003;
    this.pitch = THREE.MathUtils.clamp(this.pitch - y * 0.003, -1.48, 1.48);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private moveAlong(axis: 'x' | 'z', offset: number): void {
    if (!offset) return;
    const position = this.camera.position;
    const feet = position.y - eyeHeight;
    const from = position[axis];
    const across = axis === 'x' ? position.z : position.x;
    const limit = citySize / 2 - radius;
    const direction = Math.sign(offset);
    let to = THREE.MathUtils.clamp(from + offset, -limit, limit);
    for (const obstacle of this.obstacles) {
      if (feet >= (obstacle.top ?? Infinity) - 0.015 || feet + eyeHeight <= (obstacle.bottom ?? -Infinity)) continue;
      const acrossCenter = axis === 'x' ? obstacle.z : obstacle.x;
      const acrossHalf = (axis === 'x' ? obstacle.depth : obstacle.width) / 2 + radius;
      if (Math.abs(across - acrossCenter) >= acrossHalf) continue;

      const half = (axis === 'x' ? obstacle.width : obstacle.depth) / 2 + radius;
      const face = obstacle[axis] - direction * half;
      if ((face - from) * direction >= 0 && (to - face) * direction > 0) to = face;
    }
    const floor = this.floorAt(axis === 'x' ? to : across, axis === 'z' ? to : across, feet);
    if (Math.abs(floor - feet) > 0.31) return;
    position[axis] = to;
    position.y = floor + eyeHeight;
  }

  update(delta: number): void {
    const pressed = (first: string, second: string) => Number(this.keys.has(first) || this.keys.has(second));
    const forward = pressed('w', 'arrowup') - pressed('s', 'arrowdown') + this.touchMovement.y;
    const strafe = pressed('d', 'arrowright') - pressed('a', 'arrowleft') + this.touchMovement.x;
    if (!forward && !strafe) return;

    const speed = this.keys.has('shift') ? 10.5 : 4.6;
    const distance = speed * delta / Math.max(1, Math.hypot(forward, strafe));
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const dx = (strafe * cos - forward * sin) * distance;
    const dz = (-strafe * sin - forward * cos) * distance;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.24));
    for (let step = 0; step < steps; step++) {
      this.moveAlong('x', dx / steps);
      this.moveAlong('z', dz / steps);
    }
  }
}
