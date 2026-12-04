import * as THREE from 'three';
import { batteryOhms, createBenchLayout, type BenchBoard, type BenchEquipment, type BenchItem } from './bench-layout';
import { mountBedtime } from './bedtime';
import { mountBenchWorld } from './bench-world';
import { createFaceCanvas } from './breadboard-face';
import { breadboardLayouts, type Breadboard } from './breadboard';
import { mountBreadboardPanel } from './breadboard-panel';
import { createCity } from './city';
import { createDayNight } from './day-night';
import { mountFurniture, type Furniture } from './furniture';
import { createInventoryArt } from './inventory-art';
import { itemKey, type PlaceableItem } from './inventory';
import type { LampGuideStep } from './lamp-tutorial';
import { mountInventoryMotion } from './inventory-motion';
import { mountInventoryPanel } from './inventory-panel';
import { tr } from './locale';
import { Player } from './player';
import { requestGamePointer } from './pointer-lock';
import { checkRepair, createRepairCircuit, repairDetails, repairFeedback, type RepairKind } from './repair-circuit';
import { mountRepairJobs } from './repair-jobs';
import { GhostCircuit, repairSolutions } from './ghost-circuit';
import { repairSchematic, schematicLegend } from './repair-schematic';
import { advanceSupply, defaultSupplySettings, readSupply, type SupplyReadback } from './power-supply';
import { isAppDialogOpen } from './accessibility';
import { mountAppUi } from './app-ui';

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

  // Kiroween: the city wakes at dusk and stays dark for about twenty minutes.
  const dayNight = createDayNight(scene, camera, 0.515);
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
  const bench = createBenchLayout();
  const benchWorld = mountBenchWorld(bench, furniture, shadows => {
    needsRender = true;
    if (shadows) dayNight.refreshShadows();
  });
  const benchPower = new Map<Breadboard, { power: SupplyReadback; time: number; step: number }>();

  const dialog = document.querySelector<HTMLDialogElement>('#breadboard-panel')!;
  const workbenchLayout = dialog.querySelector<HTMLElement>('#workbench-layout')!;
  // Wide screens keep the parts list docked as a fixed column, so the board never moves.
  // Narrow screens open it as a drawer over the board.
  const dockedParts = window.matchMedia('(min-width: 64rem)');
  const partsSlot = dialog.querySelector<HTMLElement>('#workbench-parts')!;
  const inventoryDialog = document.querySelector<HTMLDialogElement>('#inventory-panel')!;
  const inventoryMotion = mountInventoryMotion(inventoryDialog);
  const inventoryHome = inventoryDialog.parentElement!;
  const heldItem = document.querySelector<HTMLElement>('#held-item')!;
  const useBoard = document.querySelector<HTMLButtonElement>('#use-breadboard')!;
  const storeEquipment = document.querySelector<HTMLButtonElement>('#store-equipment')!;
  const repairPanel = dialog.querySelector<HTMLElement>('#repair-test')!;
  const repairStatus = repairPanel.querySelector<HTMLElement>('#repair-test-status')!;
  const repairTestButton = repairPanel.querySelector<HTMLButtonElement>('#repair-test-run')!;
  const repairTool = repairPanel.querySelector<HTMLButtonElement>('#repair-tool')!;
  const repairHint = repairPanel.querySelector<HTMLElement>('#repair-test-hint')!;
  const repairHintToggle = repairPanel.querySelector<HTMLButtonElement>('#repair-hint-toggle')!;
  const repairGhostToggle = repairPanel.querySelector<HTMLButtonElement>('#repair-ghost-toggle')!;
  const repairSketch = repairPanel.querySelector<HTMLElement>('#repair-sketch')!;
  const ghost = new GhostCircuit(dialog);
  // Set once the player reveals the ghost for the current repair, even if they hide it again.
  let ghostUsed = false;
  const closeBoardLabel = dialog.querySelector<HTMLElement>('#breadboard-close span')!;
  const defaultCloseLabel = closeBoardLabel.textContent;
  let repairCircuit: ({ kind: RepairKind } & Parameters<ReturnType<typeof mountBreadboardPanel>['enterRepair']>[0]) | undefined;
  let repairTestDeadline: number | undefined;
  let refreshInventory = () => {};
  let selectedItem: PlaceableItem | undefined;
  let displayedItem: PlaceableItem | BenchItem | Furniture | undefined;
  function renderHeldItem(): void {
    const item = furniture.carrying ?? benchWorld.draft ?? selectedItem;
    if (item === displayedItem) return;
    displayedItem = item;
    heldItem.hidden = !item;
    if (item) heldItem.replaceChildren(createInventoryArt(typeof item === 'string' ? { kind: item } : item, 'held'));
    else heldItem.replaceChildren();
  }
  let ui: ReturnType<typeof mountAppUi> | undefined;
  const workbench = mountBreadboardPanel(dialog, face, bench, (board, power) => {
    const entry = bench.boards.find(placed => placed.board === board);
    if (!entry) return;
    benchPower.set(board, { power, time: performance.now(), step: 1e-6 });
    benchWorld.render(entry, power);
    ui?.circuitChanged();
  }, item => {
    selectedItem = item;
    renderHeldItem();
    refreshInventory();
  }, () => {
    if (inventoryDialog.open && inventoryDialog.parentElement === workbenchLayout) inventoryMotion.finishClose();
  }, {
    onPartPlaced: () => ui?.hooks.onPartPlaced(),
    onSupplyEnabled: () => ui?.hooks.onSupplyEnabled(),
    onSaveFailed: retry => ui?.hooks.onSaveFailed(retry),
    onRecoverableError: () => ui?.hooks.onRecoverableError(),
  });
  function refreshBenchBoard(entry: BenchBoard): void {
    const source = bench.sourceFor(entry);
    const power = readSupply(entry.board, source?.settings ?? defaultSupplySettings, undefined, undefined, batteryOhms(source));
    benchPower.set(entry.board, { power, time: performance.now(), step: 1e-6 });
    benchWorld.render(entry, power);
  }

  for (const entry of bench.boards) {
    if (entry !== bench.activeBoard) refreshBenchBoard(entry);
  }

  function planPlacement(item: BenchItem, stored?: BenchEquipment): void {
    if (furniture.carrying) return;
    workbench.clearHand();
    benchWorld.select(item, stored);
    renderHeldItem();
    refreshInventory();
    inventoryMotion.finishClose();
    if (dialog.open) dialog.close();
  }

  const inventoryView = mountInventoryPanel(inventoryDialog, item => {
    const draft = benchWorld.draft;
    return draft ? !benchWorld.selectedStored && itemKey(draft) === itemKey(item) : workbench.isEquipped(item);
  }, item => {
    const docked = dialog.open && inventoryDialog.parentElement === partsSlot;
    if (!workbench.atRepair && (item.kind === 'breadboard' || item.kind === 'supply' || item.kind === 'battery')) {
      planPlacement(item);
      return;
    }
    benchWorld.cancel();
    renderHeldItem();
    workbench.equip(item);
    ui?.itemSelected();
    if (docked) workbench.focusEquipment(item);
    else inventoryMotion.close(() => workbench.focusEquipment(item));
  }, item => workbench.atRepair ? item.kind !== 'breadboard'
    : !furniture.carrying || (item.kind !== 'breadboard' && item.kind !== 'supply' && item.kind !== 'battery'), () => {
    benchWorld.cancel();
    workbench.clearHand();
    renderHeldItem();
    refreshInventory();
  }, {
    equipment: bench.stored,
    equip: entry => planPlacement(entry.item, entry),
    selected: entry => benchWorld.selectedStored === entry,
    available: () => !workbench.atRepair && !furniture.carrying,
  });
  refreshInventory = inventoryView.render;
  const playing = () => !dialog.open && !inventoryDialog.open && !isAppDialogOpen() && !bedtime.active;
  const bedtime = mountBedtime({
    camera, parent: city.group, home: city.home, dayNight,
    available: () => playing() && !furniture.carrying && !benchWorld.draft,
    setControls: enabled => player.setControlsEnabled(enabled),
    lookAt: target => player.lookAt(target),
  });
  let resumeMouseLook = false;
  const pausePlayer = () => {
    if (document.pointerLockElement === canvas) {
      resumeMouseLook = true;
      document.exitPointerLock();
    }
    player.setControlsEnabled(false);
  };
  const resumePlayer = () => {
    if (!playing()) return;
    player.setControlsEnabled(true);
    canvas.focus({ preventScroll: true });
    if (resumeMouseLook) {
      resumeMouseLook = false;
      requestGamePointer(canvas);
    }
  };
  const jobs = mountRepairJobs(city, camera, {
    obstacles: furniture.obstacles,
    available: () => playing() && !furniture.carrying && !benchWorld.draft,
    visit: (arrival, station) => player.visit(arrival.x, arrival.z, station.x, station.z),
    openRepair(kind) {
      if (dialog.open || inventoryDialog.open) return;
      pausePlayer();
      repairCircuit ??= { kind, ...createRepairCircuit(kind, breadboardLayouts['400']) };
      const details = repairDetails[kind];
      repairPanel.querySelector<HTMLElement>('#repair-test-name')!.textContent = tr(...details.name);
      repairPanel.querySelector<HTMLElement>('#repair-test-goal')!.textContent = tr(...details.goal);
      repairHint.textContent = tr(...details.hint);
      repairTool.textContent = tr(...details.tool);
      repairStatus.textContent = '';
      showRepairHelp(kind, jobs.failureCount);
      repairPanel.hidden = false;
      dialog.dataset.repair = '';
      closeBoardLabel.textContent = tr('Back to the repair', 'Volver al encargo');
      workbench.enterRepair(repairCircuit);
      dialog.showModal();
      dockParts();
      if (ghostUsed) showGhost(true);
      repairTool.focus({ preventScroll: true });
      workbench.updateBuzzerAudio();
    },
  });
  ui = mountAppUi({
    root: document.querySelector<HTMLElement>('main')!, bench, workbench: () => workbench,
    pause: pausePlayer, resume: resumePlayer, benchDialog: dialog, inventoryDialog, lampGuide,
  });

  function lampGuide(): LampGuideStep | undefined {
    const stage = jobs.porchStage;
    if (!stage) return;
    if (dialog.open) {
      if (repairCircuit?.kind !== 'lamp' || !workbench.atRepair) return;
      const { board, power } = workbench.circuit;
      const result = checkRepair('lamp', board, power);
      if (result === 'off') return 'power';
      if (result === 'pass') return 'test';
      const [, rowB, rowC] = board.layout.upperTerminals;
      const first = rowB[4], second = rowC[7];
      if (result !== 'disconnected' || [first, second].some(contact => board.partAt(contact) || board.terminalAt(contact))) return 'review';
      const start = workbench.jumperStart;
      if (start === undefined) return 'equip';
      if (start === null) return 'first';
      if (start === first) return 'second';
      if (start === second) return 'reverse';
      return 'reset';
    }
    switch (stage) {
      case 'offered': return 'accept';
      case 'route':
      case 'escort': return 'travel';
      case 'briefing': return 'follow';
      case 'device': return jobs.atServiceBench ? 'open' : 'approach';
      case 'complete': return 'complete';
    }
  }

  function showRepairHint(visible: boolean): void {
    repairHint.hidden = !visible;
    repairHintToggle.setAttribute('aria-expanded', String(visible));
  }
  repairHintToggle.addEventListener('click', () => showRepairHint(repairHint.hasAttribute('hidden')));

  // Help escalates with failed tests: the robot's hint, then a sketch of the fault, then a ghost of the fix.
  function showRepairHelp(kind: RepairKind, failures: number): void {
    showRepairHint(failures >= 1);
    const sketch = failures >= 2;
    if (sketch && repairSketch.dataset.kind !== kind) {
      repairSketch.replaceChildren(repairSchematic(kind), schematicLegend(kind));
      repairSketch.dataset.kind = kind;
    }
    repairSketch.hidden = !sketch;
    repairGhostToggle.hidden = failures < 3 && !ghostUsed;
    renderGhostToggle();
  }

  function renderGhostToggle(): void {
    repairGhostToggle.setAttribute('aria-pressed', String(ghost.active));
    repairGhostToggle.textContent = ghost.active ? tr('Hide ghost', 'Ocultar fantasma') : tr('Show ghost fix', 'Ver arreglo fantasma');
  }

  function showGhost(visible: boolean): void {
    if (!repairCircuit || !workbench.atRepair) return;
    const { kind } = repairCircuit;
    if (visible) {
      ghostUsed = true;
      if (repairSolutions[kind].field) {
        workbench.focusPowerSupply();
        dialog.querySelector<HTMLInputElement>('#supply-set-current')?.focus();
      }
      ghost.show(kind);
      repairStatus.textContent = tr(...repairSolutions[kind].steps);
    } else ghost.hide();
    renderGhostToggle();
  }
  repairGhostToggle.addEventListener('click', () => showGhost(!ghost.active));

  repairTool.addEventListener('click', () => {
    if (!repairCircuit || !workbench.atRepair) return;
    if (repairCircuit.kind === 'lamp') {
      workbench.equip({ kind: 'jumper', color: 'orange' });
    } else if (repairCircuit.kind === 'pumpkin') {
      workbench.equip({ kind: 'resistor', ohms: 330 });
    } else {
      workbench.focusPowerSupply();
      if (repairCircuit.kind === 'fan') dialog.querySelector<HTMLInputElement>('#supply-set-current')!.focus();
    }
    ghost.refresh();
  });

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
    if (kind === 'fan' && power.transientActive && (result === 'weak' || (result === 'limited' && power.current >= 300)) &&
        time < repairTestDeadline) {
      if (!repairStatus.hasAttribute('data-testing')) {
        repairStatus.dataset.testing = '';
        repairStatus.textContent = tr('Testing while the circuit settles…', 'Probando mientras se estabiliza el circuito…');
      }
      return;
    }
    stopRepairTest();
    if (result === 'pass') {
      const assisted = ghostUsed;
      ghost.hide();
      ghostUsed = false;
      repairSketch.hidden = true;
      delete repairSketch.dataset.kind;
      repairCircuit = undefined;
      workbench.playCue('ready');
      dialog.close();
      if (jobs.finish(assisted)) player.lookAt(city.home.porchLamp);
      return;
    }
    const failures = jobs.recordFailure();
    showRepairHelp(kind, failures);
    const escalation = failures === 2 ? tr(' The robot sketched the fault below.', ' El bot dibujó la falla abajo.')
      : failures === 3 ? tr(' Still stuck? The robot can show a ghost of the fix.', ' ¿Sigues atorado? El bot puede mostrarte el arreglo fantasma.')
      : failures === 1 ? tr(' The robot’s hint is open.', ' La pista del bot está abierta.') : '';
    repairStatus.textContent = tr(...repairFeedback[result]) + escalation;
  }

  repairTestButton.addEventListener('click', () => {
    if (!repairCircuit || !workbench.atRepair) return;
    const time = performance.now();
    repairTestDeadline = time + 4500;
    repairTestButton.disabled = true;
    testRepair(time);
  });
  const openBoard = (target?: BenchEquipment) => {
    if (!playing() || !bench.activeBoard || benchWorld.draft || furniture.carrying || (!target && !benchWorld.nearMat())) return;
    pausePlayer();
    workbench.showBoard(target && ('board' in target ? target : bench.boardFor(target)));
    dialog.showModal();
    dockParts();
    workbench.updateBuzzerAudio();
    if (target && !('board' in target)) workbench.focusSource(target);
  };
  useBoard.addEventListener('click', () => {
    setRay(0, 0);
    openBoard(benchWorld.aimed(ray));
  });
  function dockParts(): void {
    if (!dialog.open || !dockedParts.matches || (inventoryDialog.open && inventoryDialog.parentElement === partsSlot)) return;
    const active = document.activeElement;
    if (inventoryDialog.open) inventoryMotion.finishClose();
    partsSlot.append(inventoryDialog);
    inventoryDialog.dataset.docked = '';
    inventoryView.render();
    inventoryDialog.show();
    inventoryView.fitPage();
    // Showing the dialog moves focus into it; keep it where the workbench put it.
    if (active instanceof HTMLElement && active !== document.body) active.focus({ preventScroll: true });
  }

  function undockParts(): void {
    if (inventoryDialog.parentElement !== partsSlot) return;
    inventoryMotion.finishClose();
  }
  dockedParts.addEventListener('change', () => {
    if (dockedParts.matches) dockParts();
    else undockParts();
  });

  function focusParts(): void {
    inventoryDialog.querySelector<HTMLElement>('.inventory-item[aria-pressed="true"], .inventory-item:not(:disabled)')
      ?.focus({ preventScroll: true });
  }

  function showInventory(): void {
    if (dialog.open) {
      // A non-modal drawer over the board keeps both panels interactive without moving the board.
      workbenchLayout.append(inventoryDialog);
      inventoryDialog.show();
    } else {
      inventoryHome.append(inventoryDialog);
      inventoryDialog.showModal();
    }
    inventoryView.fitPage();
  }

  const toggleInventory = () => {
    if (inventoryDialog.open && inventoryDialog.parentElement === partsSlot) {
      focusParts();
      return;
    }
    if (dialog.open && dockedParts.matches) {
      dockParts();
      focusParts();
      return;
    }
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
  // Escape reaches the modal bench, not the drawer above its board: close the drawer first.
  dialog.addEventListener('cancel', event => {
    if (!inventoryDialog.open || inventoryDialog.parentElement !== workbenchLayout) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    inventoryMotion.close();
  }, { capture: true });

  const ray = new THREE.Raycaster(undefined, undefined, 0, 4);
  const pointer = new THREE.Vector2();
  let worldPress: { pointerId: number; x: number; y: number; target: 'aim' | 'place' | BenchEquipment } | undefined;
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      if (!playing()) pausePlayer();
    } else if (worldPress?.target === 'aim') {
      worldPress = undefined;
    }
  });

  function setRay(x: number, y: number): void {
    pointer.set(x, y);
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer, camera);
  }

  function rayAtScreen(x: number, y: number): void {
    const bounds = canvas.getBoundingClientRect();
    setRay(2 * (x - bounds.left) / bounds.width - 1, 1 - 2 * (y - bounds.top) / bounds.height);
  }

  function placeEquipment(): void {
    const entry = benchWorld.place(ray);
    if (!entry) return;
    if ('board' in entry) workbench.showBoard(entry);
    renderHeldItem();
    refreshInventory();
  }

  const tryFurniture = () => {
    if (!playing()) return false;
    setRay(0, 0);
    if (benchWorld.draft) {
      placeEquipment();
      return true;
    }
    if (!furniture.carrying && benchWorld.move(ray)) {
      renderHeldItem();
      return true;
    }
    return furniture.interact();
  };
  document.querySelector('#furniture-action')!.addEventListener('click', tryFurniture);

  function storeAimedEquipment(): boolean {
    if (!playing() || furniture.carrying || benchWorld.draft) return false;
    setRay(0, 0);
    const target = benchWorld.aimed(ray);
    if (!target) return false;
    const owner = benchWorld.store(target);
    if ('board' in target) benchPower.delete(target.board);
    workbench.equipmentStored(owner);
    if (owner && owner !== target && owner !== workbench.activeBoard) refreshBenchBoard(owner);
    inventoryView.showStored();
    return true;
  }
  storeEquipment.addEventListener('click', storeAimedEquipment);
  document.querySelector('#sleep-action')!.addEventListener('click', () => {
    setRay(0, 0);
    bedtime.use(ray);
  });

  function useAim(): void {
    if (furniture.carrying) {
      furniture.interact();
      return;
    }
    setRay(0, 0);
    if (benchWorld.draft) {
      placeEquipment();
      return;
    }
    const hardware = benchWorld.aimed(ray);
    if (hardware) openBoard(hardware);
    else if (!jobs.useAimed(ray) && !bedtime.use(ray)) furniture.interact();
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !playing() || worldPress) return;
    const { pointerId, clientX: x, clientY: y } = event;
    if (document.pointerLockElement === canvas) {
      worldPress = { pointerId, x, y, target: 'aim' };
      return;
    }
    rayAtScreen(x, y);
    const target = benchWorld.draft ? (event.pointerType !== 'mouse' && benchWorld.pointsAtMat(ray) ? 'place' : undefined)
      : benchWorld.aimed(ray);
    if (!target) return;
    canvas.setPointerCapture(pointerId);
    worldPress = { pointerId, x, y, target };
    event.stopImmediatePropagation();
  }, { capture: true });
  canvas.addEventListener('pointerup', event => {
    if (worldPress?.pointerId !== event.pointerId) return;
    const { x, y, target } = worldPress;
    worldPress = undefined;
    if (!playing()) return;
    if (target === 'aim') {
      if (document.pointerLockElement === canvas) useAim();
    } else if (Math.hypot(event.clientX - x, event.clientY - y) <= 8) {
      if (target === 'place') {
        rayAtScreen(event.clientX, event.clientY);
        placeEquipment();
      } else openBoard(target);
    }
  });
  const cancelPress = (event: PointerEvent) => {
    if (worldPress?.pointerId === event.pointerId) worldPress = undefined;
  };
  canvas.addEventListener('lostpointercapture', cancelPress);
  canvas.addEventListener('pointercancel', cancelPress);
  window.addEventListener('blur', () => {
    worldPress = undefined;
    resumeMouseLook = false;
  });
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    // Menus, help and sharing take their own keys, including text typed in their fields.
    if (isAppDialogOpen() || bedtime.active) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && inventoryDialog.open && inventoryDialog.parentElement !== partsSlot) {
      event.preventDefault();
      inventoryMotion.close();
    } else if ((key === 'escape' || key === 'q') && playing() && benchWorld.draft) {
      event.preventDefault();
      benchWorld.cancel();
      renderHeldItem();
    } else if (key === 'i') {
      event.preventDefault();
      toggleInventory();
    } else if (key === 'm' && jobs.accept()) {
      event.preventDefault();
    } else if (key === 'j' && jobs.skipTravel()) {
      event.preventDefault();
    } else if (key === 'g' && tryFurniture()) {
      event.preventDefault();
    } else if (key === 'x' && storeAimedEquipment()) {
      event.preventDefault();
    } else if (key === 'z' && (setRay(0, 0), bedtime.use(ray))) {
      event.preventDefault();
    } else if (key === 'e' && playing() && !(event.target instanceof HTMLInputElement)) {
      setRay(0, 0);
      if (benchWorld.draft) placeEquipment();
      else if (jobs.use()) event.preventDefault();
      else openBoard(benchWorld.aimed(ray));
    }
  });
  inventoryDialog.addEventListener('close', () => {
    if (inventoryDialog.open) return;
    delete inventoryDialog.dataset.docked;
    const wasDrawer = inventoryDialog.parentElement === workbenchLayout;
    if (wasDrawer || inventoryDialog.parentElement === partsSlot) inventoryHome.append(inventoryDialog);
    // Keyboard players land back on the button that opens the drawer, not on the page body.
    if (wasDrawer && dialog.open && !dialog.contains(document.activeElement)) {
      dialog.querySelector<HTMLElement>('#open-inventory')?.focus({ preventScroll: true });
    }
    resumePlayer();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const wasRepair = workbench.atRepair;
    if (wasRepair) {
      stopRepairTest();
      ghost.hide();
      renderGhostToggle();
      repairPanel.hidden = true;
      delete dialog.dataset.repair;
      closeBoardLabel.textContent = defaultCloseLabel;
      workbench.leaveRepair();
    }
    if (inventoryDialog.parentElement === workbenchLayout || inventoryDialog.parentElement === partsSlot) inventoryMotion.finishClose();
    resumePlayer();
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
  void ui.start();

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
    ui?.frame(delta);
    testRepair(time);
    ghost.refresh();
    setRay(0, 0);
    if (bedtime.update(time, ray)) needsRender = true;
    useBoard.toggleAttribute('hidden', !bench.activeBoard || !benchWorld.nearMat() || Boolean(benchWorld.draft || furniture.carrying));
    const available = playing() && !furniture.carrying;
    const hovered = available && !benchWorld.draft ? benchWorld.aimed(ray) : undefined;
    furniture.update(playing() && !benchWorld.draft && !hovered);
    benchWorld.update(ray, available, hovered);
    storeEquipment.hidden = !hovered;
    let oldest = time - 45;
    let inactive: typeof bench.boards[number] | undefined;
    for (const entry of bench.boards) {
      const state = benchPower.get(entry.board);
      if (entry === workbench.activeBoard || !state?.power.transientActive || state.time > oldest) continue;
      oldest = state.time;
      inactive = entry;
    }
    if (inactive) {
      const sample = benchPower.get(inactive.board)!;
      const source = bench.sourceFor(inactive);
      const result = advanceSupply(inactive.board, source?.settings ?? defaultSupplySettings, sample.power,
        Math.min(0.1, (time - sample.time) / 1000), sample.step, undefined, 3, undefined, batteryOhms(source));
      benchPower.set(inactive.board, { time, power: result.power, step: result.suggestedStep });
      benchWorld.render(inactive, result.power);
    }
    firstFrame ??= time;
    const worldTime = (time - firstFrame) / 1000;
    const jobsChanged = jobs.update(worldTime, delta, motion.matches);
    const skyChanged = dayNight.update(worldTime, motion.matches);
    const lampsChanged = city.updateLighting(worldTime, dayNight.lampPower, camera.position, motion.matches);
    if (dialog.open) {
      // The opaque workbench covers the city, but circuit simulation continues above.
      needsRender = true;
      return;
    }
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
