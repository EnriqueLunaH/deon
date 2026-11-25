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
  const ledger = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const directory = dialog.querySelector<HTMLDetailsElement>('.inventory-directory')!;
  const directoryToggle = directory.querySelector<HTMLElement>('summary')!;
  const categoryLabel = dialog.querySelector<HTMLElement>('#inventory-current-category')!;
  const index = dialog.querySelector<HTMLElement>('.inventory-index')!;
  const equipped = dialog.querySelector<HTMLOutputElement>('#inventory-equipped-name')!;
  const handArt = dialog.querySelector<HTMLCanvasElement>('.inventory-hand-art')!;
  const handContext = handArt.getContext('2d')!;
  const trays = new Map(inventoryCategories.map(category => {
    const section = document.createElement('section');
    section.className = 'inventory-section';
    section.id = `inventory-${category.id}`;
    section.dataset.tone = category.tone;
    const title = document.createElement('h3');
    title.id = `${section.id}-title`;
    title.tabIndex = -1;
    title.textContent = category.title;
    section.setAttribute('aria-labelledby', title.id);
    const items = document.createElement('div');
    items.className = 'inventory-rows';
    section.append(title, items);
    ledger.append(section);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-jump';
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
    items.className = 'inventory-rows';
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
    const illustration = createInventoryArt(item);
    const picture = document.createElement('span');
    picture.className = 'inventory-picture';
    picture.append(illustration);
    button.append(picture, caption, count);
    const tray = trays.get(inventoryCategory(item))!;
    const definition = inventoryPacks.find(pack => pack.includes(item));
    const pack = definition && packs.get(definition);
    if (pack && !pack.section.parentElement) tray.items.append(pack.section);
    (pack?.items ?? tray.items).append(button);
    return { item, name, button, count, illustration };
  });

  function render(): void {
    let equippedName = 'Choose a part';
    let equippedArt: HTMLCanvasElement | undefined;
    for (const { item, name, button, count, illustration } of entries) {
      const selected = isSelected(item);
      button.setAttribute('aria-pressed', String(selected));
      if (selected && item.kind !== 'breadboard') {
        equippedName = name;
        equippedArt = illustration;
      }
      if (item.kind === 'supply' || item.kind === 'breadboard') continue;
      const quantity = inventory.count(item);
      count.textContent = `×${quantity}`;
      button.setAttribute('aria-label', `${name}, ${quantity} in inventory`);
      button.classList.toggle('is-empty', quantity === 0);
    }
    if (equipped.value !== equippedName) {
      equipped.value = equippedName;
      handArt.hidden = !equippedArt;
      handContext.clearRect(0, 0, handArt.width, handArt.height);
      if (equippedArt) handContext.drawImage(equippedArt, 0, 0, handArt.width, handArt.height);
    }
  }

  let current: Tray | undefined;
  function setCurrent(tray: Tray): void {
    if (tray === current) return;
    current?.button.removeAttribute('aria-current');
    current = tray;
    tray.button.setAttribute('aria-current', 'location');
    categoryLabel.textContent = tray.title.textContent;
    directory.dataset.tone = tray.section.dataset.tone;
  }

  const first = trays.get('breadboard')!;
  const guidePosition = () => ledger.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(ledger).paddingTop);
  function syncCurrent(): void {
    if (!dialog.open) return;
    const guide = guidePosition() + 2;
    let visible = first;
    for (const tray of trays.values()) {
      if (tray.section.getBoundingClientRect().top > guide) break;
      visible = tray;
    }
    setCurrent(visible);
  }

  function closeDirectory(restoreFocus = false): boolean {
    if (!directory.open) return false;
    directory.open = false;
    if (restoreFocus) directoryToggle.focus({ preventScroll: true });
    return true;
  }

  setCurrent(first);
  for (const tray of trays.values()) {
    tray.button.addEventListener('click', event => {
      ledger.scrollTop += tray.section.getBoundingClientRect().top - guidePosition();
      setCurrent(tray);
      closeDirectory(event.detail !== 0);
      if (event.detail === 0) tray.title.focus({ preventScroll: true });
    });
  }
  dialog.addEventListener('pointerdown', event => {
    if (event.target instanceof Node && !directory.contains(event.target)) closeDirectory();
  });
  dialog.addEventListener('close', () => { if (!dialog.open) closeDirectory(); });
  ledger.addEventListener('scroll', syncCurrent, { passive: true });
  new ResizeObserver(syncCurrent).observe(ledger);
  inventory.onChange(render);
  return { render, closeDirectory };
}
