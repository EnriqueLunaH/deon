import { breadboardLayouts } from './breadboard';
import { createFaceCanvas, drawBreadboardFace } from './breadboard-face';
import { inventoryItems, inventoryPacks, itemLabel, partColors, type InventoryItem, type PartInventory } from './inventory';

const categories: Partial<Record<InventoryItem['kind'], string>> = {
  'rgb-led': 'led', switch: 'pushbutton', regulator: 'ic', timer: 'ic', 'op-amp': 'ic',
  battery: 'supply', lamp: 'load', motor: 'load', buzzer: 'load',
};

export function mountInventoryPanel(dialog: HTMLDialogElement, inventory: PartInventory,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void) {
  const grid = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const filters = [...dialog.querySelectorAll<HTMLButtonElement>('.inventory-filters button')];
  let filter = 'all';
  const sections = inventoryPacks.map(pack => {
    const section = document.createElement('section');
    section.className = 'inventory-pack';
    const title = document.createElement('h3');
    title.textContent = pack.name;
    const items = document.createElement('div');
    items.className = 'inventory-grid';
    section.append(title, items);
    return { ...pack, section, items };
  });

  const entries = inventoryItems.map(item => {
    const name = itemLabel(item);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item';
    button.dataset.kind = item.kind;
    if (item.kind === 'sensor') button.dataset.sensor = item.sensor;
    if (item.kind === 'capacitor' && item.kit) button.dataset.dielectric = item.kit;
    button.title = name;
    button.addEventListener('click', () => equip(item));

    const icon = document.createElement('span');
    icon.className = 'inventory-icon';
    icon.setAttribute('aria-hidden', 'true');
    if (item.kind === 'jumper' || item.kind === 'led') icon.style.setProperty('--part-color', partColors[item.color].hex);
    if (item.kind === 'timer') icon.textContent = '555';
    if (item.kind === 'op-amp') icon.textContent = '358';
    if (item.kind === 'regulator') icon.textContent = '7805';
    if (item.kind === 'battery') icon.textContent = item.pack === '9v' ? '9 V' : '2 AA';
    if (item.kind === 'breadboard') {
      const layout = breadboardLayouts[item.model];
      const preview = createFaceCanvas();
      preview.width = layout.face.width;
      preview.height = layout.face.height;
      preview.style.width = `${layout.face.width / 320}rem`;
      drawBreadboardFace(preview.getContext('2d')!, layout);
      icon.append(preview);
    }
    const count = document.createElement('span');
    count.className = 'inventory-count';
    count.setAttribute('aria-hidden', 'true');
    const caption = document.createElement('span');
    caption.className = 'inventory-name';
    caption.textContent = name;
    button.append(icon, count, caption);
    const pack = sections.find(section => section.includes(item));
    if (pack && !pack.section.parentElement) grid.append(pack.section);
    (pack?.items ?? grid).append(button);
    return { item, name, button, count };
  });

  function render(): void {
    for (const { item, name, button, count } of entries) {
      button.hidden = filter !== 'all' && filter !== (categories[item.kind] ?? item.kind);
      button.setAttribute('aria-pressed', String(isSelected(item)));
      if (item.kind === 'supply' || item.kind === 'breadboard') continue;
      const quantity = inventory.count(item);
      count.textContent = String(quantity);
      button.setAttribute('aria-label', `${name}, ${quantity} in inventory`);
      button.classList.toggle('is-empty', quantity === 0);
    }
    for (const { section, items } of sections) section.hidden = !items.querySelector('button:not([hidden])');
  }

  for (const button of filters) {
    button.addEventListener('click', () => {
      filter = button.dataset.filter!;
      for (const option of filters) option.setAttribute('aria-pressed', String(option === button));
      render();
    });
  }
  dialog.querySelector('#close-inventory')!.addEventListener('click', () => dialog.close());
  inventory.onChange(render);
  return { render };
}
