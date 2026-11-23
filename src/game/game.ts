import * as THREE from 'three';
import { createCity } from './city';
import { Player } from './player';

export function startGame(canvas: HTMLCanvasElement): void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.055, 245);
  const city = createCity();
  const player = new Player(camera, canvas, city.obstacles);
  scene.add(city.group);
  scene.fog = new THREE.Fog(0xbfded1, 36, 225);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const sun = new THREE.DirectionalLight(0xffe8bb, 2.06);
  const sunlight = new THREE.Vector3(-21, 35, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.026;
  const shadow = sun.shadow.camera;
  shadow.left = shadow.bottom = -34;
  shadow.right = shadow.top = 34;
  shadow.far = 110;
  shadow.updateProjectionMatrix();
  sun.shadow.autoUpdate = false;
  const fill = new THREE.HemisphereLight(0xe5f5ff, 0xaaa184, 2.09);
  scene.add(sun, sun.target, fill);

  let needsRender = true;
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.lerp(71, 62, THREE.MathUtils.clamp((camera.aspect - 0.45) / 0.66, 0, 1));
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    needsRender = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastFrame: number | undefined;
  let elapsed = 0;
  let shadowX = Infinity;
  let shadowZ = Infinity;
  const lastPosition = new THREE.Vector3();
  const lastRotation = new THREE.Quaternion();
  renderer.setAnimationLoop(time => {
    const delta = lastFrame === undefined ? 0 : Math.min((time - lastFrame) / 1000, 0.1);
    lastFrame = time;
    player.update(delta);
    if (motion.matches && !needsRender && lastPosition.equals(camera.position) && lastRotation.equals(camera.quaternion)) return;

    const x = Math.round(camera.position.x / 8) * 8;
    const z = Math.round(camera.position.z / 8) * 8;
    if (x !== shadowX || z !== shadowZ) {
      shadowX = x;
      shadowZ = z;
      sun.target.position.set(x, 0, z);
      sun.position.copy(sun.target.position).add(sunlight);
      sun.shadow.needsUpdate = true;
    }

    if (!motion.matches) {
      elapsed += delta;
      city.update(elapsed);
    }
    renderer.render(scene, camera);
    lastPosition.copy(camera.position);
    lastRotation.copy(camera.quaternion);
    needsRender = false;
  });
}
