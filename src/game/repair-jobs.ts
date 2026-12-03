import type * as THREE from 'three';
import { createCityLanterns } from '../diorama/jack-o-lantern';
import { createRepairProps } from '../diorama/repair-props';
import type { createCity, Footprint } from './city';
import { tr } from './locale';
import { eyeHeight } from './player';
import { repairDetails, repairKinds, type RepairKind } from './repair-circuit';
import { prepareRepairMap } from './repair-map';
import { createRepairNavigation, distanceTo, type MapPoint, type RepairStop } from './repair-navigation';
import { JsonStorage, storageKeys } from './storage';
import { RepairVisualManager } from './repair-visuals';
import { AdaptiveDifficultyManager } from './adaptive-difficulty';
import { CityResponseManager } from './city-response';

type Stage = 'offered' | 'route' | 'briefing' | 'escort' | 'device' | 'complete';

interface Job {
  stop: RepairStop;
  kind: RepairKind;
  stage: Stage;
  name: string;
}

export function mountRepairJobs(city: ReturnType<typeof createCity>, camera: THREE.PerspectiveCamera, {
  obstacles, available, visit, openRepair,
}: {
  obstacles: Footprint[];
  available(): boolean;
  visit(arrival: MapPoint, station: MapPoint): boolean;
  openRepair(kind: RepairKind): void;
}) {
  const { bot, station, marker, group, device, operate } = createRepairProps(city.group);
  const navigator = createRepairNavigation(city.map.size, city.obstacles);
  const stops = navigator.stops(city.repairSites);
  const [porch] = navigator.stops([city.home.porch]);
  const storage = new JsonStorage();
  const repairVisuals = new RepairVisualManager(storage);
  const adaptiveDifficulty = new AdaptiveDifficultyManager(storage);
  const cityResponse = new CityResponseManager();
  // Halloween night: pumpkins wait dark on doorsteps until the player fixes the first jack-o'-lantern.
  const lanterns = createCityLanterns(city.group, [
    ...(porch ? [{ ...porch.site, width: 0 }] : []),
    ...stops.filter((_, index) => index % 3 === 0).map(stop => stop.site),
  ]);
  const pumpkinRecord = repairVisuals.getState('pumpkin');
  lanterns.setLit(pumpkinRecord.completedAt !== undefined && pumpkinRecord.state !== 'broken', true);
  const saved = storage.read<unknown>(storageKeys.repairs, 0);
  let completed = typeof saved === 'number' && Number.isSafeInteger(saved) && saved >= 0 ? saved : 0;
  if (completed > 0) city.home.restorePorchLight();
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
  const travel = hud.querySelector<HTMLButtonElement>('#repair-travel')!;
  const alertSite = alert.querySelector<HTMLElement>('#repair-alert-site')!;
  const alertProgress = alert.querySelector<HTMLElement>('#repair-alert-progress')!;
  const actionKey = action.querySelector('kbd')!;
  const drawMap = prepareRepairMap(canvas, city.map, city.obstacles);
  const visited = new Set<string>();
  let lastSite: string | undefined;
  let lastKind: RepairKind | undefined;
  let job: Job | undefined;
  let now = 0;
  let nextOffer = 0;
  let lastMap = -1;
  let from: MapPoint | undefined;
  let route: MapPoint[] = [];
  let wasInside = false;
  let worldDirty = false;
  let benchFootprint: Footprint | undefined;
  // The robot hops in place for a moment after a successful test.
  let celebrateUntil = 0;

  function renderStage(): void {
    hud.hidden = !job;
    group.visible = !!job && job.stage !== 'offered';
    worldDirty = true;
    alert.hidden = job?.stage !== 'offered';
    tracker.hidden = !job || job.stage === 'offered';
    canvas.hidden = job?.stage !== 'route' && job?.stage !== 'escort' && job?.stage !== 'device';
    travel.hidden = job?.stage !== 'route' && job?.stage !== 'escort';
    if (!job) return;
    const { name, stage, kind } = job;
    tracker.dataset.stage = stage;
    const copy = repairDetails[kind];
    destination.textContent = name;
    distanceLabel.textContent = '';
    action.hidden = true;
    action.disabled = false;
    const key = stage === 'complete' ? 'M' : 'E';
    actionKey.textContent = key;
    action.setAttribute('aria-keyshortcuts', key);
    lastMap = -1;
    from = undefined;
    if (stage === 'offered') {
      alertProgress.textContent = completed < repairKinds.length
        ? tr(`Repair ${completed + 1} of ${repairKinds.length}`, `Reparación ${completed + 1} de ${repairKinds.length}`)
        : tr(`New call · ${completed} repairs completed`, `Nuevo encargo · ${completed} reparaciones completadas`);
      alertSite.textContent = tr(...copy.name);
    } else if (stage === 'route') {
      stageLabel.textContent = tr('On the way', 'En camino');
      message.textContent = routeMessage(city.home.inside(camera.position.x, camera.position.z));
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
    } else if (stage === 'complete') {
      stageLabel.textContent = completed === repairKinds.length ? tr(`First ${completed} repairs completed`, `Primeras ${completed} reparaciones completadas`)
        : tr(`Repair complete · ${completed} total`, `Encargo resuelto · ${completed} en total`);
      message.textContent = tr(...copy.working);
      actionLabel.textContent = tr('Find next repair', 'Buscar otro encargo');
      action.hidden = false;
    }
  }

  function setStage(stage: Stage): void {
    if (!job) return;
    job.stage = stage;
    renderStage();
  }

  function routeMessage(inside: boolean): string {
    return inside ? tr('Go out through the front door and follow the map to the robot.', 'Sal por la puerta principal y sigue el mapa hasta el bot.')
      : tr('Follow the map to the robot at the entrance.', 'Sigue el mapa hasta el bot en la entrada.');
  }

  function routeTo(position: MapPoint, target: MapPoint, inside: boolean): MapPoint[] {
    if (!inside) return navigator.route(position, target);
    const { x, z } = city.home.porch;
    const outside = { x, z: z + 1.45 };
    const onward = navigator.route(outside, target);
    return onward.length ? [position, { x, z: z - 0.8 }, ...onward] : [];
  }

  function setOffer(stop: RepairStop, kind: RepairKind): void {
    repairVisuals.setState(kind, 'broken');
    const { site } = stop;
    const name = site.id === city.home.porch.id ? tr('Your front porch', 'La entrada de tu casa')
      : site.shop ? `${site.shop} · ${site.id}` : tr(`Home ${site.id}`, `Casa ${site.id}`);
    job = { stop, kind, name, stage: 'offered' };
    visited.add(site.id);
    lastKind = kind;
    lastSite = site.id;
    renderStage();
  }

  function offer(): void {
    if (completed === 0 && porch) {
      setOffer(porch, 'lamp');
      return;
    }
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
    const inside = city.home.inside(camera.position.x, camera.position.z);
    while (nearest.length) {
      const [{ stop }] = nearest.splice(completed < repairKinds.length ? 0 : Math.floor(Math.random() * nearest.length), 1);
      if (!routeTo(camera.position, stop.entrance, inside).length) continue;
      const kinds = repairKinds.filter(kind => kind !== lastKind);
      setOffer(stop, repairKinds[completed] ?? kinds[Math.floor(Math.random() * kinds.length)]);
      return;
    }
    nextOffer = now + 3;
  }

  function accept(): boolean {
    if (!job || !available()) return false;
    if (job.stage === 'complete') {
      if (benchFootprint) {
        for (const list of [city.obstacles, obstacles]) {
          const index = list.indexOf(benchFootprint);
          if (index >= 0) list.splice(index, 1);
        }
      }
      benchFootprint = undefined;
      job = undefined;
      renderStage();
      offer();
      return true;
    }
    if (job.stage !== 'offered') return false;
    const { stop, kind } = job;
    bot.position.set(stop.entrance.x, stop.site.y, stop.entrance.z);
    bot.rotation.y = stop.site.yaw;
    station.position.set(stop.station.x, stop.site.y, stop.station.z);
    station.rotation.y = stop.site.yaw;
    const turned = Math.abs(Math.sin(stop.site.yaw)) > 0.5;
    benchFootprint = { ...stop.station, width: turned ? 0.74 : 1.31, depth: turned ? 1.31 : 0.74,
      bottom: stop.site.y, top: stop.site.y + 1.5 };
    city.obstacles.push(benchFootprint);
    obstacles.push(benchFootprint);
    device(kind);
    setStage('route');
    return true;
  }

  function canRepair({ arrival, station, site }: RepairStop): boolean {
    return Math.abs(camera.position.y - site.y - eyeHeight) < 0.6 &&
      distanceTo(camera.position, arrival) <= 2.05 && distanceTo(camera.position, station) <= 2.35;
  }

  function skipTravel(): boolean {
    if (!job || travel.hidden || !available()) return false;
    const { stop, kind } = job;
    if (!visit(stop.arrival, stop.station)) {
      message.textContent = tr('The space by the bench is blocked. Follow the map to approach it on foot.',
        'El acceso directo a la mesa está bloqueado. Sigue el mapa para acercarte a pie.');
      return true;
    }
    bot.position.set(stop.arrival.x, stop.site.y, stop.arrival.z);
    bot.rotation.y = stop.site.yaw;
    setStage('device');
    openRepair(kind);
    return true;
  }

  function use(): boolean {
    if (!job || !available()) return false;
    if (job.stage === 'briefing') {
      if (distanceTo(camera.position, bot.position) > 4) return false;
      setStage('escort');
      return true;
    }
    if (job.stage === 'device' && canRepair(job.stop)) {
      openRepair(job.kind);
      return true;
    }
    return false;
  }

  alert.addEventListener('click', accept);
  action.addEventListener('click', () => job?.stage === 'complete' ? accept() : use());
  travel.addEventListener('click', skipTravel);

  return {
    accept,
    use,
    skipTravel,
    get failureCount() { return job ? adaptiveDifficulty.getFailureCount(job.kind) : 0; },
    recordFailure() { return job ? adaptiveDifficulty.recordFailure(job.kind) : 0; },
    get porchStage() {
      return job?.stop.site.id === city.home.porch.id ? job.stage : undefined;
    },
    get atServiceBench() {
      return job?.stage === 'device' && canRepair(job.stop);
    },
    useAimed(ray: THREE.Raycaster): boolean {
      const target = job?.stage === 'briefing' ? bot : job?.stage === 'device' ? station : undefined;
      return Boolean(target && ray.intersectObject(target).length && use());
    },
    finish(assisted = false) {
      if (job?.stage !== 'device') return false;
      completed++;
      storage.write(storageKeys.repairs, completed);
      const { kind, name, stop } = job;
      const porchRepaired = stop.site.id === city.home.porch.id;
      if (porchRepaired) city.home.restorePorchLight();
      repairVisuals.setState(kind, assisted ? 'assisted' : 'working', assisted);
      adaptiveDifficulty.resetFailures(kind);
      operate(kind, now, true);
      celebrateUntil = now + 1.6;
      if (kind === 'pumpkin') lanterns.setLit(true);
      setStage('complete');
      cityResponse.onRepairComplete({ kind, site: name, assisted, completed });
      return porchRepaired;
    },
    update(time: number, delta: number, reduceMotion: boolean): boolean {
      now = time;
      let changed = lanterns.update(delta) || worldDirty;
      worldDirty = false;
      if (!job && time >= nextOffer && available()) offer();
      if (!job || job.stage === 'offered') return changed;
      const { stop, kind } = job;
      const { position } = camera;
      const inside = city.home.inside(position.x, position.z);
      if (job.stage === 'route' && !inside && Math.abs(position.y - stop.site.y - eyeHeight) < 0.6 &&
          distanceTo(position, stop.entrance) <= 2.3 && available()) {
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
        const nearby = canRepair(stop);
        if (action.hidden === nearby) {
          action.hidden = !nearby;
          message.textContent = nearby ? tr(...repairDetails[kind].goal) :
            tr('Stand by the service bench to open the repair breadboard.', 'Acércate a la mesa de servicio para abrir el protoboard de reparación.');
        }
        action.disabled = false;
      }
      if (job.stage === 'complete') {
        operate(kind, time, reduceMotion);
        const hop = !reduceMotion && time < celebrateUntil ? Math.abs(Math.sin(time * 9)) * 0.14 : 0;
        if (bot.position.y !== stop.site.y + hop) {
          bot.position.y = stop.site.y + hop;
          changed = true;
        }
      }
      if (!canvas.hidden && (lastMap < 0 || time - lastMap >= 0.11)) {
        if (!from || distanceTo(from, position) >= 1.25 || job.stage === 'escort' || wasInside !== inside) {
          from = { x: position.x, z: position.z };
          route = job.stage === 'escort' && !inside ? [from, { x: target.x, z: target.z }] : routeTo(from, target, inside);
          if (job.stage === 'route' && wasInside !== inside) message.textContent = routeMessage(inside);
          wasInside = inside;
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
