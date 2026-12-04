import * as THREE from 'three';
import { celestialFragment, createCelestialSky } from './celestial-sky';

const halfCycleSeconds = 27 * 60;
const fullCycleSeconds = 2 * halfCycleSeconds;
/** Phase 0 is sunrise at 6:30 a.m. and the cycle spans one day. */
const sunriseHour = 6.5;

export function phaseAtHour(hour: number): number {
  return (((hour - sunriseHour) / 24) % 1 + 1) % 1;
}

export function hourAtPhase(phase: number): number {
  return (sunriseHour + phase * 24) % 24;
}

/** A 12-hour bedside clock reading, such as 3:33. */
export function clockReading(hour: number): string {
  const minutes = Math.floor(hour * 60) % (24 * 60);
  const hours = Math.floor(minutes / 60) % 12 || 12;
  return `${hours}:${String(minutes % 60).padStart(2, '0')}`;
}

function atmosphere(zenith: number, horizon: number, direct: number, directIntensity: number,
  skyFill: number, fillIntensity: number, lampPower: number, direction: [number, number, number]) {
  return {
    zenith: new THREE.Color(zenith), horizon: new THREE.Color(horizon), direct: new THREE.Color(direct),
    skyFill: new THREE.Color(skyFill), directIntensity, fillIntensity, lampPower,
    direction: new THREE.Vector3(...direction),
  };
}

const sunrise = atmosphere(0x8fbfd8, 0xf5d4b6, 0xffdaab, 2.12, 0xdfedfc, 2.18, 0, [35, 23, 24]);
const noon = atmosphere(0x8ec4d8, 0xd7dfc9, 0xffebc6, 2.45, 0xdaeeff, 2.32, 0, [-12, 42, 25]);
const afternoon = atmosphere(0x8cbcd5, 0xe9d6b5, 0xffdfab, 2.31, 0xdcecff, 2.2, 0, [-27, 33, 24]);
const goldenHour = atmosphere(0x889eca, 0xf5ba91, 0xffba7a, 1.67, 0xc7d9f0, 1.67, 0, [-36, 16, 24]);
const sunset = atmosphere(0x4f6599, 0xe1a088, 0xff9d77, 0.63, 0xb6c8ec, 1.14, 0.63, [-39, 9, 24]);
const twilight = atmosphere(0x25365d, 0x6f647f, 0xbbcafa, 0.22, 0xadc4f1, 0.93, 0.94, [-33, 24, -8]);
const night = atmosphere(0x152240, 0x3a4e70, 0xb2c8ff, 0.26, 0xacbff1, 0.96, 1, [-21, 34, -26]);
const predawn = atmosphere(0x354b7b, 0x757997, 0xbbcafa, 0.28, 0xb0c6ed, 0.98, 0.96, [22, 25, -17]);
const dawn = atmosphere(0x6388b4, 0xe9b29a, 0xffb48b, 0.82, 0xcadbf9, 1.26, 0.57, [38, 12, 21]);

const keyframes = [
  [0, sunrise], [0.18, noon], [0.34, afternoon], [0.435, goldenHour],
  [0.478, sunset], [0.5, twilight], [0.55, night], [0.89, night], [0.95, predawn], [0.977, dawn], [1, sunrise],
] as const;

