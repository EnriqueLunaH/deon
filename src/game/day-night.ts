import * as THREE from 'three';
import { celestialFragment, createCelestialSky } from './celestial-sky';

const halfCycleSeconds = 27 * 60;
const fullCycleSeconds = 2 * halfCycleSeconds;

function atmosphere(zenith: number, horizon: number, direct: number, directIntensity: number,
  skyFill: number, fillIntensity: number, lampPower: number, direction: [number, number, number]) {
  return {
    zenith: new THREE.Color(zenith), horizon: new THREE.Color(horizon), direct: new THREE.Color(direct),
    skyFill: new THREE.Color(skyFill), directIntensity, fillIntensity, lampPower,
    direction: new THREE.Vector3(...direction),
  };
}

const sunrise = atmosphere(0x87afd1, 0xf2c4a0, 0xffcb98, 1.33, 0xd6e5f8, 1.32, 0, [35, 20, 24]);
const noon = atmosphere(0x87bccc, 0xc8d3c5, 0xffe6ba, 2.23, 0xd7eeff, 1.7, 0, [-12, 42, 25]);
const afternoon = atmosphere(0x84b3cd, 0xe4d0aa, 0xffd9a1, 2.1, 0xd5e8ff, 1.55, 0, [-27, 33, 24]);
const goldenHour = atmosphere(0x7d91bd, 0xf1ae80, 0xffb676, 1.37, 0xb9ceef, 1.15, 0, [-36, 16, 24]);
const sunset = atmosphere(0x455d91, 0xd18d7e, 0xff966f, 0.47, 0xa9bdec, 0.84, 0.63, [-39, 9, 24]);
const twilight = atmosphere(0x202e56, 0x61587a, 0xa8bbf8, 0.16, 0xa4b9f1, 0.68, 0.94, [-33, 24, -8]);
const night = atmosphere(0x121c39, 0x304365, 0xa1bdff, 0.23, 0x9fb6f1, 0.76, 1, [-21, 34, -26]);
const predawn = atmosphere(0x2b4273, 0x676b91, 0xadbef5, 0.24, 0xa2bbee, 0.81, 0.96, [22, 25, -17]);
const dawn = atmosphere(0x577baf, 0xe2a58e, 0xffa67d, 0.63, 0xbdd2f7, 0.98, 0.57, [38, 12, 21]);

const keyframes = [
  [0, sunrise], [0.18, noon], [0.34, afternoon], [0.435, goldenHour],
  [0.478, sunset], [0.5, twilight], [0.55, night], [0.89, night], [0.95, predawn], [0.977, dawn], [1, sunrise],
] as const;

export function createDayNight(scene: THREE.Scene, camera: THREE.Camera) {
  const fog = new THREE.Fog(sunrise.horizon, 47, 213);
  scene.fog = fog;
  const celestial = createCelestialSky(fullCycleSeconds);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), new THREE.ShaderMaterial({
    uniforms: { zenith: { value: sunrise.zenith.clone() }, horizon: { value: fog.color }, ...celestial.uniforms },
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
      varying vec3 skyDirection;
      varying vec2 chartUV;
      ${celestialFragment}
      void main() {
        vec3 ray = normalize(skyDirection);
        float height = smoothstep(-0.04, 0.72, ray.y);
        vec3 sky = paintCelestialSky(mix(horizon, zenith, height), ray, chartUV);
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
  sun.shadow.intensity = 0.87;
  const shadow = sun.shadow.camera;
  shadow.left = shadow.bottom = -34;
  shadow.right = shadow.top = 34;
  shadow.far = 110;
  shadow.updateProjectionMatrix();
  sun.shadow.autoUpdate = false;
  const daytimeGround = new THREE.Color(0xc1b3a0);
  const nighttimeGround = new THREE.Color(0x777c9c);
  const fill = new THREE.HemisphereLight(sunrise.skyFill, daytimeGround, sunrise.fillIntensity);
  scene.add(sun, sun.target, fill);

  const offset = new THREE.Vector3();
  let lampPower = 0;
  let atmosphereTick = -1;
  let shadowTick = -1;
  let shadowX = Infinity;
  let shadowZ = Infinity;

  return {
    get lampPower() { return lampPower; },
    refreshShadows() { sun.shadow.needsUpdate = true; },
    update(seconds: number, reduceMotion: boolean): boolean {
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
        fog.near = THREE.MathUtils.lerp(47, 35, lampPower);
        fog.far = THREE.MathUtils.lerp(213, 167, lampPower);
        sky.material.uniforms.zenith.value.copy(from.zenith).lerp(to.zenith, blend);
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
