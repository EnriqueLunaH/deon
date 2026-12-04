import * as THREE from 'three';
import { Model, canvasTexture } from './model';
import { painted } from './surfaces';

// The loft bed. Lengths run along u (head against the west wall), widths along v.
export const bedSize = { length: 2.05, width: 1.45, height: 0.62 };

const frame = 0x5a3d2e;
const sheet = 0xefe3cf;
const quilt = 0x4f3557;
const band = 0xe39b55;

/** Adds the bed, its nightstand and a bedside alarm clock to the home's loft. */
export function addBed(model: Model, group: THREE.Group, head: number, middle: number, floor: number) {
  const { length, width } = bedSize;
  const center = head + length / 2;
  const timber = painted('timber');
  model.part('bevel', frame, [center, floor + 0.2, middle], [length, 0.22, width], undefined, true, timber);
  for (const u of [head + 0.06, head + length - 0.06]) {
    for (const v of [middle - width / 2 + 0.06, middle + width / 2 - 0.06]) {
      model.box(frame, u, floor + 0.05, v, 0.09, 0.1, 0.09);
    }
  }
  model.part('bevel', frame, [head + 0.04, floor + 0.62, middle], [0.1, 1.0, width + 0.06], undefined, true, timber);
  model.part('bevel', 0x6d4a36, [head + 0.05, floor + 1.13, middle], [0.16, 0.06, width + 0.14], undefined, true, timber);
  model.part('bevel', frame, [head + length - 0.04, floor + 0.38, middle], [0.08, 0.55, width + 0.04], undefined, true, timber);
  model.part('bevel', sheet, [center, floor + 0.39, middle], [length - 0.12, 0.2, width - 0.08]);
  model.part('bevel', quilt, [center + 0.25, floor + 0.5, middle], [length - 0.62, 0.08, width - 0.02]);
  model.part('bevel', band, [head + 0.66, floor + 0.51, middle], [0.16, 0.09, width]);
  model.part('bevel', 0xf6efe2, [head + 0.33, floor + 0.56, middle], [0.36, 0.13, width - 0.42]);

  // Nightstand on the near side, with an alarm clock facing the room.
  const stand = { u: head + 0.25, v: middle - width / 2 - 0.3 };
  model.part('bevel', 0x6d4a36, [stand.u, floor + 0.28, stand.v], [0.45, 0.56, 0.42], undefined, true, timber);
  model.box(0x4b3226, stand.u + 0.226, floor + 0.36, stand.v, 0.012, 0.16, 0.3);
  model.part('bevel', 0x2b2a2e, [stand.u + 0.02, floor + 0.62, stand.v], [0.12, 0.11, 0.24]);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 56;
  const ink = canvas.getContext('2d')!;
  const texture = canvasTexture(canvas);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.0875),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  face.position.set(stand.u + 0.082, floor + 0.62, stand.v);
  face.rotation.y = Math.PI / 2;
  group.add(face);

  function setClock(text: string, alarm = false): void {
    ink.fillStyle = '#0d0909';
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.font = '700 40px ui-monospace, Consolas, monospace';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.shadowColor = alarm ? '#ff2a1a' : '#ff5a3c';
    ink.shadowBlur = alarm ? 14 : 6;
    ink.fillStyle = alarm ? '#ff3b26' : '#e8553d';
    ink.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
    texture.needsUpdate = true;
  }
  setClock('6:51');

  return {
    center: { u: center, v: middle },
    stand,
    setClock,
  };
}
