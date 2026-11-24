import { colorSlots, partColors, partNames, type InventoryItem, type PartInventory } from './inventory';

const items: readonly InventoryItem[] = [
  ...colorSlots.map(color => ({ kind: 'jumper' as const, color })),
  ...colorSlots.map(color => ({ kind: 'led' as const, color })),
  { kind: 'supply' },
];

export function mountInventoryPanel(dialog: HTMLDialogElement, inventory: PartInventory,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void) {
  const grid = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const filters = [...dialog.querySelectorAll<HTMLButtonElement>('.inventory-filters button')];
  let filter = 'all';

  const entries = items.map(item => {
    const name = item.kind === 'supply' ? 'Power supply' : `${partColors[item.color].name} ${partNames[item.kind]}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item';
    button.dataset.kind = item.kind;
    button.title = name;
    button.addEventListener('click', () => equip(item));

    const icon = document.createElement('span');
    icon.className = 'inventory-icon';
    icon.setAttribute('aria-hidden', 'true');
    if (item.kind !== 'supply') icon.style.setProperty('--part-color', partColors[item.color].hex);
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
      if (item.kind === 'supply') continue;
      const quantity = inventory.count(item.kind, item.color);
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
