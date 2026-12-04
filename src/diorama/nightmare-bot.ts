import * as THREE from 'three';
import { Model, canvasTexture, seededRandom } from './model';

// The repair robot as it appears in a nightmare: stretched to 2.3 m, with a
// cracked porcelain face, pinprick red eyes and a carved grin lit from inside.
const shell = 0x26302e;
const limb = 0x17191b;
const brass = 0x6b5a3a;

function paintFace(width: number, height: number) {
  const random = seededRandom(1031);
  const color = document.createElement('canvas');
  const glow = document.createElement('canvas');
  for (const canvas of [color, glow]) {
    canvas.width = width;
    canvas.height = height;
  }
  const paint = color.getContext('2d')!;
  const light = glow.getContext('2d')!;
  light.fillStyle = '#000';
  light.fillRect(0, 0, width, height);

  // Grimy porcelain, darkening to soot at the edges.
  const base = paint.createRadialGradient(width / 2, height * 0.42, height * 0.08, width / 2, height / 2, width * 0.6);
  base.addColorStop(0, '#c9bfaa');
  base.addColorStop(0.55, '#958a74');
  base.addColorStop(1, '#221c16');
  paint.fillStyle = base;
  paint.fillRect(0, 0, width, height);
  for (let i = 0; i < 110; i++) {
    paint.fillStyle = `rgba(${30 + random() * 30}, ${22 + random() * 20}, ${14 + random() * 15}, ${0.05 + random() * 0.12})`;
    paint.beginPath();
    paint.ellipse(random() * width, random() * height, 6 + random() * 40, 4 + random() * 26, random() * Math.PI, 0, Math.PI * 2);
    paint.fill();
  }

  // Sunken sockets, uneven, with soot around them.
  const eyes = [
    { x: width * 0.32, y: height * 0.34, rx: width * 0.1, ry: height * 0.15 },
    { x: width * 0.68, y: height * 0.38, rx: width * 0.12, ry: height * 0.19 },
  ];
  for (const eye of eyes) {
    const soot = paint.createRadialGradient(eye.x, eye.y, eye.rx * 0.5, eye.x, eye.y, eye.rx * 1.9);
    soot.addColorStop(0, 'rgba(8, 4, 3, 0.85)');
    soot.addColorStop(1, 'rgba(8, 4, 3, 0)');
    paint.fillStyle = soot;
    paint.fillRect(eye.x - eye.rx * 2, eye.y - eye.ry * 2.4, eye.rx * 4, eye.ry * 4.8);
  }
  // Oil runs from the eyes like tears.
  paint.fillStyle = '#070403';
  for (const eye of eyes) {
    for (let drip = 0; drip < 4; drip++) {
      const x = eye.x + (random() - 0.5) * eye.rx * 1.2;
      const top = eye.y + eye.ry * 0.5;
      const length = height * (0.14 + random() * 0.32);
      const thick = 2 + random() * 5;
      paint.beginPath();
      paint.moveTo(x - thick, top);
      paint.quadraticCurveTo(x + (random() - 0.5) * 8, top + length * 0.6, x, top + length);
      paint.quadraticCurveTo(x + thick * 0.4, top + length * 0.5, x + thick, top);
      paint.fill();
      paint.beginPath();
      paint.arc(x, top + length, thick * 0.7, 0, Math.PI * 2);
      paint.fill();
    }
  }
  for (const [index, eye] of eyes.entries()) {
    paint.fillStyle = '#020101';
    paint.beginPath();
    for (let step = 0; step <= 24; step++) {
      const angle = step / 24 * Math.PI * 2;
      const wobble = 0.84 + random() * 0.26;
      const px = eye.x + Math.cos(angle) * eye.rx * wobble;
      const py = eye.y + Math.sin(angle) * eye.ry * wobble;
      if (step === 0) paint.moveTo(px, py);
      else paint.lineTo(px, py);
    }
    paint.fill();
    // Pinprick pupils, slightly off-center so they never quite agree.
    const px = eye.x + (index ? -0.22 : 0.15) * eye.rx;
    const py = eye.y + 0.1 * eye.ry;
    const halo = light.createRadialGradient(px, py, 0, px, py, width * 0.045);
    halo.addColorStop(0, '#ff4a2a');
    halo.addColorStop(0.3, '#6a0802');
    halo.addColorStop(1, '#000');
    light.fillStyle = halo;
    light.fillRect(px - width * 0.05, py - width * 0.05, width * 0.1, width * 0.1);
    for (const target of [paint, light]) {
      target.fillStyle = '#ff2a14';
      target.beginPath();
      target.arc(px, py, width * 0.016, 0, Math.PI * 2);
      target.fill();
      target.fillStyle = '#fff1dc';
      target.beginPath();
      target.arc(px, py, width * 0.007, 0, Math.PI * 2);
      target.fill();
    }
  }

  // A grin carved far too wide, open on a dark throat, with broken porcelain teeth.
  const mouth = { left: width * 0.1, right: width * 0.92, y: height * 0.66 };
  const span = mouth.right - mouth.left;
  const lipAt = (t: number) => mouth.y - Math.sin(t * Math.PI) * height * 0.04 - t * height * 0.035;
  const jawAt = (t: number) => mouth.y + Math.sin(t * Math.PI) ** 0.8 * height * 0.24 - t * height * 0.02;
  const grin = new Path2D();
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = mouth.left + span * t;
    if (i === 0) grin.moveTo(x, lipAt(t));
    else grin.lineTo(x, lipAt(t) + (random() - 0.5) * 3);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    grin.lineTo(mouth.left + span * t, jawAt(t) + (random() - 0.5) * 3);
  }
  grin.closePath();
  paint.fillStyle = '#060202';
  paint.fill(grin);
  // A faint glow deep in the throat.
  const throat = light.createRadialGradient(width * 0.52, height * 0.8, 0, width * 0.52, height * 0.8, width * 0.2);
  throat.addColorStop(0, '#9a1a06');
  throat.addColorStop(0.5, '#3a0600');
  throat.addColorStop(1, '#000');
  light.save();
  light.clip(grin);
  light.fillStyle = throat;
  light.fillRect(0, 0, width, height);
  light.restore();

  const teeth = (count: number, edge: (t: number) => number, direction: 1 | -1, reach: number) => {
    for (let i = 0; i < count; i++) {
      if (random() < 0.12) continue;
      const t0 = (i + 0.08) / count;
      const t1 = (i + 0.92) / count;
      const tip = (t0 + t1) / 2 + (random() - 0.5) * 0.4 / count;
      const middle = Math.sin(((t0 + t1) / 2) * Math.PI);
      const length = height * reach * (0.45 + random() * 0.75) * (0.35 + middle * 0.65);
      const tooth = new Path2D();
      tooth.moveTo(mouth.left + span * t0, edge(t0) - direction * 2);
      tooth.lineTo(mouth.left + span * tip, edge(tip) + direction * length);
      tooth.lineTo(mouth.left + span * t1, edge(t1) - direction * 2);
      tooth.closePath();
      const shade = paint.createLinearGradient(0, edge(tip), 0, edge(tip) + direction * length);
      shade.addColorStop(0, '#8f846c');
      shade.addColorStop(1, '#ded3b8');
      paint.fillStyle = shade;
      paint.fill(tooth);
      paint.strokeStyle = 'rgba(20, 12, 8, 0.9)';
      paint.lineWidth = 1.5;
      paint.stroke(tooth);
      light.fillStyle = '#000';
      light.fill(tooth);
    }
  };
  teeth(17, lipAt, 1, 0.1);
  teeth(15, jawAt, -1, 0.075);
  paint.strokeStyle = '#120a06';
  paint.lineWidth = 3;
  paint.stroke(grin);

  // Cracks spread from the eyes and the grin.
  paint.lineCap = 'round';
  for (let crack = 0; crack < 16; crack++) {
    const start = crack < 8 ? eyes[crack % 2]
      : { x: crack % 2 ? mouth.left : mouth.right, y: mouth.y + (random() - 0.5) * 20, rx: 6, ry: 6 };
    let x = start.x + (random() - 0.5) * start.rx * 2;
    let y = start.y + (random() - 0.5) * start.ry * 2;
    let angle = random() * Math.PI * 2;
    paint.beginPath();
    paint.moveTo(x, y);
    const steps = 6 + Math.floor(random() * 10);
    for (let step = 0; step < steps; step++) {
      angle += (random() - 0.5) * 1.3;
      x += Math.cos(angle) * (6 + random() * 14);
      y += Math.sin(angle) * (6 + random() * 14);
      paint.lineTo(x, y);
    }
    paint.strokeStyle = 'rgba(16, 10, 7, 0.85)';
    paint.lineWidth = 1.5 + random() * 2;
    paint.stroke();
  }
  return { color: canvasTexture(color), glow: canvasTexture(glow) };
}

