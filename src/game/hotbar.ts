import { colorSlots, partColors, partNames, type PartInventory } from './inventory';

export function mountHotbar(bar: HTMLElement, inventory: PartInventory): void {
  const slots = colorSlots.map((color, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hotbar-slot';
    button.setAttribute('aria-keyshortcuts', String(index + 1));
    button.addEventListener('click', () => inventory.select(index));

    const shortcut = document.createElement('kbd');
    shortcut.className = 'hotbar-key';
    shortcut.textContent = String(index + 1);
    const icon = document.createElement('span');
    icon.className = 'hotbar-part';
    icon.style.setProperty('--part-color', partColors[color].hex);
    const count = document.createElement('span');
    count.className = 'hotbar-count';
    button.append(shortcut, icon, count);
    bar.append(button);
    return { button, count, color };
  });

  inventory.onChange(() => {
    const kind = inventory.selectedKind;
    bar.dataset.kind = kind;
    bar.setAttribute('aria-label', kind === 'led' ? 'LED inventory' : 'Jumper inventory');
    slots.forEach(({ button, count, color }, index) => {
      const quantity = inventory.count(kind, color);
      const name = `${partColors[color].name} ${partNames[kind]}`;
      count.textContent = String(quantity);
      button.title = `${name} · ${index + 1}`;
      button.setAttribute('aria-pressed', String(inventory.selectedColor === color));
      button.setAttribute('aria-label', `${name}, ${quantity} in inventory`);
      button.classList.toggle('is-empty', quantity === 0);
    });
  });
}

export function bindHotbarWheel(target: HTMLElement, inventory: PartInventory): void {
  target.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    inventory.cycle(event.deltaY);
  }, { passive: false });
}
