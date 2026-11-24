import { cableColors, cableSlots, type CableInventory } from './inventory';

export function mountHotbar(bar: HTMLElement, inventory: CableInventory): void {
  const slots = cableSlots.map((color, index) => {
    const item = cableColors[color];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hotbar-slot';
    button.title = `${item.name} jumper · ${index + 1}`;
    button.setAttribute('aria-keyshortcuts', String(index + 1));
    button.addEventListener('click', () => inventory.select(index));

    const shortcut = document.createElement('kbd');
    shortcut.className = 'hotbar-key';
    shortcut.textContent = String(index + 1);
    const icon = document.createElement('span');
    icon.className = 'hotbar-cable';
    icon.style.setProperty('--cable-color', item.hex);
    const count = document.createElement('span');
    count.className = 'hotbar-count';
    button.append(shortcut, icon, count);
    bar.append(button);
    return { button, count, color };
  });

  inventory.onChange(() => {
    for (const { button, count, color } of slots) {
      const quantity = inventory.count(color);
      count.textContent = String(quantity);
      button.setAttribute('aria-pressed', String(inventory.selectedColor === color));
      button.setAttribute('aria-label', `${cableColors[color].name} jumper, ${quantity} in inventory`);
      button.classList.toggle('is-empty', quantity === 0);
    }
  });
}

export function bindHotbarWheel(target: HTMLElement, inventory: CableInventory): void {
  target.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    inventory.cycle(event.deltaY);
  }, { passive: false });
}
