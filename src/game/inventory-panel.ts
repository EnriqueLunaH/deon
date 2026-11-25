import { createInventoryArt } from './inventory-art';
import { createCategoryMark, inventoryCategories, inventoryCategory } from './inventory-categories';
import { inventoryItems, inventoryPacks, itemLabel, type InventoryItem, type PartInventory } from './inventory';

interface Tray {
  section: HTMLElement;
  title: HTMLHeadingElement;
  items: HTMLDivElement;
  button: HTMLButtonElement;
}

export function mountInventoryPanel(dialog: HTMLDialogElement, inventory: PartInventory,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void) {
  const grid = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const index = dialog.querySelector<HTMLElement>('.inventory-index')!;
  const equipped = dialog.querySelector<HTMLOutputElement>('#inventory-equipped-name')!;
  const trays = new Map(inventoryCategories.map(category => {
    const section = document.createElement('section');
    section.className = 'inventory-tray';
    section.id = `inventory-${category.id}`;
    section.dataset.tone = category.tone;
    const title = document.createElement('h3');
    title.id = `${section.id}-title`;
    title.tabIndex = -1;
    title.textContent = category.title;
    section.setAttribute('aria-labelledby', title.id);
    const items = document.createElement('div');
    items.className = 'inventory-grid';
    section.append(title, items);
    grid.append(section);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-tab';
    button.dataset.tone = category.tone;
    button.setAttribute('aria-controls', section.id);
    const label = document.createElement('span');
    label.textContent = category.label;
    button.append(createCategoryMark(category.id), label);
    index.append(button);
    return [category.id, { section, title, items, button }];
  }));
  const packs = new Map(inventoryPacks.map(pack => {
    const section = document.createElement('section');
    section.className = 'inventory-pack';
    const title = document.createElement('h4');
    title.textContent = pack.name;
    const items = document.createElement('div');
    items.className = 'inventory-grid';
    section.append(title, items);
    return [pack, { section, items }];
  }));

  const entries = inventoryItems.map(item => {
    const name = itemLabel(item);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item';
    button.title = name;
    button.addEventListener('click', () => equip(item));

    const count = document.createElement('span');
    count.className = 'inventory-count';
    count.setAttribute('aria-hidden', 'true');
    const caption = document.createElement('span');
    caption.className = 'inventory-name';
    caption.textContent = name;
    button.append(createInventoryArt(item), count, caption);
    const tray = trays.get(inventoryCategory(item))!;
    const definition = inventoryPacks.find(pack => pack.includes(item));
    const pack = definition && packs.get(definition);
    if (pack && !pack.section.parentElement) tray.items.append(pack.section);
    (pack?.items ?? tray.items).append(button);
    return { item, name, button, count };
  });

  function render(): void {
    let equippedName = 'Choose a part';
    for (const { item, name, button, count } of entries) {
      const selected = isSelected(item);
      button.setAttribute('aria-pressed', String(selected));
      if (selected && item.kind !== 'breadboard') equippedName = name;
      if (item.kind === 'supply' || item.kind === 'breadboard') continue;
      const quantity = inventory.count(item);
      count.textContent = `×${quantity}`;
      button.setAttribute('aria-label', `${name}, ${quantity} in inventory`);
      button.classList.toggle('is-empty', quantity === 0);
    }
    if (equipped.value !== equippedName) equipped.value = equippedName;
  }

  let current: Tray | undefined;
  function setCurrent(tray: Tray): void {
    if (tray === current) return;
    current?.button.removeAttribute('aria-current');
    current = tray;
    tray.button.setAttribute('aria-current', 'location');
    if (!dialog.open) return;
    const marker = tray.button.getBoundingClientRect();
    const rail = index.getBoundingClientRect();
    if (marker.top < rail.top) index.scrollTop -= rail.top - marker.top;
    else if (marker.bottom > rail.bottom) index.scrollTop += marker.bottom - rail.bottom;
  }

  const first = trays.get('breadboard')!;
  const gridInset = () => grid.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(grid).paddingTop);
  function syncCurrent(): void {
    if (!dialog.open) return;
    const guide = gridInset() + 2;
    let visible = first;
    for (const tray of trays.values()) {
      if (tray.section.getBoundingClientRect().top > guide) break;
      visible = tray;
    }
    setCurrent(visible);
  }

  setCurrent(first);
  for (const tray of trays.values()) {
    tray.button.addEventListener('click', event => {
      grid.scrollTop += tray.section.getBoundingClientRect().top - gridInset();
      setCurrent(tray);
      if (event.detail === 0) tray.title.focus({ preventScroll: true });
    });
  }
  grid.addEventListener('scroll', syncCurrent, { passive: true });
  new ResizeObserver(syncCurrent).observe(grid);
  dialog.querySelector('#close-inventory')!.addEventListener('click', () => dialog.close());
  inventory.onChange(render);
  return { render };
}
