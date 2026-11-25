import { breadboardLayouts } from './breadboard';
import { createFaceCanvas, drawBreadboardFace } from './breadboard-face';
import { inventoryItems, itemLabel, partColors, type InventoryItem, type PartInventory } from './inventory';

export function mountInventoryPanel(dialog: HTMLDialogElement, inventory: PartInventory,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void) {
  const grid = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const filters = [...dialog.querySelectorAll<HTMLButtonElement>('.inventory-filters button')];
  let filter = 'all';

  const entries = inventoryItems.map(item => {
    const name = itemLabel(item);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item';
    button.dataset.kind = item.kind;
    if (item.kind === 'sensor') button.dataset.sensor = item.sensor;
    button.title = name;
    button.addEventListener('click', () => equip(item));

    const icon = document.createElement('span');
    icon.className = 'inventory-icon';
    icon.setAttribute('aria-hidden', 'true');
    if (item.kind === 'jumper' || item.kind === 'led') icon.style.setProperty('--part-color', partColors[item.color].hex);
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
    grid.append(button);
    return { item, name, button, count };
  });

  function render(): void {
    for (const { item, name, button, count } of entries) {
      button.hidden = filter !== 'all' && filter !== item.kind;
      button.setAttribute('aria-pressed', String(isSelected(item)));
      if (item.kind === 'supply' || item.kind === 'breadboard') continue;
      const quantity = inventory.count(item);
      count.textContent = String(quantity);
      button.setAttribute('aria-label', `${name}, ${quantity} in inventory`);
      button.classList.toggle('is-empty', quantity === 0);
    }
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
