import { contactLabel, partContacts, type Breadboard } from './breadboard';
import { drawBreadboardFace, drawBreadboardParts } from './breadboard-face';
import { itemLabel } from './inventory';
import { tr } from './locale';
import { readSupply, type SupplySettings } from './power-supply';

export const schematicSize = { width: 1200, height: 800 } as const;

export interface SchematicInfo {
  title: string;
  notes?: string;
}

export function legendEntries(board: Breadboard): string[] {
  return board.parts.map((part, index) =>
    `${index + 1}. ${itemLabel(part)} · ${partContacts(part).map(contactLabel).join(' – ')}`);
}

// Draws the board face, parts, labels and supply state on a 1200 × 800 canvas.
export function renderSchematic(board: Breadboard, settings: SupplySettings, info: SchematicInfo,
  canvas: HTMLCanvasElement = document.createElement('canvas')): HTMLCanvasElement {
  canvas.width = schematicSize.width;
  canvas.height = schematicSize.height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f7f8f1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const face = document.createElement('canvas');
  face.width = board.layout.face.width;
  face.height = board.layout.face.height;
  const faceContext = face.getContext('2d')!;
  const power = readSupply(board, settings);
  drawBreadboardFace(faceContext, board.layout);
  drawBreadboardParts(faceContext, board, power, undefined, { voltages: true });

  const margin = 40;
  ctx.fillStyle = '#203934';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(info.title, margin, 62);
  ctx.font = '400 18px system-ui, sans-serif';
  const status = settings.enabled
    ? tr(`Supply ${power.voltage.toFixed(2)} V · ${power.current.toFixed(1)} mA · ${power.mode}`, `Fuente ${power.voltage.toFixed(2)} V · ${power.current.toFixed(1)} mA · ${power.mode}`)
    : tr(`Supply off · set to ${settings.voltage.toFixed(1)} V`, `Fuente apagada · ajustada a ${settings.voltage.toFixed(1)} V`);
  ctx.fillStyle = settings.enabled ? '#2d6a37' : '#7d5200';
  ctx.fillText(status, margin, 92);

  const area = { x: margin, y: 112, width: canvas.width - 2 * margin, height: 420 };
  const scale = Math.min(area.width / face.width, area.height / face.height);
  const width = face.width * scale;
  const height = face.height * scale;
  ctx.drawImage(face, area.x + (area.width - width) / 2, area.y + (area.height - height) / 2, width, height);

  ctx.fillStyle = '#203934';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(tr('Components', 'Componentes'), margin, 566);
  ctx.font = '400 15px system-ui, sans-serif';
  const legend = legendEntries(board);
  const columns = 2;
  const perColumn = Math.ceil(legend.length / columns) || 1;
  legend.slice(0, 18).forEach((line, index) => {
    const column = Math.floor(index / Math.min(perColumn, 9));
    const row = index % Math.min(perColumn, 9);
    ctx.fillText(line, margin + column * 560, 592 + row * 20, 540);
  });
  if (info.notes) {
    ctx.font = 'italic 15px system-ui, sans-serif';
    ctx.fillStyle = '#46605a';
    ctx.fillText(info.notes, margin, canvas.height - 24, canvas.width - 2 * margin);
  }
  return canvas;
}

export function schematicPng(board: Breadboard, settings: SupplySettings, info: SchematicInfo): Promise<Blob> {
  const canvas = renderSchematic(board, settings, info);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
}
