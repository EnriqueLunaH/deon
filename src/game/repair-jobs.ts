import type * as THREE from 'three';
import { createRepairProps } from '../diorama/repair-props';
import type { createCity, Footprint } from './city';
import { tr } from './locale';
import { repairDetails, repairKinds, type RepairKind } from './repair-circuit';
import { prepareRepairMap } from './repair-map';
import { createRepairNavigation, distanceTo, type MapPoint, type RepairStop } from './repair-navigation';

type Stage = 'offered' | 'route' | 'briefing' | 'escort' | 'device' | 'complete';

interface Job {
  stop: RepairStop;
  kind: RepairKind;
  stage: Stage;
  name: string;
}

export function mountRepairJobs(city: ReturnType<typeof createCity>, camera: THREE.PerspectiveCamera, {
  available, openRepair,
}: { available(): boolean; openRepair(kind: RepairKind): void }) {
  const { bot, station, marker, group, device, operate } = createRepairProps(city.group);
  const navigator = createRepairNavigation(city.map.size, city.obstacles);
  const stops = navigator.stops(city.repairSites);
  const hud = document.querySelector<HTMLElement>('#repair-hud')!;
  const alert = hud.querySelector<HTMLButtonElement>('#repair-alert')!;
  const tracker = hud.querySelector<HTMLElement>('#repair-tracker')!;
  const canvas = hud.querySelector<HTMLCanvasElement>('#repair-map')!;
  const destination = hud.querySelector<HTMLElement>('#repair-destination')!;
  const stageLabel = hud.querySelector<HTMLElement>('#repair-stage')!;
  const distanceLabel = hud.querySelector<HTMLElement>('#repair-distance')!;
  const message = hud.querySelector<HTMLElement>('#repair-message')!;
  const action = hud.querySelector<HTMLButtonElement>('#repair-action')!;
  const actionLabel = action.querySelector('span')!;
  const toast = document.querySelector<HTMLElement>('#repair-toast-card')!;
  const toastMessage = toast.querySelector<HTMLElement>('#repair-toast-message')!;
  const drawMap = prepareRepairMap(canvas, city.map, city.obstacles);
  const visited = new Set<string>();
  let lastSite: string | undefined;
  let lastKind: RepairKind | undefined;
  let job: Job | undefined;
  let now = 0;
  let nextOffer = 2.5;
  let lastMap = -1;
  let from: MapPoint | undefined;
  let route: MapPoint[] = [];
  let canRepair = false;
  let worldDirty = false;
  let benchFootprint: Footprint | undefined;

  function renderStage(): void {
    hud.hidden = !job || job.stage === 'complete';
    group.visible = !!job && job.stage !== 'offered';
    worldDirty = true;
    alert.hidden = job?.stage !== 'offered';
    tracker.hidden = !job || job.stage === 'offered' || job.stage === 'complete';
    canvas.hidden = tracker.hidden || job?.stage === 'briefing';
    if (!job || job.stage === 'complete') return;
    const { name, stage, kind } = job;
    const copy = repairDetails[kind];
    destination.textContent = name;
    distanceLabel.textContent = '';
    action.hidden = true;
    lastMap = -1;
    from = undefined;
    if (stage === 'offered') {
      alert.querySelector<HTMLElement>('#repair-alert-site')!.textContent = name;
    } else if (stage === 'route') {
      stageLabel.textContent = tr('On the way', 'En camino');
      message.textContent = tr('Follow the route to the robot at the entrance.', 'Sigue la ruta hasta el bot en la entrada.');
    } else if (stage === 'briefing') {
      stageLabel.textContent = tr('Repair robot', 'Bot de reparaciones');
      message.textContent = tr(...copy.briefing);
      actionLabel.textContent = tr('Follow the robot', 'Seguir al bot');
      action.hidden = false;
    } else if (stage === 'escort') {
      stageLabel.textContent = tr('Follow the robot', 'Sigue al bot');
      message.textContent = tr('The robot will wait if you fall behind.', 'El bot te espera si te quedas atrás.');
    } else if (stage === 'device') {
      stageLabel.textContent = tr(...copy.name);
      message.textContent = tr('Stand by the service bench to open the repair breadboard.', 'Acércate a la mesa de servicio para abrir el protoboard de reparación.');
      actionLabel.textContent = tr('Open repair breadboard', 'Abrir protoboard');
    }
  }

  function setStage(stage: Stage): void {
    if (!job) return;
    job.stage = stage;
    renderStage();
  }

  function offer(): void {
    let pool = stops.filter(stop => stop.site.id !== lastSite && !visited.has(stop.site.id));
    if (!pool.length) {
      visited.clear();
      pool = stops.filter(stop => stop.site.id !== lastSite);
    }
    const ranked = pool.map(stop => ({ stop, distance: distanceTo(camera.position, stop.entrance) }))
      .sort((a, b) => a.distance - b.distance);
    const nearest = ranked.slice(0, lastSite ? 9 : 5);
    if (lastSite && nearest.length && nearest.every(({ stop }) => !!stop.site.shop)) {
      nearest.push(...ranked.filter(({ stop }) => !stop.site.shop).slice(0, 4));
    }
    while (nearest.length) {
      const [{ stop }] = nearest.splice(Math.floor(Math.random() * nearest.length), 1);
      if (!navigator.route(camera.position, stop.entrance).length) continue;
      const kinds = repairKinds.filter(kind => kind !== lastKind);
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const { site } = stop;
      // The address distinguishes branches of the same shop and individual homes.
      const name = site.shop ? `${site.shop} · ${site.id}` : tr(`Home ${site.id}`, `Casa ${site.id}`);
      job = { stop, kind, name, stage: 'offered' };
      visited.add(site.id);
      lastKind = kind;
      lastSite = site.id;
      renderStage();
      return;
    }
    nextOffer = now + 3;
  }

  function accept(): boolean {
    if (job?.stage !== 'offered' || !available()) return false;
    const { stop, kind } = job;
    bot.position.set(stop.entrance.x, stop.site.y, stop.entrance.z);
    bot.rotation.y = stop.site.yaw;
    station.position.set(stop.station.x, stop.site.y, stop.station.z);
    station.rotation.y = stop.site.yaw;
    const turned = Math.abs(Math.sin(stop.site.yaw)) > 0.5;
    benchFootprint = { ...stop.station, width: turned ? 0.74 : 1.31, depth: turned ? 1.31 : 0.74 };
    city.obstacles.push(benchFootprint);
    device(kind);
    setStage('route');
    return true;
  }

  function use(): boolean {
    if (!job || !available()) return false;
    if (job.stage === 'briefing') {
      if (distanceTo(camera.position, bot.position) > 4) return false;
      setStage('escort');
      return true;
    }
    if (job.stage === 'device' && canRepair) {
      openRepair(job.kind);
      return true;
    }
    return false;
  }

  alert.addEventListener('click', accept);
  action.addEventListener('click', use);

  return {
    accept,
    use,
    useAimed(ray: THREE.Raycaster): boolean {
      const target = job?.stage === 'briefing' ? bot : job?.stage === 'device' ? station : undefined;
      return Boolean(target && ray.intersectObject(target).length && use());
    },
    finish() {
      if (job?.stage !== 'device') return;
      setStage('complete');
      toast.hidden = false;
      toastMessage.textContent = tr(...repairDetails[job.kind].working);
      window.setTimeout(() => { toast.hidden = true; }, 4500);
      nextOffer = now + 9;
    },
    update(time: number, delta: number, reduceMotion: boolean): boolean {
      now = time;
      let changed = worldDirty;
      worldDirty = false;
      if (job?.stage === 'complete' && time >= nextOffer && available()) {
        if (benchFootprint) city.obstacles.splice(city.obstacles.indexOf(benchFootprint), 1);
        benchFootprint = undefined;
        job = undefined;
        renderStage();
        changed = true;
      }
      if (!job && time >= nextOffer && available()) offer();
      if (!job || job.stage === 'offered') return changed;
      const { stop, kind } = job;
      const { position } = camera;
      if (job.stage === 'route' && distanceTo(position, stop.entrance) <= 2.3 && available()) {
        setStage('briefing');
        changed = true;
      }
      if (job.stage === 'briefing') {
        bot.rotation.y = Math.atan2(position.x - bot.position.x, position.z - bot.position.z);
        action.disabled = distanceTo(position, bot.position) > 4;
      }
      if (job.stage === 'escort' && distanceTo(position, bot.position) < 5.4 && available()) {
        const dx = stop.arrival.x - bot.position.x;
        const dz = stop.arrival.z - bot.position.z;
        const remaining = Math.hypot(dx, dz);
        const step = 1.95 * delta;
        if (remaining <= Math.max(step, 0.08)) {
          bot.position.set(stop.arrival.x, stop.site.y, stop.arrival.z);
          bot.rotation.y = stop.site.yaw;
          setStage('device');
        } else {
          bot.position.x += dx * step / remaining;
          bot.position.z += dz * step / remaining;
          bot.rotation.y = Math.atan2(dx, dz);
        }
        changed = true;
      }

      const trackingDevice = job.stage === 'device' || job.stage === 'complete';
      const target = trackingDevice ? stop.arrival : job.stage === 'escort' ? bot.position : stop.entrance;
      const above = trackingDevice ? stop.station : bot.position;
      const showMarker = job.stage !== 'complete' && job.stage !== 'briefing' && distanceTo(position, above) > 2.4;
      changed ||= marker.visible !== showMarker;
      marker.visible = showMarker;
      marker.position.set(above.x, stop.site.y + 1.82 + (reduceMotion ? 0 : Math.sin(time * 3.2) * 0.062), above.z);
      marker.rotation.y = reduceMotion ? 0 : time * 0.82;
      if (job.stage === 'device') {
        canRepair = distanceTo(position, stop.arrival) <= 2.05 && distanceTo(position, stop.station) <= 2.35;
        if (action.hidden === canRepair) {
          action.hidden = !canRepair;
          message.textContent = canRepair ? tr(...repairDetails[kind].goal) :
            tr('Stand by the service bench to open the repair breadboard.', 'Acércate a la mesa de servicio para abrir el protoboard de reparación.');
        }
        action.disabled = false;
      }
      if (job.stage === 'complete') operate(kind, time, reduceMotion);
      if (!canvas.hidden && (lastMap < 0 || time - lastMap >= 0.11)) {
        if (!from || distanceTo(from, position) >= 1.25 || job.stage === 'escort') {
          from = { x: position.x, z: position.z };
          route = job.stage === 'escort' ? [from, { x: target.x, z: target.z }] : navigator.route(from, target);
        }
        drawMap([position, ...route.slice(1)], target, camera.rotation.y);
        const meters = route.length ? route.slice(1).reduce((sum, point, i) => sum + distanceTo(i ? route[i] : position, point), 0)
          : distanceTo(position, target);
        distanceLabel.textContent = `${Math.round(meters)} m`;
        lastMap = time;
      }
      return changed;
    },
  };
}
