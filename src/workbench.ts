import { CameraController, LightingSystem, MeshFactory, SceneManager } from './systems';

export function startWorkbench(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#workbench-canvas')!;
  const display = document.querySelector<HTMLElement>('#workbench-fps')!;
  let sceneManager: SceneManager;

  try {
    sceneManager = new SceneManager(canvas);
  } catch (error) {
    document.querySelector<HTMLElement>('#workbench-error')!.hidden = false;
    console.error('Unable to initialize the workbench renderer.', error);
    return;
  }

  const scene = sceneManager.getScene();
  const meshes = new MeshFactory();
  new LightingSystem(scene);
  const camera = new CameraController(sceneManager.getCamera());

  scene.add(meshes.createTable({
    width: 3,
    depth: 2,
    height: 0.08,
    position: { x: 0, y: -0.5, z: 0 },
  }));
  scene.add(meshes.createProtobread({
    rows: 10,
    columns: 17,
    position: { x: 0, y: -0.35, z: 0 },
  }));

  let frames = 0;
  let seconds = 0;
  sceneManager.onUpdate(delta => {
    frames++;
    seconds += delta;
    if (seconds < 0.5) return;
    display.textContent = `${Math.round(frames / seconds)} FPS`;
    frames = seconds = 0;
  });
  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'r') camera.reset();
  });
  (window as Window & { app?: { destroy(): void } }).app = {
    destroy: () => sceneManager.stop(),
  };
}
