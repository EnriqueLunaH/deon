import * as THREE from 'three';
import { Model } from './model';

type Point = [number, number, number];

export interface Resident {
  root: THREE.Group;
  pose(time: number, stride: number, activity: number): void;
}

const ink = 0x342f34;
const cream = 0xf4dfb9;
const brass = 0xe4b369;

// The larger pieces are matte painted solids, like the buildings and street furniture.
function pivot(parent: THREE.Group, position: Point = [0, 0, 0]): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);
  parent.add(group);
  return group;
}

function paint(group: THREE.Group, draw: (model: Model) => void): void {
  // Moving pieces use contact shade so they never leave silhouettes in the cached sun map.
  const model = new Model(group, false);
  draw(model);
  model.finish();
}

const clothes = [
  { jacket: 0x58877d, trim: 0xe4a559, trousers: 0x3d515d, skin: 0xdeaa87, hair: 0x48352f, hat: 0xd19163 },
  { jacket: 0xb66350, trim: 0xf2cf9e, trousers: 0x626a75, skin: 0xa76d50, hair: 0x352e33, hat: 0x718a83 },
  { jacket: 0xd8a65d, trim: 0x587e7e, trousers: 0x505a70, skin: 0xe2b390, hair: 0x4d3532, hat: 0xa76a73 },
  { jacket: 0x7b7895, trim: 0xe8ae80, trousers: 0x50706c, skin: 0xc28c68, hair: 0x393237, hat: 0x92765b },
];

export function pedestrian(variant: number): Resident {
  const { jacket, trim, trousers, skin, hair, hat } = clothes[variant % clothes.length];
  const root = new THREE.Group();
  root.name = 'Pedestrian';
  const body = pivot(root);
  const head = pivot(body, [0, 1.26, 0.026]);
  const sides = [-1, 1];
  const legs = sides.map(side => {
    const leg = pivot(body, [side * 0.133, 0.54, 0]);
    paint(leg, model => {
      model.part('bevel', trousers, [0, -0.203, 0], [0.207, 0.45, 0.225]);
      model.part('bevel', 0x50413b, [0, -0.472, 0.064], [0.228, 0.129, 0.342]);
      model.part('bevel', cream, [0, -0.511, 0.071], [0.224, 0.05, 0.34]);
    });
    return leg;
  });
  const arms = sides.map(side => {
    const arm = pivot(body, [side * 0.251, 1.039, 0.01]);
    arm.rotation.z = side * 0.105;
    paint(arm, model => {
      model.part('sphere', jacket, [0, -0.15, 0], [0.172, 0.403, 0.192]);
      model.part('sphere', trim, [0, -0.307, 0.014], [0.151, 0.101, 0.16]);
      model.part('sphere', skin, [0, -0.361, 0.019], [0.13, 0.132, 0.127]);
    });
    return arm;
  });
  paint(body, model => {
    model.part('bevel', jacket, [0, 0.84, 0], [0.48, 0.55, 0.345]);
    model.part('sphere', trim, [0, 1.092, 0.035], [0.348, 0.124, 0.32]);
    model.part('bevel', trim, [0.072, 0.988, 0.172], [0.112, 0.179, 0.052], [0, 0, -0.14]);
    for (const y of [0.74, 0.84, 0.936]) model.part('sphere', brass, [0, y, 0.18], [0.029, 0.029, 0.02]);
    model.part('bevel', hat, [0, 0.868, -0.195], [0.332, 0.359, 0.169]);
    model.part('bevel', trim, [0, 0.798, -0.286], [0.216, 0.119, 0.044]);
    for (const side of sides) {
      model.part('bevel', hat, [side * 0.157, 1.057, 0.032], [0.054, 0.158, 0.323], [0.04, 0, -side * 0.14]);
    }
  });
  paint(head, model => {
    model.part('sphere', hair, [0, 0.134, -0.044], [0.509, 0.53, 0.465]);
    model.part('sphere', skin, [0, 0.073, 0.066], [0.468, 0.418, 0.42]);
    for (const side of sides) {
      model.part('sphere', skin, [side * 0.223, 0.061, 0.024], [0.098, 0.127, 0.102]);
      model.part('sphere', ink, [side * 0.101, 0.084, 0.255], [0.043, 0.049, 0.026]);
      model.part('sphere', 0xc98271, [side * 0.151, 0.023, 0.226], [0.077, 0.041, 0.034]);
    }
    model.part('sphere', skin, [0, 0.033, 0.268], [0.078, 0.063, 0.072]);
    model.part('sphere', 0x8f534c, [0, -0.035, 0.247], [0.056, 0.016, 0.014]);
    if (variant % 2 === 0) {
      model.part('sphere', hat, [0, 0.285, -0.004], [0.521, 0.273, 0.491]);
      model.part('sphere', hat, [0, 0.227, 0.207], [0.408, 0.058, 0.267], [0.09, 0, 0]);
      model.part('sphere', trim, [0.016, 0.32, 0.234], [0.088, 0.072, 0.033]);
    } else {
      model.part('sphere', hair, [-0.087, 0.238, 0.166], [0.317, 0.169, 0.198], [0, 0, 0.24]);
      model.part('sphere', hair, [0.134, 0.235, 0.158], [0.208, 0.154, 0.174], [0, 0, -0.33]);
      model.part('sphere', hair, [0.04, 0.101, -0.267], [0.251, 0.226, 0.224]);
      model.part('sphere', trim, [0.039, 0.119, -0.246], [0.258, 0.048, 0.228]);
    }
  });

  return { root, pose(time, stride, activity) {
    const step = Math.sin(stride) * 0.47 * activity;
    body.position.y = Math.abs(step) * 0.065;
    body.rotation.z = step * 0.08;
    head.rotation.y = Math.sin(time * 1.07) * (0.19 - 0.1 * activity);
    head.rotation.x = Math.sin(stride * 2) * activity * 0.039;
    legs[0].rotation.x = arms[1].rotation.x = step;
    legs[1].rotation.x = arms[0].rotation.x = -step;
  } };
}

