import * as THREE from 'three';
import { paintCelestialDisc, paintStarChart } from '../diorama/celestial-textures';
import { seededRandom } from '../diorama/model';

export const celestialFragment = `
  uniform sampler2D starChart;
  uniform sampler2D solarDisc;
  uniform sampler2D lunarDisc;
  uniform vec3 sunDirection;
  uniform vec3 moonDirection;
  uniform vec3 sunGlow;
  uniform vec3 moonGlow;
  uniform float sunOpacity;
  uniform float moonOpacity;
  uniform float starsOpacity;
  uniform float cometOpacity;
  uniform vec3 cometDirection;
  uniform vec3 cometTail;

  vec3 paintDisc(vec3 sky, vec3 ray, vec3 direction, sampler2D disc, vec3 tint, float radius, float opacity) {
    if (opacity <= 0.0 || dot(ray, direction) < 1.0 - 4.5 * radius * radius) return sky;
    vec3 right = normalize(cross(direction, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, direction);
    vec2 offset = vec2(dot(ray, right), dot(ray, up)) / radius;
    float distance = length(offset);
    float halo = 0.28 * (1.0 - smoothstep(0.72, 2.7, distance));
    sky = mix(sky, tint, halo * opacity);
    if (distance > 1.0) return sky;
    vec4 paint = texture2D(disc, offset * 0.5 + 0.5);
    return mix(sky, paint.rgb, paint.a * opacity);
  }

  vec3 paintCelestialSky(vec3 sky, vec3 ray, vec2 chartUV) {
    if (starsOpacity > 0.0) {
      vec4 stars = texture2D(starChart, chartUV);
      sky = mix(sky, stars.rgb, stars.a * starsOpacity);
    }
    sky = paintDisc(sky, ray, sunDirection, solarDisc, sunGlow, 0.044, sunOpacity);
    sky = paintDisc(sky, ray, moonDirection, lunarDisc, moonGlow, 0.041, moonOpacity);
    if (cometOpacity > 0.0 && dot(ray, cometDirection) > 0.96) {
      float along = dot(ray, cometTail);
      float across = abs(dot(ray, cross(cometDirection, cometTail)));
      float trail = 1.0 - clamp(along / 0.23, 0.0, 1.0);
      float width = 0.006 * max(0.12, trail);
      float tail = smoothstep(-0.004, 0.001, along) * trail * trail * (1.0 - smoothstep(0.0, width, across));
      float head = 1.0 - smoothstep(0.002, 0.013, length(vec2(along, across)));
      float center = 1.0 - smoothstep(0.001, 0.004, length(vec2(along, across)));
      sky = mix(sky, vec3(0.42, 0.69, 0.93), clamp(tail * 0.78 + head * 0.38, 0.0, 1.0) * cometOpacity);
      sky = mix(sky, vec3(1.0, 0.94, 0.76), center * cometOpacity);
    }
    return sky;
  }
`;

function direction(vector: THREE.Vector3, azimuth: number, elevation: number): THREE.Vector3 {
  const horizontal = Math.cos(elevation);
  return vector.set(horizontal * Math.sin(azimuth), Math.sin(elevation), -horizontal * Math.cos(azimuth));
}

export function createCelestialSky(cycleSeconds: number) {
  const uniforms = {
    starChart: { value: paintStarChart() },
    solarDisc: { value: paintCelestialDisc(false) },
    lunarDisc: { value: paintCelestialDisc(true) },
    sunDirection: { value: new THREE.Vector3() },
    moonDirection: { value: new THREE.Vector3() },
    sunGlow: { value: new THREE.Color(0xffc274) },
    moonGlow: { value: new THREE.Color(0xb8c8ee) },
    sunOpacity: { value: 0 },
    moonOpacity: { value: 0 },
    starsOpacity: { value: 0 },
    cometDirection: { value: new THREE.Vector3() },
    cometTail: { value: new THREE.Vector3() },
    cometOpacity: { value: 0 },
  };
  const { lerp, smoothstep } = THREE.MathUtils;
  const seed = Math.floor(Math.random() * 0x100000000);
  let cometBlock = -1;
  let cometNight = -1;
  let cometStart = 0;
  let cometAzimuth = 0;
  let cometElevation = 0;
  const cometDuration = 5.8;

  return {
    uniforms,
    updateBodies(phase: number): void {
      const day = phase < 0.5;
      const sunProgress = day ? phase * 2 : phase >= 0.989 ? (phase - 1) * 2 : 1;
      const moonProgress = Math.max(0, phase * 2 - 1);
      uniforms.sunOpacity.value = smoothstep(sunProgress, -0.022, 0.008) * (1 - smoothstep(sunProgress, 0.93, 1));
      uniforms.moonOpacity.value = smoothstep(moonProgress, 0, 0.037) * (1 - smoothstep(moonProgress, 0.92, 0.99));
      uniforms.starsOpacity.value = smoothstep(phase, 0.485, 0.56) * (1 - smoothstep(phase, 0.91, 0.995));
      direction(uniforms.sunDirection.value, lerp(-0.71, 0.92, sunProgress),
        lerp(0.29, 0.025, sunProgress) + 0.55 * Math.sin(Math.PI * sunProgress));
      direction(uniforms.moonDirection.value, lerp(-0.78, 0.71, moonProgress),
        lerp(0.21, 0.08, moonProgress) + 0.53 * Math.sin(Math.PI * moonProgress));
    },
    updateComet(seconds: number, reduceMotion: boolean): boolean {
      const previous = uniforms.cometOpacity.value;
      uniforms.cometOpacity.value = 0;
      if (reduceMotion) return previous > 0;

      const cycle = Math.floor(seconds / cycleSeconds);
      const block = Math.floor(cycle / 4);
      if (block !== cometBlock) {
        cometBlock = block;
        const random = seededRandom(seed ^ Math.imul(block + 1, 0x9e3779b9));
        cometNight = block * 4 + Math.floor(random() * 4);
        cometStart = lerp(0.58, 0.86, random()) * cycleSeconds;
        cometAzimuth = lerp(-0.84, 0.55, random());
        cometElevation = lerp(0.28, 0.64, random());
      }
      const elapsed = seconds % cycleSeconds - cometStart;
      if (cycle !== cometNight || elapsed < 0 || elapsed >= cometDuration) return previous > 0;
      const travel = elapsed / cometDuration;
      const azimuth = cometAzimuth + 0.48 * travel;
      const elevation = cometElevation - 0.15 * travel;
      const head = direction(uniforms.cometDirection.value, azimuth, elevation);
      const tail = direction(uniforms.cometTail.value, azimuth - 0.14, elevation + 0.041);
      tail.addScaledVector(head, -tail.dot(head)).normalize();
      uniforms.cometOpacity.value = smoothstep(travel, 0, 0.14) * (1 - smoothstep(travel, 0.76, 1));
      return uniforms.cometOpacity.value > 0 || previous > 0;
    },
  };
}
