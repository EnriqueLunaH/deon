import { drawRegionMap } from './diorama/coast';
import { DioramaManager, type AtlasView } from './systems/DioramaManager';

const viewLabels = {
  district: {
    title: 'Lantern Quarter',
    breadcrumb: 'Street level',
    description: 'Follow the tram past the shops and rooftops of a miniature coastal neighborhood.',
  },
  region: {
    title: 'Aonami Coast',
    breadcrumb: 'Regional map',
    description: 'Explore 800 km of coastal mountains and islands. Select the map pin to return to Lantern Quarter.',
  },
};

export function startAtlas(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#atlas-canvas')!;
  const cameraTools = document.querySelector<HTMLElement>('.scene-tools')!;
  const scale = document.querySelector<HTMLElement>('.scene-scale')!;
  const scaleText = document.querySelector<HTMLElement>('#scale-value')!;
  const scaleBar = document.querySelector<HTMLElement>('#scale-bar')!;
  const heading = document.querySelector<HTMLElement>('#atlas-title')!;
  const description = document.querySelector<HTMLElement>('#atlas-description')!;
  const breadcrumb = document.querySelector<HTMLElement>('#view-breadcrumb')!;
  const district = document.querySelector<HTMLButtonElement>('#district-view')!;
  const region = document.querySelector<HTMLButtonElement>('#region-view')!;
  const pin = document.querySelector<HTMLButtonElement>('#map-pin')!;
  drawRegionMap(document.querySelector<HTMLCanvasElement>('#region-map')!, pin);

  let diorama: DioramaManager;
  try {
    diorama = new DioramaManager(canvas, (metersPerPixel) => {
      const target = metersPerPixel * 104;
      const magnitude = 10 ** Math.floor(Math.log10(target));
      const step = [5, 2, 1].find(value => value * magnitude <= target) ?? 1;
      const distance = step * magnitude;
      scaleText.textContent = distance >= 1000 ? `${distance / 1000} km` : `${distance} m`;
      scaleBar.style.width = `${distance / metersPerPixel}px`;
    });
  } catch (error) {
    document.querySelector<HTMLElement>('#atlas-error')!.hidden = false;
    cameraTools.hidden = scale.hidden = true;
    district.disabled = region.disabled = pin.disabled = true;
    console.error('Unable to initialize the atlas renderer.', error);
    return;
  }

  const selectView = (view: AtlasView) => {
    const labels = viewLabels[view];
    heading.textContent = labels.title;
    description.textContent = labels.description;
    breadcrumb.textContent = labels.breadcrumb;
    document.title = `Deon · ${labels.title}`;
    district.setAttribute('aria-pressed', String(view === 'district'));
    region.setAttribute('aria-pressed', String(view === 'region'));
    diorama.setView(view);
  };

  district.addEventListener('click', () => selectView('district'));
  region.addEventListener('click', () => selectView('region'));
  pin.addEventListener('click', () => selectView('district'));
  document.querySelector('#zoom-in')?.addEventListener('click', () => diorama.zoom(1.23));
  document.querySelector('#zoom-out')?.addEventListener('click', () => diorama.zoom(1 / 1.23));
  document.querySelector('#reset-view')?.addEventListener('click', () => diorama.resetCamera());
  canvas.addEventListener('keydown', event => {
    switch (event.key.toLowerCase()) {
      case '+':
      case '=':
        diorama.zoom(1.23);
        break;
      case '-':
        diorama.zoom(1 / 1.23);
        break;
      case 'r':
        diorama.resetCamera();
        break;
      default:
        return;
    }
    event.preventDefault();
  });
}
