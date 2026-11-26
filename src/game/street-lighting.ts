import * as THREE from 'three';
import type { StreetLamp } from '../diorama/streetscape';
import { lanternGlass, windowLight } from '../diorama/surfaces';

interface Fault {
  nearby: boolean;
  period: number;
  phase: number;
  approachedAt?: number;
}

const faultRadius = 6;

function flicker(fault: Fault, seconds: number, nearby: boolean): number {
  if (fault.nearby && !nearby) {
    fault.approachedAt = undefined;
    return 1;
  }
  fault.approachedAt ??= seconds;
  const elapsed = fault.nearby ? seconds - fault.approachedAt : seconds + fault.phase;
  const cycle = elapsed % fault.period;
  const dip = 1 - THREE.MathUtils.smoothstep(Math.abs(cycle - 0.23), 0.05, 0.22);
  const echo = 1 - THREE.MathUtils.smoothstep(Math.abs(cycle - 0.92), 0.04, 0.18);
  return 1 - 0.97 * dip - 0.72 * echo;
}

export function createStreetLighting(parent: THREE.Group, lamps: StreetLamp[]) {
  const windows = windowLight();
  const fixtures = lamps.map(lamp => ({
    lamp, ignition: 0.18 + Math.random() * 0.50, level: 0, distance: 0, fault: undefined as Fault | undefined,
  }));
  // Partial shuffle gives each fault a different lamp and keeps the picks for this session.
  const candidates = [...fixtures];
  for (let i = 0; i < Math.min(4, candidates.length); i++) {
    const chosen = i + Math.floor(Math.random() * (candidates.length - i));
    [candidates[i], candidates[chosen]] = [candidates[chosen], candidates[i]];
    const period = 3.4 + Math.random() * 3.7;
    candidates[i].fault = { nearby: i >= 2, period, phase: Math.random() * period };
  }

  // Reuse a small number of real lights around the player. Distant lamps retain their glow and light pools.
  const local = new THREE.Group();
  local.visible = false;
  const lights = Array.from({ length: 4 }, () => {
    const light = new THREE.SpotLight(0xffbd78, 0, 9, Math.PI / 3, 0.65);
    local.add(light, light.target);
    return light;
  });
  parent.add(local);

  return (seconds: number, power: number, player: THREE.Vector3, reduceMotion: boolean): boolean => {
    const shopGlow = power * 0.8;
    let changed = lanternGlass.emissiveIntensity !== shopGlow;
    lanternGlass.emissiveIntensity = shopGlow;
    windows.emissiveIntensity = power * 1.24;
    const closest: typeof fixtures = [];
    const canFlicker = power >= 0.9 && !reduceMotion;
    for (const fixture of fixtures) {
      const { lamp, ignition, fault } = fixture;
      const distance = (lamp.position.x - player.x) ** 2 + (lamp.position.z - player.z) ** 2;
      fixture.distance = distance;
      let level = THREE.MathUtils.smoothstep(power, ignition, ignition + 0.22);
      if (fault) {
        if (canFlicker) level *= flicker(fault, seconds, distance <= faultRadius ** 2);
        else fault.approachedAt = undefined;
      }
      if (fixture.level !== level) {
        changed = true;
        fixture.level = level;
        lamp.glass.emissiveIntensity = 1.7 * level;
        lamp.glow.opacity = 0.78 * level;
        lamp.glow.visible = level > 0;
      }
      if (power > 0 && level > 0 && distance <= 20 ** 2) closest.push(fixture);
    }
    closest.sort((a, b) => a.distance - b.distance);
    local.visible = power > 0;
    lights.forEach((light, index) => {
      const fixture = closest[index];
      light.intensity = fixture ? 54 * fixture.level : 0;
      if (fixture) {
        light.position.copy(fixture.lamp.position).y -= 0.28;
        light.target.position.set(light.position.x, 0, light.position.z);
      }
    });
    return changed;
  };
}
