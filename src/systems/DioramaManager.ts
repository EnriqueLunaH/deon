import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCoast, regionSize } from '../diorama/coast';
import { createNeighborhood, streetSize } from '../diorama/neighborhood';

export type AtlasView = 'district' | 'region';

const cameras = {
  district: {
    position: new THREE.Vector3(22, 21, 29),
    target: new THREE.Vector3(0, 2.35, 0),
    height: 22,
    minZoom: 0.72,
    maxZoom: 4.6,
    panRadius: 12,
    metersPerUnit: streetSize.metersPerUnit,
  },
  region: {
    position: new THREE.Vector3(58, 94, 104),
    target: new THREE.Vector3(0, 2.5, 0),
    height: 103,
    minZoom: 0.78,
    maxZoom: 4,
    panRadius: 43,
    metersPerUnit: regionSize.metersPerUnit,
  },
};

export class DioramaManager {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 600);
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private district = createNeighborhood();
  private region = createCoast();
  private sun: THREE.DirectionalLight;
  private view: AtlasView = 'district';
  private resizeObserver: ResizeObserver;
  private animateTram = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private tramTime = 1.8;
  private lastFrame = 0;

  constructor(private canvas: HTMLCanvasElement, private onCameraChange: (metersPerPixel: number) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.92;

    this.sun = new THREE.DirectionalLight(0xffe8c9, 2.12);
    this.sun.position.set(-8, 29, 19);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const shadowCamera = this.sun.shadow.camera;
    shadowCamera.left = shadowCamera.bottom = -23;
    shadowCamera.right = shadowCamera.top = 23;
    shadowCamera.far = 90;
    shadowCamera.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.028;
    const fill = new THREE.DirectionalLight(0xe3f4fc, 0.54);
    fill.position.set(19, 11, -6);
    this.scene.add(this.sun, fill, new THREE.HemisphereLight(0xe6f4ff, 0xa18f7b, 1.82));
    this.scene.add(this.district.group, this.region);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.listenToKeyEvents(canvas);
    this.controls.minPolarAngle = 0.42;
    this.controls.maxPolarAngle = 1.37;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.15;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('change', () => this.reportScale());
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.setView('district');
    this.district.update(this.tramTime);
    this.renderer.setAnimationLoop(this.render);
  }

  setView(view: AtlasView): void {
    this.view = view;
    this.district.group.visible = view === 'district';
    this.region.visible = view === 'region';
    this.sun.castShadow = view === 'district';
    this.resetCamera();
  }

  resetCamera(): void {
    const { position, target, minZoom, maxZoom, panRadius } = cameras[this.view];
    this.controls.target.copy(target);
    this.controls.cursor.copy(target);
    this.controls.maxTargetRadius = panRadius;
    this.controls.minZoom = minZoom;
    this.controls.maxZoom = maxZoom;
    this.camera.position.copy(position);
    this.camera.zoom = 1;
    this.controls.saveState();
    this.controls.reset();
    this.resize();
  }

  zoom(factor: number): void {
    const { minZoom, maxZoom } = cameras[this.view];
    this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom * factor, minZoom, maxZoom);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.reportScale();
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = cameras[this.view].height * Math.max(1, 1.44 / aspect) / 2;
    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.reportScale();
  }

  private reportScale(): void {
    if (!this.canvas.clientHeight) return;
    this.onCameraChange((this.camera.top - this.camera.bottom) * cameras[this.view].metersPerUnit
      / (this.camera.zoom * this.canvas.clientHeight));
  }

  private render = (time: number): void => {
    const delta = this.lastFrame ? Math.min((time - this.lastFrame) / 1000, 0.1) : 0;
    this.lastFrame = time;
    if (this.view === 'district' && this.animateTram) {
      this.tramTime += delta;
      this.district.update(this.tramTime);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };
}
