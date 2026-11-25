import * as THREE from 'three';
import { canvasTexture, seededRandom } from './model';

const size = 512;
type Paint = (context: CanvasRenderingContext2D, random: () => number) => void;
type Surface = 'plaster' | 'timber' | 'tiles' | 'pavers' | 'granite' | 'asphalt' | 'grass' | 'glass' | 'paper' | 'foliage';
const materials = new Map<Surface, THREE.MeshStandardMaterial>();
const gray = (value: number, alpha = 1) => `rgba(${value},${value},${value},${alpha})`;

function brushwork(ctx: CanvasRenderingContext2D, random: () => number,
  count: number, width: number, height: number, alpha: number): void {
  for (let index = 0; index < count; index++) {
    const x = random() * size;
    const y = random() * size;
    const radiusX = 0.8 + random() * width;
    const radiusY = 0.6 + random() * height;
    ctx.fillStyle = gray(random() < 0.56 ? 25 : 255, random() * alpha);
    for (const dx of [x - size, x, x + size]) {
      for (const dy of [y - size, y, y + size]) {
        if (dx + radiusX < 0 || dx - radiusX > size || dy + radiusY < 0 || dy - radiusY > size) continue;
        ctx.beginPath();
        ctx.ellipse(dx, dy, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function paving(columns: number, rows: number, offsetRows: boolean): Paint {
  return (ctx, random) => {
    const width = size / columns;
    const height = size / rows;
    ctx.fillStyle = '#66645f';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const start = (column + (offsetRows && row % 2 ? 0.5 : 0)) * width;
        const y = row * height;
        const shade = Math.floor(169 + random() * 63);
        for (const x of [start - size, start]) {
          const edge = ctx.createLinearGradient(0, y, 0, y + height);
          edge.addColorStop(0, gray(Math.min(255, shade + 32)));
          edge.addColorStop(0.09, gray(shade));
          edge.addColorStop(0.88, gray(shade - 7));
          edge.addColorStop(1, gray(shade - 39));
          ctx.fillStyle = edge;
          ctx.beginPath();
          ctx.roundRect(x + 2.5, y + 2.5, width - 5, height - 5, 6);
          ctx.fill();
          ctx.strokeStyle = gray(70, 0.17);
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(x + width * 0.88, y + height - 5);
          ctx.lineTo(x + width * 0.75, y + height * 0.73);
          ctx.lineTo(x + width * 0.79, y + height * 0.62);
          ctx.stroke();
        }
      }
    }
    brushwork(ctx, random, 6200, 4.5, 2.5, 0.18);
  };
}

const recipes: Record<Surface, { repeat: [number, number]; roughness: number; paint: Paint }> = {
  pavers: { repeat: [2.4, 1.6], roughness: 0.95, paint: paving(6, 6, true) },
  granite: { repeat: [2.48, 2.48], roughness: 0.93, paint: paving(4, 4, false) },
  plaster: { repeat: [3.4, 3.4], roughness: 0.93, paint(ctx, random) {
    ctx.fillStyle = '#e3e0d8';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 135, 47, 30, 0.085);
    brushwork(ctx, random, 5300, 3.7, 5.6, 0.13);
    for (let index = 0; index < 12; index++) {
      const x = random() * size;
      const y = random() * size;
      ctx.strokeStyle = gray(72, 0.28);
      ctx.lineWidth = 1 + random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 12);
      ctx.lineTo(x + 3, y + 24);
      ctx.lineTo(x + 2, y + 41);
      ctx.stroke();
    }
  } },
  timber: { repeat: [1.04, 3.15], roughness: 0.83, paint(ctx, random) {
    ctx.fillStyle = '#b3a99b';
    ctx.fillRect(0, 0, size, size);
    for (let index = 0; index < 8; index++) {
      const x = index * 64;
      const shade = Math.floor(166 + random() * 67);
      ctx.fillStyle = gray(shade);
      ctx.fillRect(x + 2, 0, 60, size);
      ctx.fillStyle = gray(shade + 16);
      ctx.fillRect(x + 3, 0, 4, size);
    }
    brushwork(ctx, random, 2100, 2.4, 32, 0.2);
  } },
  tiles: { repeat: [1.56, 1.2], roughness: 0.76, paint(ctx, random) {
    const width = size / 5;
    const height = size / 4;
    ctx.fillStyle = '#6b625c';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 5; column++) {
        const x = column * width;
        const y = row * height;
        const shade = Math.floor(172 + random() * 56);
        const curve = ctx.createLinearGradient(x, 0, x + width, 0);
        curve.addColorStop(0, gray(shade - 60));
        curve.addColorStop(0.19, gray(shade - 11));
        curve.addColorStop(0.54, gray(Math.min(255, shade + 25)));
        curve.addColorStop(0.84, gray(shade - 8));
        curve.addColorStop(1, gray(shade - 46));
        ctx.fillStyle = curve;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, width - 2, height - 2, [5, 5, 24, 24]);
        ctx.fill();
        ctx.strokeStyle = gray(45, 0.4);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x + 10, y + height - 14);
        ctx.quadraticCurveTo(x + width / 2, y + height + 5, x + width - 10, y + height - 14);
        ctx.stroke();
      }
    }
    brushwork(ctx, random, 2480, 4.2, 8.6, 0.15);
  } },
  asphalt: { repeat: [4.1, 4.1], roughness: 1, paint(ctx, random) {
    ctx.fillStyle = '#b5b4b1';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 240, 40, 24, 0.08);
    brushwork(ctx, random, 12000, 2.8, 1.8, 0.25);
  } },
  grass: { repeat: [4.8, 4.8], roughness: 1, paint(ctx, random) {
    ctx.fillStyle = '#bcbcae';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 290, 51, 35, 0.115);
    brushwork(ctx, random, 8500, 2, 4.3, 0.22);
  } },
  glass: { repeat: [2.12, 1.85], roughness: 0.41, paint(ctx, random) {
    const tint = ctx.createLinearGradient(0, 0, 0, size);
    tint.addColorStop(0, '#aebeca');
    tint.addColorStop(0.46, '#849197');
    tint.addColorStop(1, '#485052');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, size, size);
    for (const x of [-173, 104, 381]) {
      ctx.fillStyle = 'rgba(240,246,239,0.22)';
      ctx.beginPath();
      ctx.moveTo(x, size);
      ctx.lineTo(x + 53, size);
      ctx.lineTo(x + 226, 0);
      ctx.lineTo(x + 172, 0);
      ctx.fill();
    }
    brushwork(ctx, random, 300, 11, 3, 0.12);
  } },
  paper: { repeat: [0.7, 0.7], roughness: 0.91, paint(ctx, random) {
    ctx.fillStyle = '#e6dbc8';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 3600, 1.2, 7, 0.14);
  } },
  foliage: { repeat: [1, 1], roughness: 0.96, paint(ctx, random) {
    ctx.fillStyle = '#dbd9cf';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 540, 18, 15, 0.14);
    brushwork(ctx, random, 1650, 9, 6, 0.28);
    brushwork(ctx, random, 2450, 3.9, 3.1, 0.22);
  } },
};

