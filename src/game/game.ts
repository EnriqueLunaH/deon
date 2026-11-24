import * as THREE from 'three';
import { canvasTexture } from '../diorama/model';
import { createFaceCanvas, drawBreadboardFace, drawBreadboardParts } from './breadboard-face';
import { mountBreadboardPanel } from './breadboard-panel';
import { createCity, parkTablePosition } from './city';
import { bindHotbarWheel, mountHotbar } from './hotbar';
import { PartInventory, colorSlots } from './inventory';
import { Player } from './player';
import { addBreadboardToWorktable, addPowerSupplyToWorktable } from './worktable';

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
  const face = createFaceCanvas();
  drawBreadboardFace(face.getContext('2d')!);
  const worldFace = createFaceCanvas();
  const worldContext = worldFace.getContext('2d')!;
  worldContext.drawImage(face, 0, 0);
  const boardTexture = canvasTexture(worldFace);
  addBreadboardToWorktable(city.worktable, boardTexture);
  const powerSupply = addPowerSupplyToWorktable(city.worktable);

  const dialog = document.querySelector<HTMLDialogElement>('#breadboard-panel')!;
  const useBoard = document.querySelector<HTMLButtonElement>('#use-breadboard')!;
  const inventory = new PartInventory();
  for (const bar of document.querySelectorAll<HTMLElement>('.hotbar')) {
    mountHotbar(bar, inventory);
    bindHotbarWheel(bar, inventory);
  }
  bindHotbarWheel(canvas, inventory);
  document.querySelector<HTMLElement>('#game-hud')!.hidden = false;
  const workbench = mountBreadboardPanel(dialog, face, inventory, (board, power, setVoltage) => {
    worldContext.drawImage(face, 0, 0);
    drawBreadboardParts(worldContext, board, power);
    powerSupply.update(power, board.leads, setVoltage);
    boardTexture.needsUpdate = true;
    needsRender = true;
  });
  const nearTable = () => Math.hypot(camera.position.x - parkTablePosition.x,
    camera.position.z - parkTablePosition.z) <= 3.5;
  const openBoard = (fromSupply = false) => {
    if (!nearTable() || dialog.open) return;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    player.setControlsEnabled(false);
    dialog.showModal();
    if (fromSupply) workbench.focusPowerSupply();
  };
  useBoard.addEventListener('click', () => openBoard());

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let supplyPress: { pointerId: number; x: number; y: number } | undefined;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !nearTable() || dialog.open || supplyPress) return;
    if (document.pointerLockElement === canvas) {
      pointer.set(0, 0);
    } else {
      const bounds = canvas.getBoundingClientRect();
      pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
        1 - 2 * (event.clientY - bounds.top) / bounds.height);
    }
    ray.setFromCamera(pointer, camera);
    if (!ray.intersectObject(powerSupply.target).length) return;
    canvas.setPointerCapture(event.pointerId);
    supplyPress = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.stopImmediatePropagation();
  }, { capture: true });
  canvas.addEventListener('pointerup', event => {
    if (supplyPress?.pointerId !== event.pointerId) return;
    const { x, y } = supplyPress;
    supplyPress = undefined;
    if (Math.hypot(event.clientX - x, event.clientY - y) <= 8) openBoard(true);
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (supplyPress?.pointerId === event.pointerId) supplyPress = undefined;
  });
  window.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.target instanceof HTMLInputElement) return;
    const slot = Number(event.key) - 1;
    if (colorSlots[slot] !== undefined) {
      event.preventDefault();
      inventory.select(slot);
    } else if (event.key.toLowerCase() === 'e') {
      openBoard();
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    player.setControlsEnabled(true);
    useBoard.focus({ preventScroll: true });
  });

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
    useBoard.toggleAttribute('hidden', !nearTable());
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
