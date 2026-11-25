import { createInventoryArt } from './inventory-art';
import { inventoryItems, inventoryPacks, itemLabel, type InventoryItem, type PartInventory } from './inventory';

const categories: Partial<Record<InventoryItem['kind'], string>> = {
  'rgb-led': 'led', switch: 'pushbutton', regulator: 'ic', timer: 'ic', 'op-amp': 'ic',
  battery: 'supply', lamp: 'load', motor: 'load', buzzer: 'load',
};

export function mountInventoryPanel(dialog: HTMLDialogElement, inventory: PartInventory,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void) {
  const grid = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const equipped = dialog.querySelector<HTMLOutputElement>('#inventory-equipped-name')!;
  const filters = [...dialog.querySelectorAll<HTMLButtonElement>('.inventory-filters button')];
  let filter = 'all';
  const trays = new Map(filters.filter(button => button.dataset.filter !== 'all').map(button => {
    const section = document.createElement('section');
    section.className = 'inventory-tray';
    const title = document.createElement('h3');
    title.textContent = button.textContent;
    const items = document.createElement('div');
    items.className = 'inventory-grid';
    section.append(title, items);
    grid.append(section);
    return [button.dataset.filter!, { section, title, items }];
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
    const tray = trays.get(categories[item.kind] ?? item.kind)!;
    const definition = inventoryPacks.find(pack => pack.includes(item));
    const pack = definition && packs.get(definition);
    if (pack && !pack.section.parentElement) tray.items.append(pack.section);
    (pack?.items ?? tray.items).append(button);
    return { item, name, button, count };
  });

  function render(): void {
    let equippedName = 'Choose a part';
    for (const [category, { section, title }] of trays) {
      section.hidden = filter !== 'all' && filter !== category;
      title.hidden = filter !== 'all';
    }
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

  for (const button of filters) {
    button.addEventListener('click', () => {
      filter = button.dataset.filter!;
      for (const option of filters) option.setAttribute('aria-pressed', String(option === button));
      grid.scrollTop = 0;
      render();
    });
  }
  dialog.querySelector('#close-inventory')!.addEventListener('click', () => dialog.close());
  inventory.onChange(render);
  return { render };
}
