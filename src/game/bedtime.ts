import * as THREE from 'three';
import { createNightmareBot } from '../diorama/nightmare-bot';
import type { createStarterHome } from '../diorama/starter-home';
import { clockReading, hourAtPhase, phaseAtHour } from './day-night';
import { tr } from './locale';
import { createNightmareAudio } from './nightmare-audio';
import { eyeHeight } from './player';
import { JsonStorage, storageKeys } from './storage';

type Home = ReturnType<typeof createStarterHome>;
type Mood = 'calm' | 'scare' | 'dawn';

interface Options {
  camera: THREE.PerspectiveCamera;
  parent: THREE.Object3D;
  home: Home;
  dayNight: { readonly phase: number; readonly lampPower: number; setPhase(phase: number): void; refreshShadows(): void };
  /** True when the player may act in the world. */
  available: () => boolean;
  /** Hands control to the cutscene, or back to the player. */
  setControls: (enabled: boolean) => void;
  /** Points the player at a spot once they are back on their feet. */
  lookAt: (target: THREE.Vector3) => void;
}

/** The chance of a nightmare when the player sleeps at night, and during the day. */
export const nightmareChance = { night: 0.6, day: 0.3 } as const;

const wakeTimes = {
  restful: 6 + 40 / 60,
  earlyMorning: 3 + 33 / 60,
  dawn: 5 + 58 / 60,
};