/** startPhase is the fraction of the day-night cycle at which the world clock begins (0 is sunrise). */
export function createDayNight(scene: THREE.Scene, camera: THREE.Camera, startPhase = 0) {
  const fog = new THREE.Fog(sunrise.horizon, 57, 224);
  scene.fog = fog;
  const celestial = createCelestialSky(fullCycleSeconds);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: sunrise.zenith.clone() }, horizon: { value: fog.color }, daylight: { value: 1 },
      ...celestial.uniforms,
    },
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec3 skyDirection;
      varying vec2 chartUV;
      void main() {
        skyDirection = position;
        chartUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform float daylight;
      varying vec3 skyDirection;
      varying vec2 chartUV;
      ${celestialFragment}
      float pigment(vec2 point) {
        point = fract(point * vec2(0.31831, 0.36788));
        return fract(37.73 * point.x * point.y * (point.x + point.y));
      }
      float cloudNoise(vec2 point) {
        vec2 cell = floor(point);
        vec2 blend = fract(point);
        blend = blend * blend * (3.0 - 2.0 * blend);
        return mix(mix(pigment(cell), pigment(cell + vec2(1.0, 0.0)), blend.x),
          mix(pigment(cell + vec2(0.0, 1.0)), pigment(cell + 1.0), blend.x), blend.y);
      }
      void main() {
        vec3 ray = normalize(skyDirection);
        float height = smoothstep(-0.04, 0.72, ray.y);
        vec2 stroke = (ray.xz / max(0.31, ray.y + 0.43)) * vec2(3.25, 7.2) + vec2(16.2, 47.8);
        float density = cloudNoise(stroke) * 0.58 + cloudNoise(stroke * 2.03) * 0.29
          + cloudNoise(stroke * 4.37) * 0.13;
        float cloud = smoothstep(0.57, 0.82, density)
          * smoothstep(0.028, 0.17, ray.y) * (1.0 - smoothstep(0.28, 0.74, ray.y));
        vec3 cloudPaint = mix(horizon, vec3(1.0, 0.91, 0.78), daylight * 0.57);
        vec3 paintedSky = mix(mix(horizon, zenith, height), cloudPaint, cloud * mix(0.23, 0.69, daylight));
        vec3 sky = paintCelestialSky(paintedSky, ray, chartUV);
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  const sun = new THREE.DirectionalLight(sunrise.direct, sunrise.directIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.022;
  sun.shadow.intensity = 0.73;
  const shadow = sun.shadow.camera;
  shadow.left = shadow.bottom = -34;
  shadow.right = shadow.top = 34;
  shadow.far = 110;
  shadow.updateProjectionMatrix();
  sun.shadow.autoUpdate = false;
  const daytimeGround = new THREE.Color(0xd2c4ae);
  const nighttimeGround = new THREE.Color(0x8486a1);
  const fill = new THREE.HemisphereLight(sunrise.skyFill, daytimeGround, sunrise.fillIntensity);
  scene.add(sun, sun.target, fill);

  const offset = new THREE.Vector3();
  let lampPower = 0;
  let atmosphereTick = -1;
  let shadowTick = -1;
  let shadowX = Infinity;
  let shadowZ = Infinity;
  let lastElapsed = 0;

  return {
    get lampPower() { return lampPower; },
    /** The current fraction of the cycle (0 is sunrise). */
    get phase() { return (((lastElapsed / fullCycleSeconds + startPhase) % 1) + 1) % 1; },
    /** Moves the world clock to a phase, such as after a night's sleep. */
    setPhase(phase: number): void {
      // Keep the offset positive so the world clock never runs below zero.
      startPhase = (((phase - lastElapsed / fullCycleSeconds) % 1) + 1) % 1;
      atmosphereTick = -1;
      shadowTick = -1;
    },
    refreshShadows() { sun.shadow.needsUpdate = true; },
    update(elapsed: number, reduceMotion: boolean): boolean {
      lastElapsed = elapsed;
      const seconds = elapsed + startPhase * fullCycleSeconds;
      sky.position.copy(camera.position);
      const cometChanged = celestial.updateComet(seconds, reduceMotion);
      const nextTick = Math.floor(seconds * 4);
      const atmosphereChanged = nextTick !== atmosphereTick;
      if (atmosphereChanged) {
        atmosphereTick = nextTick;
        const phase = (seconds % fullCycleSeconds) / fullCycleSeconds;
        celestial.updateBodies(phase);
        const index = keyframes.findIndex(([time]) => phase < time);
        const [start, from] = keyframes[index - 1];
        const [end, to] = keyframes[index];
        const blend = THREE.MathUtils.smoothstep(phase, start, end);
        const mix = (a: number, b: number) => THREE.MathUtils.lerp(a, b, blend);
        lampPower = mix(from.lampPower, to.lampPower);
        fog.color.copy(from.horizon).lerp(to.horizon, blend);
        fog.near = THREE.MathUtils.lerp(57, 40, lampPower);
        fog.far = THREE.MathUtils.lerp(224, 177, lampPower);
        sky.material.uniforms.zenith.value.copy(from.zenith).lerp(to.zenith, blend);
        sky.material.uniforms.daylight.value = 1 - lampPower;
        sun.color.copy(from.direct).lerp(to.direct, blend);
        sun.intensity = mix(from.directIntensity, to.directIntensity);
        fill.color.copy(from.skyFill).lerp(to.skyFill, blend);
        fill.groundColor.copy(daytimeGround).lerp(nighttimeGround, lampPower);
        fill.intensity = mix(from.fillIntensity, to.fillIntensity);
        offset.copy(from.direction).lerp(to.direction, blend);
      }

      // The sun moves slowly enough to reuse the shadow map between position updates.
      const nextShadowTick = Math.floor(seconds / 12);
      const x = Math.round(camera.position.x / 8) * 8;
      const z = Math.round(camera.position.z / 8) * 8;
      if (x !== shadowX || z !== shadowZ || nextShadowTick !== shadowTick) {
        shadowX = x;
        shadowZ = z;
        shadowTick = nextShadowTick;
        sun.target.position.set(x, 0, z);
        sun.position.copy(sun.target.position).add(offset);
        sun.shadow.needsUpdate = true;
      }
      return atmosphereChanged || cometChanged;
    },
  };
}