function glowSprite(): THREE.SpriteMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ink = canvas.getContext('2d')!;
  const gradient = ink.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 220, 200, 1)');
  gradient.addColorStop(0.18, 'rgba(255, 50, 25, 0.95)');
  gradient.addColorStop(0.5, 'rgba(160, 10, 0, 0.35)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 64, 64);
  return new THREE.SpriteMaterial({ map: canvasTexture(canvas), blending: THREE.AdditiveBlending, depthWrite: false,
    toneMapped: false, fog: false });
}

export function createNightmareBot() {
  const group = new THREE.Group();
  group.name = 'Nightmare';
  group.visible = false;
  const body = new Model(group, false);
  for (const side of [-1, 1]) {
    body.beam(limb, 0.045, [side * 0.13, 1.2, 0], [side * 0.15, 0.62, 0.06]);
    body.beam(limb, 0.04, [side * 0.15, 0.62, 0.06], [side * 0.17, 0.04, 0.0]);
    body.part('bevel', shell, [side * 0.17, 0.04, 0.06], [0.14, 0.07, 0.26]);
    // Arms hang past the knees and end in long fingers.
    body.beam(limb, 0.035, [side * 0.25, 1.74, 0], [side * 0.38, 1.16, 0.09]);
    body.beam(limb, 0.03, [side * 0.38, 1.16, 0.09], [side * 0.34, 0.52, 0.2]);
    for (const finger of [-1, 0, 1]) {
      body.beam(limb, 0.012, [side * 0.34, 0.52, 0.2], [side * (0.34 + finger * 0.05), 0.24, 0.24 + finger * 0.02]);
    }
  }
  body.part('bevel', shell, [0, 1.47, 0], [0.42, 0.62, 0.28]);
  body.part('bevel', 0x0d0f10, [0, 1.42, 0.142], [0.26, 0.3, 0.02]);
  for (const y of [1.34, 1.4, 1.46, 1.52]) body.box(brass, 0, y, 0.155, 0.2, 0.014, 0.01);
  body.part('cylinder', limb, [0, 1.92, 0], [0.07, 0.32, 0.07]);
  body.finish();

  // The head turns and tilts around the top of the neck.
  const head = new THREE.Group();
  head.position.set(0, 2.06, 0);
  group.add(head);
  const skull = new Model(head, false);
  skull.part('bevel', 0x9d968a, [0, 0.2, -0.02], [0.62, 0.42, 0.4]);
  skull.part('sphere', brass, [-0.3, 0.19, 0], [0.1, 0.14, 0.17]);
  skull.part('sphere', brass, [0.3, 0.19, 0], [0.1, 0.14, 0.17]);
  skull.beam(limb, 0.016, [0.16, 0.4, -0.07], [0.27, 0.6, -0.07]);
  skull.beam(limb, 0.016, [0.27, 0.6, -0.07], [0.43, 0.52, -0.07]);
  skull.part('sphere', brass, [0.43, 0.51, -0.07], [0.08, 0.08, 0.08]);
  skull.finish();

  const face = paintFace(512, 352);
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4125), new THREE.MeshStandardMaterial({
    map: face.color, emissiveMap: face.glow, emissive: 0xffffff, emissiveIntensity: 2.2, roughness: 0.62,
  }));
  mask.position.set(0, 0.2, 0.182);
  head.add(mask);

  const sprite = glowSprite();
  const eyes = [[-0.099, 0.26], [0.092, 0.242]].map(([x, y]) => {
    const glow = new THREE.Sprite(sprite);
    glow.position.set(x, y, 0.2);
    glow.scale.setScalar(0.2);
    head.add(glow);
    return glow;
  });

  // A red light below the face shows it in the dark, lit from underneath.
  const light = new THREE.PointLight(0xff3a1e, 0, 3.2, 1.6);
  light.position.set(0, -0.12, 0.5);
  head.add(light);

  return {
    group,
    head,
    /** Height of the face center above the feet, in meters. */
    faceHeight: 2.26,
    /** Distance from the head pivot to the face. */
    faceDepth: 0.19,
    /** 0 is a shape in the dark with two red points for eyes; 1 is the face lit up close. */
    setGlare(level: number): void {
      light.intensity = 3 * level ** 1.4;
      // The eye glow carries across a dark room but stays small up close.
      for (const eye of eyes) eye.scale.setScalar(0.17 - 0.11 * level);
      sprite.opacity = 0.8 + 0.2 * level;
    },
  };
}
