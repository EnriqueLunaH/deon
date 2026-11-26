import * as THREE from 'three';
import { canvasTexture, seededRandom } from './model';

const size = 512;
type Paint = (context: CanvasRenderingContext2D, random: () => number) => void;
type Surface = 'plaster' | 'timber' | 'tiles' | 'pavers' | 'granite' | 'brick' | 'asphalt' | 'road paint'
  | 'grass' | 'glass' | 'paper' | 'metal';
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
        const shade = Math.floor(192 + random() * 43);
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
  brick: { repeat: [1.92, 1.6], roughness: 0.97, paint: paving(6, 10, true) },
  plaster: { repeat: [3.4, 3.4], roughness: 0.93, paint(ctx, random) {
    ctx.fillStyle = '#f0e9db';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 180, 63, 37, 0.072);
    brushwork(ctx, random, 4150, 3.5, 5.4, 0.071);
    for (let index = 0; index < 12; index++) {
      const x = random() * size;
      const y = random() * size;
      ctx.strokeStyle = gray(82, 0.18);
      ctx.lineWidth = 0.75 + random();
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
      const shade = Math.floor(188 + random() * 54);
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
    ctx.fillStyle = '#c9c8bf';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 320, 56, 28, 0.13);
    brushwork(ctx, random, 6800, 3.7, 2.2, 0.24);
  } },
  'road paint': { repeat: [1.2, 2], roughness: 0.92, paint(ctx, random) {
    ctx.fillStyle = '#e9e3d4';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 385, 11, 3.5, 0.39);
    brushwork(ctx, random, 3100, 2.2, 2.2, 0.3);
  } },
  grass: { repeat: [4.8, 4.8], roughness: 1, paint(ctx, random) {
    ctx.fillStyle = '#d4d0b9';
    ctx.fillRect(0, 0, size, size);
    brushwork(ctx, random, 320, 64, 43, 0.100);
    brushwork(ctx, random, 7850, 2.2, 4.3, 0.18);
  } },
  glass: { repeat: [2.12, 1.85], roughness: 0.41, paint(ctx, random) {
    const tint = ctx.createLinearGradient(0, 0, 0, size);
    tint.addColorStop(0, '#c1cbd0');
    tint.addColorStop(0.46, '#9aaeb0');
    tint.addColorStop(1, '#667777');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, size, size);
    for (const x of [-173, 104, 381]) {
      ctx.fillStyle = 'rgba(240,246,239,0.15)';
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
  metal: { repeat: [1.2, 2.35], roughness: 0.64, paint(ctx, random) {
    const width = size / 8;
    for (let index = 0; index < 8; index++) {
      const x = index * width;
      const rib = ctx.createLinearGradient(x, 0, x + width, 0);
      rib.addColorStop(0, '#777773');
      rib.addColorStop(0.18, '#b7b9b0');
      rib.addColorStop(0.45, '#ece9d9');
      rib.addColorStop(0.73, '#c4c0b4');
      rib.addColorStop(1, '#777773');
      ctx.fillStyle = rib;
      ctx.fillRect(x, 0, width, size);
    }
    brushwork(ctx, random, 1400, 1.8, 16, 0.2);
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
  const material = new THREE.MeshStandardMaterial({ map, roughness });
  material.onBeforeCompile = shader => {
    // Measure each face in world units so a shared texture keeps its scale on instanced boxes.
    shader.uniforms.paintRepeat = { value: new THREE.Vector2(...repeat) };
    shader.vertexShader = 'uniform vec2 paintRepeat;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 dimensions = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 face = abs(normal);
        vec2 faceSize = vec2(mix(dimensions.x, dimensions.z, face.x), mix(dimensions.y, dimensions.z, face.y));
        vMapUv = uv * faceSize / paintRepeat;
      #endif
    `);
  };
  materials.set(surface, material);
  return material;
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
  color: 0xffd79b, emissive: 0xffaa50, emissiveIntensity: 0, roughness: 0.73,
});

let warmPane: THREE.MeshStandardMaterial | undefined;
export function windowLight(): THREE.MeshStandardMaterial {
  if (warmPane) return warmPane;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext('2d')!;
  const room = paint.createLinearGradient(0, 0, 0, 128);
  room.addColorStop(0, '#f5d09a');
  room.addColorStop(0.48, '#e9b576');
  room.addColorStop(1, '#986451');
  paint.fillStyle = room;
  paint.fillRect(0, 0, 128, 128);
  for (const side of [0, 128]) {
    paint.fillStyle = '#73473870';
    paint.beginPath();
    paint.moveTo(side, 0);
    paint.quadraticCurveTo(64, 38, side, 98);
    paint.closePath();
    paint.fill();
  }
  paint.fillStyle = '#ffedbc6d';
  paint.fillRect(4, 0, 120, 8);
  const map = canvasTexture(canvas);
  warmPane = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffc581,
    emissiveIntensity: 0, roughness: 0.66 });
  return warmPane;
}