const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function mountBedtime({ camera, parent, home, dayNight, available, setControls, lookAt }: Options) {
  const main = document.querySelector<HTMLElement>('main')!;
  const button = document.querySelector<HTMLButtonElement>('#sleep-action')!;
  const overlay = document.querySelector<HTMLElement>('#sleep-overlay')!;
  const veil = overlay.querySelector<HTMLElement>('#sleep-veil')!;
  const flash = overlay.querySelector<HTMLElement>('#sleep-flash')!;
  const grain = overlay.querySelector<HTMLCanvasElement>('#sleep-grain')!;
  const card = document.querySelector<HTMLElement>('#sleep-card')!;
  const cardTime = card.querySelector<HTMLElement>('#sleep-time')!;
  const cardLine = card.querySelector<HTMLElement>('#sleep-line')!;
  const toggle = document.querySelector<HTMLInputElement>('#nightmares-toggle');
  const storage = new JsonStorage();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const audio = createNightmareAudio();
  const { bed, loftLight } = home;
  const creature = createNightmareBot();
  parent.add(creature.group);

  let nightmaresOn = storage.read<unknown>(storageKeys.nightmares, true) !== false;
  if (toggle) {
    toggle.checked = nightmaresOn;
    toggle.addEventListener('change', () => {
      nightmaresOn = toggle.checked;
      storage.write(storageKeys.nightmares, nightmaresOn);
    });
  }

  let active = false;
  let now = performance.now();
  let shownClock = '';
  let clockOverride: string | undefined;
  let shake = 0;
  let breathe = 0;
  let lastGrain = 0;
  const grainContext = grain.getContext('2d');
  const tweens: Array<{ start: number; duration: number; step: (t: number) => void; done: () => void }> = [];
  const waits: Array<{ at: number; done: () => void }> = [];
  const hit = new THREE.Vector3();
  const rig = new THREE.PerspectiveCamera();
  const forward = new THREE.Vector3();
  const face = new THREE.Vector3();
  const baseFov = { value: camera.fov };
  const lightPower = loftLight.intensity;

  // The camera rests here between tweens; breathing and shaking are added on top.
  const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

  function wait(ms: number): Promise<void> {
    return new Promise(done => waits.push({ at: now + ms, done }));
  }

  function tween(duration: number, step: (t: number) => void): Promise<void> {
    if (duration <= 0) {
      step(1);
      return Promise.resolve();
    }
    return new Promise(done => tweens.push({ start: now, duration, step, done }));
  }

  function looking(position: THREE.Vector3, target: THREE.Vector3, roll = 0): THREE.Quaternion {
    rig.position.copy(position);
    rig.lookAt(target);
    rig.rotateZ(roll);
    return rig.quaternion.clone();
  }

  function moveCamera(duration: number, position: THREE.Vector3, quaternion: THREE.Quaternion, curve = ease): Promise<void> {
    const fromPosition = pose.position.clone();
    const fromQuaternion = pose.quaternion.clone();
    return tween(duration, t => {
      const k = curve(t);
      pose.position.lerpVectors(fromPosition, position, k);
      pose.quaternion.slerpQuaternions(fromQuaternion, quaternion, k);
    });
  }

  function fade(duration: number, to: number): Promise<void> {
    const from = Number(veil.style.opacity || 0);
    return tween(duration, t => { veil.style.opacity = (from + (to - from) * t).toFixed(3); });
  }

  function setVeil(opacity: number): void {
    veil.style.opacity = String(opacity);
  }

  function showCard(time: string, line: string, mood: Mood): void {
    card.dataset.mood = mood;
    cardTime.textContent = time;
    cardLine.textContent = line;
    card.hidden = false;
  }

  function wakeLabel(hour: number): string {
    const reading = clockReading(hour);
    return tr(`${reading} ${hour < 12 ? 'AM' : 'PM'}`, `${reading} ${hour < 12 ? 'a. m.' : 'p. m.'}`);
  }

  // The lying view looks along the bed, halfway between the open loft and the foot of the bed,
  // tilted up a little so a tall figure across the room fits in the frame.
  const flat = (point: THREE.Vector3) => point.clone().sub(bed.pillow).setY(0).normalize();
  const between = flat(bed.lurk).add(flat(bed.foot)).normalize();
  const lyingTarget = bed.pillow.clone().addScaledVector(between, 5).setY(bed.pillow.y + 5 * Math.tan(0.12));
  const lying = () => looking(bed.pillow, lyingTarget, -0.1);
  // Looking up from the pillow at a face over the foot of the bed.
  const footFace = bed.foot.clone().setY(bed.foot.y + creature.faceHeight - 0.2);

  function standUp(): Promise<void> {
    const standing = bed.bedside.clone().setY(bed.bedside.y + eyeHeight);
    return moveCamera(900, standing, looking(standing, bed.room));
  }

  function placeCreature(at: THREE.Vector3, facing: THREE.Vector3): void {
    creature.group.position.copy(at);
    creature.group.rotation.set(0, Math.atan2(facing.x - at.x, facing.z - at.z), 0);
    creature.head.rotation.set(0, 0, 0);
    creature.group.visible = true;
  }

  // Puts the face a given distance in front of the camera, turned toward it.
  function creatureInFace(distance: number): void {
    camera.getWorldDirection(forward);
    face.copy(camera.position).addScaledVector(forward, distance);
    creature.group.visible = true;
    creature.group.rotation.set(0, Math.atan2(camera.position.x - face.x, camera.position.z - face.z), 0);
    creature.group.position.copy(face).y -= creature.faceHeight;
    for (let pass = 0; pass < 2; pass++) {
      creature.group.updateMatrixWorld(true);
      creature.head.lookAt(camera.position);
      creature.head.updateMatrixWorld(true);
      const center = creature.head.localToWorld(new THREE.Vector3(0, 0.2, creature.faceDepth));
      creature.group.position.add(face.clone().sub(center));
    }
  }

  function decide(): boolean {
    if (!nightmaresOn) return false;
    const forced = new URLSearchParams(location.search).get('nightmare') ?? new URLSearchParams(location.search).get('pesadilla');
    if (forced !== null) return forced !== '0';
    return Math.random() < (dayNight.lampPower > 0.5 ? nightmareChance.night : nightmareChance.day);
  }

  function wakeAt(hour: number): void {
    dayNight.setPhase(phaseAtHour(hour));
    dayNight.refreshShadows();
    clockOverride = undefined;
    shownClock = '';
  }

  async function restfulNight(): Promise<void> {
    showCard('Zzz…', tr('You sleep through the night.', 'Duermes de corrido toda la noche.'), 'calm');
    await wait(2200);
    wakeAt(wakeTimes.restful);
    card.hidden = true;
    pose.position.copy(bed.pillow);
    pose.quaternion.copy(looking(bed.pillow, bed.room, -0.05));
    audio.dawn();
    await Promise.all([fade(1800, 0), moveCamera(1800, bed.sitting, looking(bed.sitting, bed.room))]);
    showCard(wakeLabel(wakeTimes.restful), tr('Good morning. The city is waking up.', 'Buenos días. La ciudad despierta.'), 'dawn');
    await wait(2600);
  }

  async function nightmare(): Promise<void> {
    const reduce = motion.matches;
    card.hidden = true;
    await wait(900);
    // The dream: the same loft, but the lamp is dead and something stands across the room.
    dayNight.setPhase(phaseAtHour(wakeTimes.earlyMorning));
    loftLight.intensity = 0;
    clockOverride = '3:33';
    main.dataset.nightmare = '';
    placeCreature(bed.lurk, bed.pillow);
    creature.setGlare(0.05);
    pose.position.copy(bed.pillow);
    pose.quaternion.copy(lying());
    audio.heartbeat(5, 1.05, 0.55);
    audio.drone(10.5);
    breathe = 1;
    await fade(2400, 0.18);
    await wait(1700);

    // The lamp stutters on, and for a moment the whole of it is visible.
    audio.stutter();
    loftLight.intensity = lightPower * 0.8;
    setVeil(0);
    await wait(110);
    loftLight.intensity = 0;
    setVeil(1);
    await wait(260);
    // Now it stands at the foot of the bed, and the eyes are drawn up to its face.
    placeCreature(bed.foot, bed.pillow);
    creature.setGlare(0.45);
    audio.heartbeat(4, 0.62, 0.7);
    setVeil(0.12);
    await Promise.all([
      moveCamera(2100, bed.pillow, looking(bed.pillow, footFace, -0.04)),
      tween(2100, t => {
        // It tilts its head, slowly, the way a person never would.
        creature.head.rotation.z = -0.55 * ease(t);
        creature.head.rotation.x = 0.42 * ease(t);
      }),
    ]);

    // Darkness again, and when it lifts, it is gone. The eyes go back to where it first stood.
    audio.stutter(0.25);
    setVeil(1);
    await wait(420);
    creature.group.visible = false;
    setVeil(0.22);
    await moveCamera(1700, bed.pillow, looking(bed.pillow, bed.lurk.clone().setY(bed.pillow.y + 0.45), 0.06));
    await wait(550);

    // It is right here.
    main.dataset.scare = '';
    setVeil(0);
    flash.style.opacity = '0.55';
    creature.setGlare(1);
    audio.scream();
    if (!reduce) shake = 1;
    let reach = 1.3;
    const lunge = tween(160, t => { reach = 1.3 - 0.8 * easeOut(t); });
    const punch = reduce ? Promise.resolve() : tween(170, t => {
      camera.fov = baseFov.value - 14 * easeOut(t);
      camera.updateProjectionMatrix();
    });
    const hold = tween(900, t => {
      creatureInFace(reach);
      flash.style.opacity = (0.55 * (1 - t) ** 2).toFixed(3);
    });
    await Promise.all([lunge, punch, hold]);

    // Cut to black. Silence.
    audio.silence();
    shake = 0;
    breathe = 0;
    camera.fov = baseFov.value;
    camera.updateProjectionMatrix();
    creature.group.visible = false;
    delete main.dataset.scare;
    delete main.dataset.nightmare;
    flash.style.opacity = '0';
    setVeil(1);
    await wait(650);

    // Awake, at 3:33 or as the sky starts to brighten.
    const early = Math.random() < 0.5;
    const hour = early ? wakeTimes.earlyMorning : wakeTimes.dawn;
    wakeAt(hour);
    loftLight.intensity = lightPower;
    audio.gasp();
    pose.position.copy(bed.pillow);
    pose.quaternion.copy(lying());
    await Promise.all([fade(260, 0), moveCamera(420, bed.sitting, looking(bed.sitting, bed.room, 0.04), easeOut)]);
    showCard(wakeLabel(hour), early
      ? tr('It was only a nightmare… right?', 'Solo fue una pesadilla… ¿verdad?')
      : tr('The sun is coming up. It was only a nightmare.', 'Ya está amaneciendo. Solo fue una pesadilla.'), 'scare');
    if (early) {
      // Something still glints across the room, then is gone.
      await wait(1300);
      placeCreature(bed.lurk, bed.sitting);
      creature.group.scale.setScalar(0.98);
      creature.setGlare(0.08);
      await wait(reduce ? 500 : 280);
      creature.group.visible = false;
      creature.group.scale.setScalar(1);
      await wait(1700);
    } else {
      await wait(3000);
    }
  }

  async function sleep(): Promise<void> {
    if (active || !available()) return;
    active = true;
    audio.wake();
    setControls(false);
    main.dataset.sleep = '';
    overlay.hidden = false;
    baseFov.value = camera.fov;
    pose.position.copy(camera.position);
    pose.quaternion.copy(camera.quaternion);
    const scary = decide();
    showCard('', tr('Good night.', 'Buenas noches.'), 'calm');
    await Promise.all([moveCamera(1500, bed.pillow, lying()), fade(1500, 0.35)]);
    await fade(1400, 1);
    if (scary) await nightmare();
    else await restfulNight();
    card.hidden = true;
    await standUp();
    finish();
  }

  function finish(): void {
    camera.position.copy(pose.position);
    camera.quaternion.copy(pose.quaternion);
    lookAt(bed.room);
    setVeil(0);
    overlay.hidden = true;
    delete main.dataset.sleep;
    active = false;
    setControls(true);
  }

  function aimed(ray: THREE.Raycaster): boolean {
    if (camera.position.y < bed.bounds.min.y + 0.9) return false;
    const found = ray.ray.intersectBox(bed.bounds, hit);
    return Boolean(found) && camera.position.distanceTo(hit) <= 3;
  }

  function drawGrain(time: number): void {
    if (!grainContext || time - lastGrain < 60) return;
    lastGrain = time;
    const { width, height } = grain;
    const image = grainContext.createImageData(width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      const value = Math.random() * 255;
      image.data[i] = value;
      image.data[i + 1] = value * 0.85;
      image.data[i + 2] = value * 0.8;
      image.data[i + 3] = 255;
    }
    grainContext.putImageData(image, 0, 0);
  }

  return {
    get active() { return active; },
    aimed,
    /** Starts sleeping if the player is aiming at the bed. */
    use(ray: THREE.Raycaster): boolean {
      if (active || !available() || !aimed(ray)) return false;
      void sleep();
      return true;
    },
    update(time: number, ray: THREE.Raycaster): boolean {
      now = time;
      button.hidden = active || !available() || !aimed(ray);
      const reading = clockOverride ?? clockReading(hourAtPhase(dayNight.phase));
      if (reading !== shownClock) {
        shownClock = reading;
        bed.setClock(reading, Boolean(clockOverride));
      }
      if (!active) return false;
      for (const entry of [...tweens]) {
        const t = Math.min(1, (now - entry.start) / entry.duration);
        entry.step(t);
        if (t >= 1) {
          tweens.splice(tweens.indexOf(entry), 1);
          entry.done();
        }
      }
      for (const entry of [...waits]) {
        if (now < entry.at) continue;
        waits.splice(waits.indexOf(entry), 1);
        entry.done();
      }
      camera.position.copy(pose.position);
      camera.quaternion.copy(pose.quaternion);
      if (breathe && !motion.matches) camera.position.y += Math.sin(now / 900) * 0.012;
      if (shake) {
        camera.position.x += (Math.random() - 0.5) * 0.03;
        camera.position.y += (Math.random() - 0.5) * 0.03;
        camera.rotateZ((Math.random() - 0.5) * 0.05);
      }
      if ('nightmare' in main.dataset && !(motion.matches && lastGrain)) drawGrain(now);
      return true;
    },
  };
}
