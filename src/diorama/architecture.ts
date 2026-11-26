import * as THREE from 'three';
import { Model, canvasTexture } from './model';
import { bronze, cedar, charcoal, contactShade, lantern, tileRoof } from './streetscape';
import { lanternGlass, painted, windowLight } from './surfaces';
import { shrub } from './vegetation';

const finishes = {
  persimmon: { wall: 0xf1c5a0, roof: 0xb6604d, trim: 0x9a543e, cloth: 0xc7614d },
  jade: { wall: 0xb6ceb6, roof: 0x577f79, trim: 0x46786f, cloth: 0x548e83 },
  ochre: { wall: 0xeccc96, roof: 0x846d5d, trim: 0xa56c43, cloth: 0xce9a4f },
  rose: { wall: 0xe4aaa1, roof: 0x9f5759, trim: 0x865353, cloth: 0xc47979 },
  indigo: { wall: 0xb1c5cd, roof: 0x536d81, trim: 0x526e7c, cloth: 0x608595 },
  ivory: { wall: 0xf4e0bd, roof: 0x547273, trim: 0x80614d, cloth: 0x6f8a78 },
};

const shops = {
  tea: ['茶舗', 'TSUKI TEA', '#a74438'],
  bakery: ['パン', 'KOGANE BAKERY', '#ad7541'],
  flowers: ['花屋', 'UME FLOWERS', '#8e4e62'],
  books: ['書店', 'HATO BOOKS', '#426665'],
  rice: ['米店', 'KOME RICE', '#a45843'],
  bikes: ['自転車', 'AOI CYCLES', '#32686a'],
  radio: ['ラジオ', 'RADIO CLUB', '#4b687f'],
  print: ['印刷', 'SORA PRESS', '#835540'],
  cafe: ['喫茶', 'NAMI COFFEE', '#725048'],
  inn: ['旅館', 'GINKGO INN', '#3d6664'],
  bath: ['銭湯', 'HIBARI BATHS', '#9e544d'],
  crafts: ['雑貨', 'KASA GOODS', '#526a83'],
} as const;

export type Colorway = keyof typeof finishes;
export type ShopSign = keyof typeof shops;
type BuildingKind = 'house' | 'shop' | 'workshop' | 'landmark';

export function shopName(sign: ShopSign): string {
  return shops[sign][1];
}

const signMaterials = new Map<string, THREE.MeshStandardMaterial>();

function signMaterial(sign: ShopSign, hanging: boolean): THREE.MeshStandardMaterial {
  const key = hanging ? sign + '-hanging' : sign;
  const saved = signMaterials.get(key);
  if (saved) return saved;
  const [title, name, color] = shops[sign];
  const canvas = document.createElement('canvas');
  const width = canvas.width = hanging ? 112 : 320;
  const height = canvas.height = hanging ? 220 : 82;
  const paint = canvas.getContext('2d')!;
  paint.fillStyle = color;
  paint.fillRect(0, 0, width, height);
  const patina = paint.createLinearGradient(0, 0, width, height);
  patina.addColorStop(0, '#ffecc04a');
  patina.addColorStop(0.62, '#ffe4b007');
  patina.addColorStop(1, '#27192265');
  paint.fillStyle = patina;
  paint.fillRect(0, 0, width, height);
  paint.strokeStyle = '#efd49f';
  paint.lineWidth = 2;
  paint.strokeRect(5, 5, width - 10, height - 10);
  paint.fillStyle = '#ffe9b9';
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  paint.font = 'bold 30px "Yu Gothic", "Meiryo", sans-serif';
  if (hanging) {
    [...title].forEach((character, index) => paint.fillText(character, width / 2, 56 + index * 43));
  } else {
    paint.fillText(title, 56, height / 2, 76);
    paint.font = 'bold 23px Georgia';
    paint.fillText(name, 208, height / 2 + 1, 194);
  }
  for (const x of [11, width - 11]) {
    paint.fillRect(x - 1, height / 2 - 1, 3, 3);
  }
  const material = new THREE.MeshStandardMaterial({ map: canvasTexture(canvas), roughness: 0.84, side: THREE.DoubleSide });
  signMaterials.set(key, material);
  return material;
}

function paperLantern(model: Model, x: number, y: number, z: number, color: number): void {
  model.part('sphere', color, [x, y, z], [0.43, 0.58, 0.43], undefined, false, lanternGlass);
  for (const offset of [-0.278, 0.278]) {
    model.part('cylinder', charcoal, [x, y + offset, z], [0.18, 0.052, 0.18]);
  }
}