export function painted(surface: Surface): THREE.MeshStandardMaterial {
  const cached = materials.get(surface);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const { paint, roughness, repeat } = recipes[surface];
  paint(canvas.getContext('2d')!, seededRandom(83915));
  const map = canvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshStandardMaterial({ map, roughness, vertexColors: surface === 'foliage' });
  if (surface === 'foliage') {
    materials.set(surface, material);
    return material;
  }
  material.onBeforeCompile = shader => {
    // Measure each face in world units so a shared texture keeps its scale on instanced boxes.
    shader.uniforms.paintRepeat = { value: new THREE.Vector2(...repeat) };
    shader.vertexShader = 'uniform vec2 paintRepeat;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vec3 dimensions = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vec3 face = abs(normal);
      vec2 faceSize = vec2(mix(dimensions.x, dimensions.z, face.x), mix(dimensions.y, dimensions.z, face.y));
      vMapUv = uv * faceSize / paintRepeat;
    `);
  };
  materials.set(surface, material);
  return material;
}

let foliageCard: THREE.MeshStandardMaterial | undefined;
export function leafCard(): THREE.MeshStandardMaterial {
  if (foliageCard) return foliageCard;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const random = seededRandom(61538);
  context.strokeStyle = '#898370';
  context.lineWidth = 3.4;
  context.beginPath();
  context.moveTo(63, 124);
  context.quadraticCurveTo(52, 79, 77, 13);
  context.stroke();
  for (let index = 0; index < 19; index++) {
    const side = index % 2 ? 1 : -1;
    const height = 22 + index * 4.3 + random() * 13;
    const length = 8 + random() * 19;
    context.save();
    context.translate(61 + side * (9 + random() * 21), height);
    context.rotate(side * (0.41 + random() * 0.65));
    const shade = Math.floor(139 + random() * 103);
    context.fillStyle = gray(shade);
    context.beginPath();
    context.moveTo(0, length * 0.62);
    context.bezierCurveTo(-12, 2, -8, -length * 0.46, -1, -length);
    context.bezierCurveTo(10, -length * 0.56, 12, 0, 0, length * 0.62);
    context.fill();
    context.strokeStyle = gray(Math.min(255, shade + 33), 0.62);
    context.lineWidth = 1.3;
    context.beginPath();
    context.moveTo(0, length * 0.41);
    context.quadraticCurveTo(-2, 0, -1, -length * 0.72);
    context.stroke();
    context.restore();
  }
  foliageCard = new THREE.MeshStandardMaterial({
    map: canvasTexture(canvas), side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.94,
  });
  return foliageCard;
}

let glow: THREE.MeshBasicMaterial | undefined;
export function lampGlow(): THREE.MeshBasicMaterial {
  if (glow) return glow;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const fade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#ffc27568');
  fade.addColorStop(0.38, '#ffc2753d');
  fade.addColorStop(1, '#ffc27500');
  context.fillStyle = fade;
  context.fillRect(0, 0, 128, 128);
  glow = new THREE.MeshBasicMaterial({
    map: canvasTexture(canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  });
  return glow;
}

export const lanternGlass = new THREE.MeshStandardMaterial({
  color: 0xffd79b, emissive: 0xffaa50, emissiveIntensity: 0.75, roughness: 0.73,
});
