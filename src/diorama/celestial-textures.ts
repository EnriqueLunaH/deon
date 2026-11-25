import { canvasTexture, seededRandom } from './model';

function surface(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}

function ellipse(paint: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  color: string | CanvasGradient, angle = 0): void {
  paint.fillStyle = color;
  paint.beginPath();
  paint.ellipse(x, y, width, height, angle, 0, Math.PI * 2);
  paint.fill();
}

export function paintCelestialDisc(moon: boolean) {
  const paint = surface(256, 256);
  paint.beginPath();
  paint.arc(128, 128, 120, 0, Math.PI * 2);
  paint.clip();
  const glaze = paint.createRadialGradient(92, 76, 18, 128, 128, 150);
  glaze.addColorStop(0, moon ? '#fff5dd' : '#fff7cb');
  glaze.addColorStop(0.58, moon ? '#e0dedb' : '#ffda82');
  glaze.addColorStop(1, moon ? '#8697bc' : '#e99550');
  paint.fillStyle = glaze;
  paint.fillRect(0, 0, 256, 256);

  if (moon) {
    for (const [x, y, w, h, tilt] of [
      [86, 91, 36, 24, -0.38], [102, 112, 18, 28, -0.7], [150, 132, 27, 39, 0.72],
      [161, 161, 35, 19, -0.31], [186, 177, 28, 17, 0.49], [166, 66, 23, 16, 0.2],
    ]) {
      ellipse(paint, x, y, w, h, '#687aa23a', tilt);
      ellipse(paint, x - 5, y + 5, w * 0.77, h * 0.73, '#7181a12b', tilt - 0.18);
    }
    for (const [x, y, radius] of [[70, 159, 13], [110, 201, 18], [208, 115, 12], [143, 52, 8], [126, 146, 7]]) {
      ellipse(paint, x + 1, y + 2, radius, radius * 0.86, '#f8eadb70', -0.3);
      ellipse(paint, x, y, radius * 0.94, radius * 0.8, '#7185aa44', -0.3);
      ellipse(paint, x - 1, y + 1, radius * 0.68, radius * 0.5, '#a1a9bb56', -0.3);
    }
  } else {
    // Warm translucent strokes leave the brightest part of the disc clear.
    const strokes = [
      [193, 151, 53, 9, -0.5], [172, 177, 66, 13, -0.42], [88, 199, 46, 10, -0.16],
      [194, 212, 57, 14, -0.46], [125, 224, 66, 9, -0.24],
    ];
    for (const [x, y, w, h, tilt] of strokes) {
      ellipse(paint, x, y, w, h, '#cb693024', tilt);
      ellipse(paint, x - 12, y - 8, w * 0.78, h * 0.6, '#fff0aa5b', tilt);
    }
  }
  const random = seededRandom(moon ? 136 : 253);
  for (let i = 0; i < 1950; i++) {
    const x = random() * 256;
    const y = random() * 256;
    ellipse(paint, x, y, 0.35 + random() * 2.4, 0.32 + random() * 0.9,
      i % 3 ? '#fff2d220' : '#74628a1b', -0.36);
  }
  return canvasTexture(paint.canvas);
}

const atlasWidth = 2048;
const atlasHeight = 1024;

function atlasPoint(azimuth: number, elevation: number): [number, number] {
  // SphereGeometry faces -Z at U = 0.75 and has its equator at V = 0.5.
  return [(0.75 - azimuth / 360) * atlasWidth, (0.5 - elevation / 180) * atlasHeight];
}

const constellations: { points: [number, number][]; edges: [number, number][] }[] = [
  { points: [[-36, 25], [-29, 24], [-24, 20], [-19, 23], [-14, 27], [-22, 31], [-30, 30]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]] },
  { points: [[14, 34], [20, 39], [25, 34], [31, 41], [37, 38]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { points: [[97, 42], [105, 48], [112, 45], [120, 47], [128, 43], [125, 36], [116, 38]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
];

export function paintStarChart() {
  const paint = surface(atlasWidth, atlasHeight);
  const random = seededRandom(24110);
  for (let i = 0; i < 350; i++) {
    const x = 4 + random() * (atlasWidth - 8);
    const y = 16 + Math.sqrt(random()) * 444;
    const size = random() ** 2 * 0.99 + 0.28;
    const color = ['#bbd1eaca', '#e9d3abc8', '#d0dff2ae'][i % 3];
    ellipse(paint, x, y, size, size * 0.87, color);
  }
  for (const { points, edges } of constellations) {
    const stars = points.map(([az, el]) => atlasPoint(az, el));
    paint.strokeStyle = '#a8c3ed5c';
    paint.lineWidth = 1.05;
    paint.beginPath();
    for (const [a, b] of edges) {
      paint.moveTo(...stars[a]);
      paint.lineTo(...stars[b]);
    }
    paint.stroke();
    stars.forEach(([x, y], index) => {
      const halo = paint.createRadialGradient(x, y, 0, x, y, 6);
      halo.addColorStop(0, '#cbd7ff7a');
      halo.addColorStop(1, '#aec7ff00');
      ellipse(paint, x, y, 6, 6, halo);
      const radius = index % 3 === 0 ? 2.3 : 1.5;
      ellipse(paint, x, y, radius, radius, index % 3 ? '#e5edff' : '#f4e3c3');
    });
  }
  return canvasTexture(paint.canvas);
}