const earProfile = new THREE.Shape()
  .moveTo(-0.5, -0.45).quadraticCurveTo(-0.48, -0.14, -0.095, 0.48)
  .quadraticCurveTo(-0.025, 0.58, 0.064, 0.475).quadraticCurveTo(0.31, 0.18, 0.5, -0.45)
  .quadraticCurveTo(0, -0.59, -0.5, -0.45);
const pointedEar = new THREE.ExtrudeGeometry(earProfile, {
  depth: 0.35, bevelEnabled: true, bevelSize: 0.055, bevelThickness: 0.073, bevelSegments: 1, curveSegments: 4,
}).translate(0, 0, -0.175);

function curledTail(points: Point[], radius: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return new THREE.TubeGeometry(curve, 12, radius, 7, false);
}

const catTail = curledTail([[0, 0, 0], [0, 0.12, -0.16], [0.055, 0.33, -0.28],
  [0.13, 0.52, -0.27], [0.13, 0.58, -0.19]], 0.044);
const dogTail = curledTail([[0, 0, 0], [0, 0.14, -0.17], [0, 0.31, -0.23], [0, 0.37, -0.16]], 0.055);

export function pet(kind: 'dog' | 'cat', variant: number): Resident {
  const dog = kind === 'dog';
  const alternate = variant % 2 !== 0;
  const coat = dog ? (alternate ? 0xbc895b : 0xc18a51) : (alternate ? 0x83878a : 0xd49358);
  const markings = dog ? (alternate ? 0x6c514a : 0x8f5738) : (alternate ? 0x575d68 : 0xa9633c);
  const collar = dog ? (alternate ? 0x588980 : 0xb64f46) : (alternate ? 0xc06f57 : 0x558a7b);
  const root = new THREE.Group();
  root.name = dog ? 'Dog' : 'Cat';
  root.scale.setScalar(dog ? (alternate ? 0.83 : 1) : 0.76);
  const body = pivot(root);
  const head = pivot(body, [0, dog ? 0.61 : 0.55, 0.342]);
  const tail = pivot(body, [0, 0.488, -0.345]);
  const ears: THREE.Group[] = [];
  const paws: THREE.Group[] = [];
  const sides = [-1, 1];
  paint(body, model => {
    model.part('sphere', coat, [0, 0.401, -0.043], [0.44, 0.351, 0.851]);
    model.part('sphere', markings, [0, 0.497, -0.095], [0.386, 0.205, alternate ? 0.625 : 0.46]);
    model.part('sphere', cream, [0, 0.413, 0.255], [0.31, 0.306, 0.365]);
    model.part('sphere', collar, [0, 0.528, 0.269], [0.332, 0.109, 0.377], [0.32, 0, 0]);
    model.part('sphere', brass, [0, 0.471, 0.45], [0.087, 0.088, 0.05]);
  });

  for (const side of sides) {
    for (const z of [0.236, -0.277]) {
      const paw = pivot(body, [side * 0.141, 0.33, z]);
      paint(paw, model => {
        model.part('sphere', coat, [0, -0.098, 0], [dog ? 0.17 : 0.137, 0.354, 0.165]);
        model.part('sphere', cream, [0, -0.276, 0.034], [dog ? 0.172 : 0.142, 0.108, 0.211]);
      });
      paws.push(paw);
    }
    const ear = pivot(head, [side * (dog ? 0.197 : 0.152), 0.106, -0.022]);
    paint(ear, model => {
      if (dog) {
        model.part('sphere', markings, [side * 0.042, -0.075, -0.011], [0.152, 0.304, 0.191], [0.17, 0, side * 0.25]);
        model.part('sphere', 0xb77b6a, [side * 0.053, -0.096, 0.065], [0.074, 0.179, 0.057], [0.17, 0, side * 0.25]);
      } else {
        model.part(pointedEar, markings, [0, 0.148, 0], [0.205, 0.287, 0.25], [0, 0, -side * 0.19]);
        model.part(pointedEar, 0xd2988b, [-side * 0.01, 0.146, 0.054], [0.123, 0.187, 0.09], [0, 0, -side * 0.19]);
      }
    });
    ears.push(ear);
  }

  paint(head, model => {
    model.part('sphere', coat, [0, 0, 0], [0.448, 0.364, 0.415]);
    model.part('sphere', dog ? cream : markings, [dog && alternate ? 0.08 : 0, 0.113, 0.137],
      [dog ? 0.125 : 0.064, 0.146, 0.159], [0, 0, dog && alternate ? -0.42 : 0]);
    for (const side of sides) {
      model.part('sphere', cream, [side * 0.067, -0.065, dog ? 0.195 : 0.167],
        [dog ? 0.196 : 0.171, 0.128, dog ? 0.2 : 0.163]);
      model.part('sphere', ink, [side * 0.131, 0.028, 0.169], [0.062, 0.069, 0.042], [0, side * 0.36, 0]);
      model.part('sphere', cream, [side * 0.131 - 0.011, 0.042, 0.188], [0.015, 0.018, 0.012]);
      if (!dog) {
        for (const height of [-0.067, -0.041]) {
          model.beam(0x716064, 0.007, [side * 0.105, height, 0.223], [side * 0.255, height * 1.6 + 0.034, 0.223]);
        }
        model.part('sphere', markings, [side * 0.092, 0.119, 0.129], [0.06, 0.125, 0.095], [0, 0, side * 0.42]);
      }
    }
    model.part('sphere', dog ? ink : 0xad6970, [0, -0.038, dog ? 0.29 : 0.244], [0.096, 0.063, 0.067]);
  });
  paint(tail, model => {
    model.part(dog ? dogTail : catTail, markings, [0, 0, 0], [1, 1, 1]);
    model.part('sphere', dog ? cream : markings, dog ? [0, 0.37, -0.16] : [0.13, 0.58, -0.19],
      dog ? [0.112, 0.114, 0.113] : [0.09, 0.093, 0.092]);
  });

  return { root, pose(time, stride, activity) {
    const gait = Math.sin(stride) * activity;
    const sniff = (1 - activity) * (0.45 + 0.55 * Math.sin(time * 3.2) ** 2);
    body.position.y = Math.abs(gait) * (dog ? 0.043 : 0.023);
    body.rotation.z = gait * 0.046;
    head.rotation.x = sniff * (dog ? 0.48 : 0.25) + Math.cos(stride * 2) * activity * 0.045;
    head.position.y = (dog ? 0.61 : 0.55) - sniff * (dog ? 0.105 : 0.025);
    head.rotation.y = Math.sin(time * 1.8) * (0.33 - activity * 0.24);
    tail.rotation.y = Math.sin(time * (dog ? 8 : 2.8)) * (dog ? 0.67 : 0.35);
    ears[0].rotation.z = gait * 0.17;
    ears[1].rotation.z = -gait * 0.17;
    paws[0].rotation.x = paws[3].rotation.x = gait * 0.59;
    paws[1].rotation.x = paws[2].rotation.x = -gait * 0.59;
  } };
}