interface BuildingSite {
  x: number;
  z: number;
  width: number;
  depth: number;
  facing: number;
  kind: BuildingKind;
  colorway: Colorway;
  sign: ShopSign;
}

export function townhouse(model: Model, { x, z, width, depth, facing, kind, colorway, sign }: BuildingSite,
  random: () => number): void {
  const { wall, roof, trim, cloth } = finishes[colorway];
  const shop = kind === 'shop' || kind === 'landmark';
  const landmark = kind === 'landmark';
  const workshop = kind === 'workshop';
  const floors = landmark ? 3 + Math.round(random()) : workshop ? 2 : 2 + Number(width > 9 && random() < 0.48);
  const height = 2.72 + (floors - 1) * 1.88;
  const ground = 0.115;
  const siding = painted(workshop ? 'metal' : 'timber');
  const glass = painted('glass');
  const warm = windowLight();
  const angle = facing * Math.PI / 2;
  const across = Math.round(Math.cos(angle));
  const forward = Math.round(Math.sin(angle));
  const at = (u: number, y: number, v: number): [number, number, number] =>
    [x + u * across + v * forward, ground + y, z - u * forward + v * across];
  const body = (color: number, u: number, y: number, v: number, w: number, h: number, d: number,
    material?: THREE.Material, round = false) =>
    model.part(round ? 'bevel' : 'box', color, at(u, y, v), [w, h, d], [0, angle, 0], true, material);

  body(0x74665c, 0, 0.14, 0, width + 0.13, 0.31, depth + 0.13, painted('brick'));
  body(wall, 0, height / 2, 0, width, height, depth, painted('plaster'), true);
  body(trim, 0, 1.42, 0, width + 0.04, 2.28, depth + 0.04, siding);
  body(0x745348, 0, 2.59, 0, width + 0.16, 0.14, depth + 0.16);
  body(0xe4c39b, 0, 2.69, 0, width + 0.12, 0.055, depth + 0.12);
  const worldWidth = facing % 2 === 0 ? width : depth;
  const worldDepth = facing % 2 === 0 ? depth : width;
  contactShade(model, x, ground + 0.003, z, worldWidth + 2.65, worldDepth + 2.65, true);

  const terrace = landmark || workshop || (shop && random() < 0.3);
  if (terrace) {
    body(charcoal, 0, height + 0.05, 0, width + 0.38, 0.21, depth + 0.36, undefined, true);
    body(0xab9b81, 0, height + 0.17, 0, width + 0.14, 0.13, depth + 0.14, painted('granite'));
    for (const edge of [-1, 1]) {
      body(roof, 0, height + 0.35, edge * depth / 2, width + 0.26, 0.44, 0.23);
      body(roof, edge * width / 2, height + 0.35, 0, 0.23, 0.44, depth);
      body(trim, 0, height + 0.59, edge * depth / 2, width + 0.33, 0.079, 0.28);
    }
    const n = width * 0.22;
    const [tx, ty, tz] = at(n, height + 0.64, -depth * 0.16);
    model.part('cylinder', 0x89978a, [tx, ty, tz], [1.35, 0.99, 1.35]);
    model.part('cylinder', 0xa9ad93, [tx, ty + 0.52, tz], [1.45, 0.12, 1.45]);
    model.part('cylinder', 0x586d6b, [tx, ty - 0.32, tz], [1.39, 0.081, 1.39]);
    if (landmark) {
      body(wall, -n, height + 0.88, 0.2, width * 0.37, 1.37, depth * 0.37, siding);
      const [rx, ry, rz] = at(-n, height + 1.51, 0.2);
      tileRoof(model, rx, ry, rz, width * 0.43, depth * 0.45, roof, 0.38, true, angle);
      const chimney = sign === 'bath' ? 3.12 : 1.94;
      body(trim, n, height + chimney / 2 + 0.13, -depth * 0.34, 0.62, chimney, 0.62, painted('brick'));
      body(charcoal, n, height + chimney + 0.14, -depth * 0.34, 0.75, 0.16, 0.75);
    } else {
      body(0x66736a, -n, height + 0.59, depth * 0.15, 1.8, 0.75, 1.22, painted('metal'));
    }
  } else {
    const eaves = kind === 'house' ? 0.76 : 0.97;
    const crossGable = kind === 'house' && (colorway === 'jade' || colorway === 'ivory');
    tileRoof(model, x, ground + height, z, (crossGable ? depth : width) + eaves, (crossGable ? width : depth) + eaves,
      roof, 0.24 + random() * 0.14, shop, crossGable ? angle + Math.PI / 2 : angle);
  }

  for (let side = 0; side < 4; side++) {
    const yaw = (facing + side) * Math.PI / 2;
    const sine = Math.round(Math.sin(yaw));
    const cosine = Math.round(Math.cos(yaw));
    const span = side % 2 === 0 ? width : depth;
    const outer = (side % 2 === 0 ? depth : width) / 2;
    const position = (u: number, y: number, offset: number): [number, number, number] =>
      [x + u * cosine + (outer + offset) * sine, ground + y, z - u * sine + (outer + offset) * cosine];
    const piece = (color: number, u: number, y: number, offset: number, w: number, h: number, d: number,
      material?: THREE.Material, pitch = 0) =>
      model.part('box', color, position(u, y, offset), [w, h, d], [pitch, yaw, 0], true, material);
    const main = side === 0;
    for (const edge of [-1, 1]) {
      piece(cedar, edge * (span / 2 - 0.18), height / 2 + 0.08, 0.031, 0.16, height - 0.15, 0.12, siding);
    }
    const bays = Math.max(2, Math.round((span - 0.35) / (main ? 2.75 : 3.25)));
    for (let floor = 1; floor < floors; floor++) {
      const y = 1.8 + floor * 1.88;
      piece(trim, 0, y - 0.67, 0.05, span + 0.08, 0.096, 0.17);
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays - 0.5) * (span - 0.62);
        const w = Math.min(1.68, span / bays - 0.48);
        const light = (bay + 2 * floor + side + (colorway === 'jade' ? 1 : 0)) % 4 === 0;
        piece(charcoal, u, y, 0.044, w + 0.1, 1.21, 0.115);
        piece(0xc0a382, u, y, 0.109, w - 0.04, 1.06, 0.075);
        piece(light ? 0xffe4b9 : 0x719fa3, u, y, 0.155, w - 0.23, 0.89, 0.038, light ? warm : glass);
        piece(trim, u, y + 0.11, 0.187, w - 0.18, 0.051, 0.045);
        piece(trim, u, y, 0.19, 0.051, 0.93, 0.05);
        piece(0xcfb995, u, y - 0.58, 0.175, w + 0.19, 0.12, 0.31);
        if ((main || side === 2) && (bay + floor) % 3 === 1) {
          piece(trim, u - w / 2 - 0.13, y, 0.11, 0.27, 0.99, 0.13, siding);
          piece(trim, u + w / 2 + 0.13, y, 0.11, 0.27, 0.99, 0.13, siding);
        }
      }
    }
    if (!main) {
      for (const edge of [-1, 1]) {
        const u = span * edge * 0.245;
        piece(charcoal, u, 1.32, 0.069, span * 0.29, 1.12, 0.14);
        piece(0x6d9397, u, 1.32, 0.152, span * 0.264, 0.92, 0.044, glass);
        piece(trim, u, 1.32, 0.183, 0.063, 0.99, 0.071);
        piece(0xc9ae89, u, 0.72, 0.121, span * 0.3, 0.1, 0.25);
      }
      if (side === 2 || side === 1) {
        const gutter = -span * 0.454;
        model.beam(0x57706d, 0.061, position(gutter, 0.16, 0.13), position(gutter, height - 0.07, 0.13));
        piece(0x87928a, span * 0.33, 2.14, 0.22, 0.74, 0.35, 0.42, painted('metal'));
        piece(charcoal, span * 0.33, 2.14, 0.45, 0.38, 0.24, 0.052);
      }
      continue;
    }

    piece(charcoal, 0, 1.14, 0.105, workshop ? 2.63 : 1.57, 2.2, 0.17);
    piece(workshop ? 0x9ea99b : 0x669088, 0, 1.14, 0.207, workshop ? 2.39 : 1.33, 1.95, 0.053, workshop ? siding : glass);
    piece(0xc6915e, 0.49, 0.95, 0.257, 0.073, 0.21, 0.08);
    piece(0xbbad94, 0, 0.082, 0.31, 1.83, 0.16, 0.63, painted('granite'));
    for (const side of [-1, 1]) {
      const u = span * side * 0.269;
      const opening = span * 0.29;
      piece(charcoal, u, 1.31, 0.065, opening + 0.15, 1.56, 0.17);
      piece(0xc5a37d, u, 1.31, 0.16, opening, 1.42, 0.07);
      piece(shop ? 0xffd5a1 : 0x769ca0, u, 1.31, 0.219, opening - 0.18, 1.22, 0.042, shop ? warm : glass);
      piece(trim, u, 1.62, 0.258, opening - 0.1, 0.053, 0.066);
      piece(trim, u, 1.31, 0.261, 0.068, 1.28, 0.062);
      piece(0x9c795e, u, 0.62, 0.25, opening + 0.16, 0.12, 0.32);
      if (shop) {
        for (let item = 0; item < 4; item++) {
          piece([0xb56850, 0x759689, 0xe0af64, 0xcdc49c][item], u + (item - 1.5) * opening * 0.18, 0.83,
            0.239, opening * 0.13, 0.21 + (item % 2) * 0.13, 0.036);
        }
      }
    }
    const canopyWidth = span - 0.24;
    const curtains = sign === 'tea' || sign === 'rice';
    if (shop && curtains) {
      piece(roof, 0, 2.43, 0.6, canopyWidth, 0.11, 1.18, painted('tiles'), 0.23);
      const width = Math.min(0.74, canopyWidth / 11);
      for (const side of [-1, 1]) {
        for (let panel = 0; panel < 4; panel++) {
          const color = panel % 3 === 1 ? 0xf1dbab : cloth;
          piece(color, side * (1.06 + (panel + 0.5) * width), 2.123 + panel % 2 * 0.023,
            1.158, width - 0.039, 0.288, 0.048, painted('paper'));
        }
      }
    } else if (shop && !landmark) {
      const slats = Math.ceil(canopyWidth / 0.67);
      for (let index = 0; index < slats; index++) {
        const w = canopyWidth / slats;
        const u = (index + 0.5 - slats / 2) * w;
        const color = index % 2 ? cloth : 0xf2dbaf;
        piece(color, u, 2.42, 0.63, w + 0.004, 0.103, 1.22, painted('paper'), 0.22);
        piece(color, u, 2.24, 1.22, w + 0.004, 0.18, 0.062, painted('paper'));
      }
    } else {
      piece(roof, 0, 2.43, 0.56, canopyWidth, 0.14, 1.15, painted(workshop ? 'metal' : 'tiles'), 0.25);
      piece(charcoal, 0, 2.28, 1.11, canopyWidth + 0.06, 0.12, 0.13);
    }
    if (shop || workshop) {
      const boardWidth = Math.min(canopyWidth - 0.76, landmark ? 5 : 3.7);
      piece(trim, 0, 2.89, 0.094, boardWidth + 0.18, 0.69, 0.18);
      model.part('panel', 0xffffff, position(0, 2.89, 0.187), [boardWidth, 0.57, 1], [0, yaw, 0],
        false, signMaterial(sign, false));
      if (landmark || sign === 'tea' || sign === 'radio' || sign === 'flowers') {
        const u = span * 0.423;
        piece(charcoal, u, 4.9, 0.43, 0.087, 0.075, 0.86);
        piece(trim, u, 4.12, 0.75, 0.14, 1.49, 0.58);
        model.part('panel', 0xffffff, position(u + 0.078, 4.12, 0.75), [0.51, 1.36, 1],
          [0, yaw + Math.PI / 2, 0], false, signMaterial(sign, true));
        model.part('panel', 0xffffff, position(u - 0.078, 4.12, 0.75), [0.51, 1.36, 1],
          [0, yaw - Math.PI / 2, 0], false, signMaterial(sign, true));
      }
      if (shop) {
        for (const edge of [-1, 1]) {
          const point = position(edge * span * 0.409, 2, 0.85);
          if (curtains) paperLantern(model, ...point, cloth);
          else lantern(model, ...point, 0.74, bronze);
        }
      }
    }
    if (landmark || kind === 'house') {
      const deck = landmark ? 4.9 : 3.02;
      piece(cedar, 0, deck, 0.35, span * 0.62, 0.15, 0.72, siding);
      for (let rail = -3; rail <= 3; rail++) {
        piece(trim, rail * span * 0.097, deck + 0.32, 0.7, 0.063, 0.58, 0.069);
      }
      piece(charcoal, 0, deck + 0.63, 0.7, span * 0.62, 0.067, 0.098);
      for (const edge of [-1, 1]) {
        piece(cedar, edge * 0.224 * span, deck + 0.17, 0.44, 0.87, 0.19, 0.32, siding);
        shrub(model, ...position(edge * 0.224 * span, deck + 0.3, 0.44), [0.89, 0.36, 0.48], yaw, 'azure');
      }
    }
  }
}
