import * as THREE from 'three';
import type { RepairKind } from '../game/repair-circuit';
import { carvePumpkin, pumpkinGlow } from './jack-o-lantern';
import { Model } from './model';
import { cedar, charcoal, contactShade } from './streetscape';
import { painted } from './surfaces';

const brass = 0xe0ad63;
const porcelain = 0xe2d5b6;
const teal = 0x537e73;

export function createRepairProps(parent: THREE.Group) {
  const bot = new THREE.Group();
  const robot = new Model(bot, false);
  contactShade(robot, 0, 0.018, 0, 0.98, 0.97);
  robot.part('bevel', teal, [0, 0.59, 0], [0.53, 0.52, 0.39]);
  robot.part('bevel', charcoal, [0, 0.54, 0.195], [0.34, 0.24, 0.062]);
  robot.part('bevel', brass, [0, 0.55, 0.233], [0.132, 0.08, 0.023]);
  robot.part('cylinder', brass, [0, 0.872, 0], [0.2, 0.18, 0.2]);
  robot.part('bevel', porcelain, [0, 1.05, 0.022], [0.6, 0.36, 0.41]);
  robot.part('bevel', charcoal, [0, 1.066, 0.231], [0.44, 0.206, 0.056]);
  for (const side of [-1, 1]) {
    robot.part('sphere', 0x9ad9bc, [side * 0.108, 1.077, 0.264], [0.073, 0.086, 0.03]);
    robot.part('sphere', brass, [side * 0.297, 1.048, 0.015], [0.11, 0.15, 0.19]);
    robot.beam(teal, 0.057, [side * 0.25, 0.685, 0], [side * 0.388, 0.432, 0.061]);
    robot.part('bevel', brass, [side * 0.39, 0.413, 0.082], [0.126, 0.13, 0.13]);
    robot.part('bevel', charcoal, [side * 0.188, 0.193, 0], [0.246, 0.35, 0.54]);
    robot.part('cylinder', brass, [side * 0.311, 0.18, 0], [0.19, 0.033, 0.19], [0, 0, Math.PI / 2]);
  }
  robot.beam(charcoal, 0.019, [0.16, 1.206, -0.074], [0.222, 1.437, -0.074]);
  robot.part('sphere', brass, [0.222, 1.435, -0.074], [0.105, 0.105, 0.105]);
  robot.finish();

  const station = new THREE.Group();
  const stand = new Model(station, false);
  contactShade(stand, 0, 0.02, 0, 1.49, 1.18);
  stand.part('bevel', cedar, [0, 0.79, 0], [1.31, 0.15, 0.74], undefined, false, painted('timber'));
  stand.part('bevel', teal, [0, 0.57, 0], [1.19, 0.21, 0.64]);
  for (const x of [-0.48, 0.48]) {
    for (const z of [-0.24, 0.24]) stand.part('bevel', charcoal, [x, 0.31, z], [0.11, 0.61, 0.11]);
  }
  stand.part('bevel', charcoal, [0.37, 0.9, 0.12], [0.36, 0.11, 0.29]);
  stand.part('bevel', porcelain, [0.37, 0.972, 0.12], [0.301, 0.049, 0.205]);
  stand.beam(0xbb654a, 0.016, [0.23, 0.991, 0.05], [0.07, 0.935, 0.03]);
  stand.finish();

  const lamp = new THREE.Group();
  const light = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffbe66, emissiveIntensity: 0, roughness: 0.8 });
  const lampModel = new Model(lamp, false);
  lampModel.part('cylinder', charcoal, [-0.24, 0.925, 0], [0.37, 0.1, 0.37]);
  lampModel.part('cylinder', brass, [-0.24, 1.09, 0], [0.08, 0.28, 0.08]);
  lampModel.part('sphere', 0xffdfb6, [-0.24, 1.25, 0], [0.29, 0.24, 0.29], undefined, false, light);
  lampModel.part('cone', 0xb4684e, [-0.24, 1.43, 0], [0.53, 0.22, 0.53]);
  lampModel.finish();

  const chime = new THREE.Group();
  const chimeModel = new Model(chime, false);
  const chimeLight = light.clone();
  chimeLight.emissive.setHex(0xa2ffbb);
  chimeModel.part('bevel', teal, [-0.23, 1.08, 0], [0.49, 0.39, 0.32]);
  chimeModel.part('bevel', porcelain, [-0.23, 1.08, 0.165], [0.39, 0.3, 0.068]);
  for (const y of [1.03, 1.08, 1.13]) chimeModel.box(charcoal, -0.27, y, 0.203, 0.19, 0.018, 0.016);
  chimeModel.part('sphere', 0x91c5a2, [-0.104, 1.125, 0.203], [0.058, 0.058, 0.034], undefined, false, chimeLight);
  chimeModel.finish();

  const fan = new THREE.Group();
  const fanModel = new Model(fan, false);
  const cage = new THREE.TorusGeometry(0.32, 0.022, 8, 32);
  fanModel.part('bevel', teal, [-0.25, 0.935, -0.04], [0.48, 0.133, 0.39]);
  fanModel.part('bevel', teal, [-0.25, 1.13, -0.083], [0.13, 0.29, 0.15]);
  fanModel.part('sphere', teal, [-0.25, 1.43, -0.062], [0.22, 0.23, 0.24]);
  for (const depth of [0.12, -0.02]) fanModel.part(cage, charcoal, [-0.25, 1.43, depth], [1, 1, 1]);
  fanModel.finish();
  const blades = new THREE.Group();
  blades.position.set(-0.25, 1.43, 0.037);
  const rotor = new Model(blades, false);
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3;
    rotor.part('sphere', porcelain, [-Math.sin(angle) * 0.153, Math.cos(angle) * 0.153, 0], [0.129, 0.276, 0.042], [0, 0, angle + 0.32]);
  }
  rotor.part('sphere', brass, [0, 0, 0.05], [0.134, 0.134, 0.092]);
  rotor.finish();
  fan.add(blades);

  const pumpkin = new THREE.Group();
  const pumpkinModel = new Model(pumpkin, false);
  const pumpkinLight = pumpkinGlow();
  carvePumpkin(pumpkinModel, -0.24, 0.865, 0, 0.42, 0, pumpkinLight);
  pumpkinModel.finish();
  station.add(lamp, chime, fan, pumpkin);

  const marker = new THREE.Group();
  const mark = new Model(marker, false);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd58c });
  mark.part('bud', 0xffffff, [0, 0, 0], [0.31, 0.4, 0.31], undefined, false, gold);
  mark.finish();
  const devices = { lamp, chime, fan, pumpkin };
  const group = new THREE.Group();
  group.name = 'Repair visit';
  group.visible = false;
  group.add(bot, station, marker);
  parent.add(group);

  return { group, bot, station, marker,
    device(kind: RepairKind) {
      for (const [type, model] of Object.entries(devices)) model.visible = kind === type;
      light.emissiveIntensity = chimeLight.emissiveIntensity = pumpkinLight.emissiveIntensity = blades.rotation.z = 0;
    },
    operate(kind: RepairKind, time: number, reduceMotion: boolean) {
      if (kind === 'lamp') light.emissiveIntensity = 1.4;
      else if (kind === 'chime') chimeLight.emissiveIntensity = 1.3;
      // A candle-like flicker, steady when motion is reduced.
      else if (kind === 'pumpkin') pumpkinLight.emissiveIntensity = reduceMotion ? 1.6 : 1.55 + Math.sin(time * 11) * 0.2 + Math.sin(time * 4.3) * 0.15;
      else blades.rotation.z = reduceMotion ? 0.35 : -time * 14;
    },
  };
}