export function bird(variant: number, airborne = false): Resident {
  const sparrow = variant % 3 === 1;
  const back = sparrow ? 0x97674e : 0x738390;
  const breast = sparrow ? 0xe3bb91 : 0xb6c6c8;
  const wing = sparrow ? 0x7c5444 : 0x536775;
  const root = new THREE.Group();
  root.name = airborne ? 'Flying bird' : 'Foraging bird';
  const body = pivot(root);
  const head = pivot(body, [0, 0.282, 0.108]);
  const wings = [-1, 1].map(side => {
    const joint = pivot(body, [side * 0.09, 0.227, -0.021]);
    if (!airborne) joint.rotation.y = side * 1.17;
    paint(joint, model => {
      model.part('sphere', wing, [side * 0.132, 0, -0.041], [0.3, 0.078, 0.226], [0, side * 0.31, 0]);
      for (let index = 0; index < 3; index++) {
        model.part('sphere', index === 2 ? back : wing, [side * (0.231 + index * 0.037), 0.002, -0.104 + index * 0.032],
          [0.266 - index * 0.023, 0.036, 0.077], [0, side * 0.5, 0]);
      }
      model.part('sphere', breast, [side * 0.13, 0.035, -0.016], [0.228, 0.021, 0.04], [0, side * 0.27, 0]);
    });
    return joint;
  });
  paint(body, model => {
    model.part('sphere', back, [0, 0.219, 0], [0.222, 0.223, 0.373]);
    model.part('sphere', breast, [0, 0.184, 0.085], [0.202, 0.183, 0.245]);
    model.part('sphere', wing, [0, 0.206, -0.212], [0.153, 0.061, 0.261], [0.12, 0, 0]);
    for (const side of [-1, 1]) {
      model.part('sphere', 0xb37962, [side * 0.05, airborne ? 0.144 : 0.083, airborne ? -0.106 : 0.01],
        airborne ? [0.035, 0.046, 0.117] : [0.023, 0.136, 0.028]);
      if (!airborne) model.part('sphere', 0xb37962, [side * 0.05, 0.018, 0.041], [0.046, 0.032, 0.102]);
    }
  });
  paint(head, model => {
    model.part('sphere', sparrow ? back : 0x647e82, [0, 0.07, 0.027], [0.17, 0.18, 0.171]);
    model.part('sphere', sparrow ? cream : 0x79a397, [0, 0.01, 0.036], [0.173, 0.093, 0.173]);
    model.part('cone', sparrow ? 0xc48d56 : 0xc68a72, [0, 0.058, 0.137], [0.059, 0.099, 0.05], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      model.part('sphere', ink, [side * 0.068, 0.087, 0.067], [0.036, 0.037, 0.035]);
    }
  });
  return { root, pose(time, stride, activity) {
    if (airborne) {
      const flap = Math.sin(time * 12.5) * activity;
      wings[0].rotation.z = -0.04 - flap * 0.93;
      wings[1].rotation.z = 0.04 + flap * 0.93;
      head.rotation.x = flap * 0.07;
    } else {
      const peck = (1 - activity) * Math.max(0, Math.sin(time * 6.7)) ** 5;
      body.position.y = Math.max(0, Math.sin(stride)) * activity * 0.105;
      body.rotation.x = peck * 0.22;
      head.rotation.x = peck * 1.09;
      head.position.y = 0.282 - peck * 0.114;
      head.rotation.y = Math.sin(time * 2.7) * 0.22;
    }
  } };
}
