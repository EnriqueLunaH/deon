import * as THREE from 'three';
import { canvasTexture } from '../diorama/model';
import { createFaceCanvas, drawBreadboardParts } from './breadboard-face';
import { mountBreadboardPanel } from './breadboard-panel';
import { createCity } from './city';
import { createDayNight } from './day-night';
import { mountFurniture, type Furniture } from './furniture';
import { createInventoryArt } from './inventory-art';
import type { PlaceableItem } from './inventory';
import { mountInventoryMotion } from './inventory-motion';
import { mountInventoryPanel } from './inventory-panel';
import { tr } from './locale';
import { Player } from './player';
import { checkRepair, createRepairCircuit, repairDetails, type RepairKind } from './repair-circuit';
import { mountRepairJobs } from './repair-jobs';
import { addBreadboardToWorktable, addPowerSupplyToWorktable } from './worktable';

export function startGame(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): void {
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.055, 245);
  const city = createCity();
  scene.add(city.group);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const dayNight = createDayNight(scene, camera);
  let needsRender = true;
  const furniture = mountFurniture(city, camera, shadows => {
    needsRender = true;
    if (shadows) {
      dayNight.refreshShadows();
      renderHeldItem();
    }
  });
  const player = new Player(camera, canvas, furniture.obstacles, city.home.spawn, city.home.floorAt);
  const face = createFaceCanvas();
  const worldFace = createFaceCanvas();
  const worldContext = worldFace.getContext('2d')!;
  const boardTexture = canvasTexture(worldFace);
  const updateBoardLayout = addBreadboardToWorktable(furniture.table, boardTexture);
  const powerSupply = addPowerSupplyToWorktable(furniture.table);

  const dialog = document.querySelector<HTMLDialogElement>('#breadboard-panel')!;
  const workbenchLayout = dialog.querySelector<HTMLElement>('#workbench-layout')!;
  const wideWorkbench = window.matchMedia('(min-width: 70rem)');
  const inventoryDialog = document.querySelector<HTMLDialogElement>('#inventory-panel')!;
  const inventoryMotion = mountInventoryMotion(inventoryDialog);
  const inventoryHome = inventoryDialog.parentElement!;
  const heldItem = document.querySelector<HTMLElement>('#held-item')!;
  const useBoard = document.querySelector<HTMLButtonElement>('#use-breadboard')!;
  const repairPanel = dialog.querySelector<HTMLElement>('#repair-test')!;
  const repairStatus = repairPanel.querySelector<HTMLElement>('#repair-test-status')!;
  const repairTestButton = repairPanel.querySelector<HTMLButtonElement>('#repair-test-run')!;
  const repairHint = repairPanel.querySelector<HTMLElement>('#repair-test-hint')!;
  const repairHintToggle = repairPanel.querySelector<HTMLButtonElement>('#repair-hint-toggle')!;
  const closeBoardLabel = dialog.querySelector<HTMLElement>('#breadboard-close span')!;
  const defaultCloseLabel = closeBoardLabel.textContent;
  let repairCircuit: ({ kind: RepairKind } & Parameters<ReturnType<typeof mountBreadboardPanel>['enterRepair']>[0]) | undefined;
  let repairTestDeadline: number | undefined;
  let refreshInventory = () => {};
  let selectedItem: PlaceableItem | undefined;
  let displayedItem: PlaceableItem | Furniture | undefined;
  function renderHeldItem(): void {
    const item = furniture.carrying ?? selectedItem;
    if (item === displayedItem) return;
    displayedItem = item;
    heldItem.hidden = !item;
    if (item) heldItem.replaceChildren(createInventoryArt(typeof item === 'string' ? { kind: item } : item));
    else heldItem.replaceChildren();
  }
  const workbench = mountBreadboardPanel(dialog, face, (board, power, setVoltage) => {
    if (dialog.hasAttribute('data-repair')) return;
    if (updateBoardLayout(board.layout)) {
      boardTexture.dispose();
      worldFace.width = face.width;
      worldFace.height = face.height;
      dayNight.refreshShadows();
    }
    worldContext.drawImage(face, 0, 0);
    drawBreadboardParts(worldContext, board, power);
    powerSupply.update(power, board.leads, setVoltage, board.layout);
    boardTexture.needsUpdate = true;
    needsRender = true;
  }, item => {
    selectedItem = item;
    renderHeldItem();
    refreshInventory();
  }, () => {
    if (!wideWorkbench.matches && inventoryDialog.open && inventoryDialog.parentElement === workbenchLayout) {
      inventoryMotion.finishClose();
    }
  });
  const inventoryView = mountInventoryPanel(inventoryDialog, workbench.isEquipped, item => {
    const docked = dialog.open && inventoryDialog.parentElement === workbenchLayout;
    workbench.equip(item);
    if (!docked) inventoryMotion.close(() => workbench.focusEquipment(item));
  }, item => !workbench.atRepair || item.kind !== 'breadboard' || workbench.layout.id === item.model, workbench.clearHand);
  refreshInventory = inventoryView.render;
  const nearTable = furniture.nearTable;
  const tryFurniture = () => !dialog.open && !inventoryDialog.open && furniture.interact();
  document.querySelector('#furniture-action')!.addEventListener('click', tryFurniture);
  const pausePlayer = () => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    player.setControlsEnabled(false);
  };
  const jobs = mountRepairJobs(city, camera, {
    available: () => !dialog.open && !inventoryDialog.open,
    releasePointer: () => { if (document.pointerLockElement === canvas) document.exitPointerLock(); },
    openRepair(kind) {
      if (dialog.open || inventoryDialog.open) return;
      pausePlayer();
      repairCircuit ??= { kind, ...createRepairCircuit(kind, workbench.layout), history: [] };
      const details = repairDetails[kind];
      repairPanel.querySelector<HTMLElement>('#repair-test-name')!.textContent = tr(...details.name);
      repairPanel.querySelector<HTMLElement>('#repair-test-goal')!.textContent = tr(...details.goal);
      repairHint.textContent = tr(...details.hint);
      showRepairHint(false);
      repairStatus.textContent = '';
      dialog.dataset.repair = '';
      closeBoardLabel.textContent = tr('Back to the repair', 'Volver al encargo');
      workbench.enterRepair(repairCircuit);
      dialog.showModal();
      if (kind !== 'lamp') workbench.focusPowerSupply();
      workbench.updateBuzzerAudio();
    },
  });

  function showRepairHint(visible: boolean): void {
    repairHint.hidden = !visible;
    repairHintToggle.setAttribute('aria-expanded', String(visible));
    repairStatus.hidden = visible;
  }
  repairHintToggle.addEventListener('click', () => showRepairHint(repairHint.hasAttribute('hidden')));

  function stopRepairTest(): void {
    repairTestDeadline = undefined;
    repairTestButton.disabled = false;
    delete repairStatus.dataset.testing;
  }

  function testRepair(time: number): void {
    if (repairTestDeadline === undefined || !dialog.open || !repairCircuit || !workbench.atRepair) return;
    const { kind } = repairCircuit;
    const { board, power } = workbench.circuit;
    const result = checkRepair(kind, board, power);
    if (result === 'fault' && power.transientActive && time < repairTestDeadline) {
      if (!repairStatus.hasAttribute('data-testing')) {
        repairStatus.dataset.testing = '';
        repairStatus.textContent = tr('Testing while the circuit settles…', 'Probando mientras se estabiliza el circuito…');
      }
      return;
    }
    stopRepairTest();
    if (result === 'pass') {
      repairCircuit = undefined;
      dialog.close();
      jobs.finish();
      return;
    }
    repairStatus.textContent = result === 'off' ? tr('Turn on the power supply and try again.', 'Enciende la fuente y vuelve a probar.')
      : result === 'short' ? tr('Fix the short circuit before testing again.', 'Corrige el cortocircuito antes de volver a probar.')
      : !power.converged ? tr('No stable reading. Check the wiring and try again.', 'Sin lectura estable. Revisa el cableado y vuelve a probar.')
      : power.mode === 'EXT' ? tr('External voltage detected. Check the sources before testing again.', 'Hay voltaje externo. Revisa las fuentes antes de volver a probar.')
      : tr('The appliance still fails the test. Check the readings or open the hint.', 'El objeto aún falla la prueba. Revisa las mediciones o abre la pista.');
  }

  repairTestButton.addEventListener('click', () => {
    if (!repairCircuit || !workbench.atRepair) return;
    showRepairHint(false);
    const time = performance.now();
    repairTestDeadline = time + 2400;
    repairTestButton.disabled = true;
    testRepair(time);
  });
  const openBoard = (fromSupply = false) => {
    if (!nearTable() || dialog.open || inventoryDialog.open) return;
    pausePlayer();
    dialog.showModal();
    workbench.updateBuzzerAudio();
    if (fromSupply) workbench.focusPowerSupply();
  };
  useBoard.addEventListener('click', () => openBoard());
  function showInventory(): void {
    if (dialog.open) {
      // A non-modal drawer inside the workbench keeps both panels interactive.
      workbenchLayout.append(inventoryDialog);
      inventoryDialog.show();
    } else {
      inventoryHome.append(inventoryDialog);
      inventoryDialog.showModal();
    }
    inventoryView.fitPage();
  }

  const toggleInventory = () => {
    if (inventoryDialog.open) {
      if (inventoryMotion.closing) inventoryMotion.appear();
      else inventoryMotion.close();
      return;
    }
    pausePlayer();
    workbench.dismissContactTooltip();
    workbench.releasePushbuttons();
    inventoryView.render();
    showInventory();
    inventoryMotion.appear();
  };
  dialog.querySelector('#open-inventory')!.addEventListener('click', toggleInventory);
  inventoryDialog.querySelector('#close-inventory')!.addEventListener('click', () => inventoryMotion.close());
  inventoryDialog.addEventListener('cancel', event => {
    event.preventDefault();
    inventoryMotion.close();
  });

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let supplyPress: { pointerId: number; x: number; y: number } | undefined;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !nearTable() || dialog.open || inventoryDialog.open || supplyPress) return;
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
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && inventoryDialog.open) {
      event.preventDefault();
      inventoryMotion.close();
    } else if (key === 'i') {
      event.preventDefault();
      toggleInventory();
    } else if (key === 'm' && jobs.accept()) {
      event.preventDefault();
    } else if (key === 'g' && tryFurniture()) {
      event.preventDefault();
    } else if (key === 'e' && !(event.target instanceof HTMLInputElement)) {
      if (jobs.use()) event.preventDefault();
      else openBoard();
    }
  });
  inventoryDialog.addEventListener('close', () => {
    if (inventoryDialog.open) return;
    if (inventoryDialog.parentElement === workbenchLayout) inventoryHome.append(inventoryDialog);
    if (!dialog.open) player.setControlsEnabled(true);
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const wasRepair = workbench.atRepair;
    if (wasRepair) {
      stopRepairTest();
      delete dialog.dataset.repair;
      closeBoardLabel.textContent = defaultCloseLabel;
      workbench.leaveRepair();
    }
    if (inventoryDialog.parentElement === workbenchLayout) inventoryMotion.finishClose();
    if (inventoryDialog.open) return;
    player.setControlsEnabled(true);
    (wasRepair ? canvas : useBoard).focus({ preventScroll: true });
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
  let firstFrame: number | undefined;
  let elapsed = 0;
  const lastPosition = new THREE.Vector3();
  const lastRotation = new THREE.Quaternion();
  renderer.setAnimationLoop(time => {
    const delta = lastFrame === undefined ? 0 : Math.min((time - lastFrame) / 1000, 0.1);
    lastFrame = time;
    player.update(delta);
    workbench.advanceCircuit(time);
    testRepair(time);
    useBoard.toggleAttribute('hidden', !nearTable());
    furniture.update(!dialog.open && !inventoryDialog.open);
    firstFrame ??= time;
    const worldTime = (time - firstFrame) / 1000;
    const jobsChanged = jobs.update(worldTime, delta, motion.matches);
    const skyChanged = dayNight.update(worldTime, motion.matches);
    const lampsChanged = city.updateLighting(worldTime, dayNight.lampPower, camera.position, motion.matches);
    if (motion.matches && !needsRender && !skyChanged && !lampsChanged && !jobsChanged &&
      lastPosition.equals(camera.position) && lastRotation.equals(camera.quaternion)) return;

    if (!motion.matches) elapsed += delta;
    city.update(elapsed, camera.position);
    renderer.render(scene, camera);
    lastPosition.copy(camera.position);
    lastRotation.copy(camera.quaternion);
    needsRender = false;
  });
}
