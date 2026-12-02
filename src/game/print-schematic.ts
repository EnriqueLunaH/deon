import type { Breadboard } from './breadboard';
import { legendEntries, renderSchematic, type SchematicInfo } from './image-export';
import { tr } from './locale';
import type { SupplySettings } from './power-supply';

const printStyle = `
@media screen { #print-sheet { display: none; } }
@media print {
  body > :not(#print-sheet) { display: none !important; }
  #print-sheet { display: block; color: #000; font: 12pt system-ui, sans-serif; }
  #print-sheet img { width: 100%; height: auto; }
  #print-sheet ol { columns: 2; }
}`;

export function buildPrintSheet(board: Breadboard, settings: SupplySettings, info: SchematicInfo): HTMLElement {
  const sheet = document.createElement('section');
  sheet.id = 'print-sheet';
  const title = document.createElement('h1');
  title.textContent = info.title;
  const image = document.createElement('img');
  image.alt = tr(`Breadboard schematic of ${info.title}`, `Esquema de la protoboard de ${info.title}`);
  image.src = renderSchematic(board, settings, info).toDataURL('image/png');
  const heading = document.createElement('h2');
  heading.textContent = tr('Component legend', 'Leyenda de componentes');
  const legend = document.createElement('ol');
  for (const line of legendEntries(board)) {
    const item = document.createElement('li');
    item.textContent = line.replace(/^\d+\.\s*/, '');
    legend.append(item);
  }
  sheet.append(title, image, heading, legend);
  if (info.notes) {
    const notes = document.createElement('p');
    notes.textContent = info.notes;
    sheet.append(notes);
  }
  return sheet;
}

export function printSchematic(board: Breadboard, settings: SupplySettings, info: SchematicInfo): void {
  document.querySelector('#print-sheet')?.remove();
  let style = document.querySelector<HTMLStyleElement>('#print-style');
  if (!style) {
    style = document.createElement('style');
    style.id = 'print-style';
    style.textContent = printStyle;
    document.head.append(style);
  }
  const sheet = buildPrintSheet(board, settings, info);
  document.body.append(sheet);
  window.addEventListener('afterprint', () => sheet.remove(), { once: true });
  window.print();
}
