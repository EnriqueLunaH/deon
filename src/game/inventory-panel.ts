import { benchName, type BenchEquipment } from './bench-layout';
import { createInventoryArt } from './inventory-art';
import { inventoryCategories, inventoryCategory } from './inventory-categories';
import { inventoryGroups, inventoryItems, itemLabel, type InventoryItem } from './inventory';
import { tr } from './locale';

export function mountInventoryPanel(dialog: HTMLDialogElement,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void,
  isAvailable: (item: InventoryItem) => boolean, clearHand: () => void, stored: {
    equipment: readonly BenchEquipment[];
    equip: (entry: BenchEquipment) => void;
    selected: (entry: BenchEquipment) => boolean;
    available: () => boolean;
  }) {
  const ledger = dialog.querySelector<HTMLElement>('#inventory-items')!;
  const category = dialog.querySelector<HTMLSelectElement>('#inventory-category')!;
  const previous = dialog.querySelector<HTMLButtonElement>('#inventory-previous')!;
  const next = dialog.querySelector<HTMLButtonElement>('#inventory-next')!;
  const page = dialog.querySelector<HTMLOutputElement>('#inventory-page')!;
  const equipped = dialog.querySelector<HTMLOutputElement>('#inventory-equipped-name')!;
  const clearButton = dialog.querySelector<HTMLButtonElement>('#inventory-clear-hand')!;
  const handArt = dialog.querySelector<HTMLCanvasElement>('.inventory-hand-art')!;
  const handContext = handArt.getContext('2d')!;
  for (const { id, title, esTitle } of inventoryCategories) {
    category.add(new Option(tr(title, esTitle), id));
    if (id === 'capacitor') {
      for (const group of inventoryGroups) category.add(new Option(tr(group.name, group.es), group.id));
    }
  }

  const storedOption = new Option(tr('Stored equipment', 'Guardados'), 'stored');
  category.add(storedOption);

  function createEntry(item: InventoryItem, name: string, select: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item';
    button.title = name;
    button.addEventListener('click', select);

    const caption = document.createElement('span');
    caption.className = 'inventory-name';
    caption.textContent = name;
    const illustration = createInventoryArt(item);
    const picture = document.createElement('span');
    picture.className = 'inventory-picture';
    picture.append(illustration);
    button.append(picture, caption);
    return { item, name, button, illustration, category: inventoryCategory(item) };
  }

  const entries = inventoryItems.map(item => createEntry(item, itemLabel(item), () => equip(item)));
  const storedEntries = new Map<BenchEquipment, ReturnType<typeof createEntry>>();

  function render(): void {
    let equippedName = tr('Empty hand', 'Mano vacía');
    let equippedArt: HTMLCanvasElement | undefined;
    storedOption.disabled = stored.equipment.length === 0;
    if (storedOption.disabled && category.value === 'stored') {
      category.value = 'breadboard';
      firstItem = 0;
    }
    for (const entry of storedEntries.keys()) if (!stored.equipment.includes(entry)) storedEntries.delete(entry);
    for (const entry of stored.equipment) {
      if (!storedEntries.has(entry)) storedEntries.set(entry, createEntry(entry.item, benchName(entry), () => stored.equip(entry)));
    }
    function update({ name, button, illustration }: ReturnType<typeof createEntry>, selected: boolean, available: boolean) {
      button.disabled = !available;
      button.setAttribute('aria-pressed', String(selected));
      if (selected) {
        equippedName = name;
        equippedArt = illustration;
      }
    }
    for (const entry of entries) update(entry, isSelected(entry.item), isAvailable(entry.item));
    for (const [entry, tile] of storedEntries) update(tile, stored.selected(entry), stored.available());
    showPage();
    clearButton.hidden = !equippedArt;
    if (equipped.value === equippedName) return;
    equipped.value = equippedName;
    equipped.title = equippedName;
    handArt.hidden = !equippedArt;
    handContext.clearRect(0, 0, handArt.width, handArt.height);
    if (equippedArt) handContext.drawImage(equippedArt, 0, 0, handArt.width, handArt.height);
  }

  let firstItem = 0;
  let pageSize = 1;
  let visibleButtons: HTMLButtonElement[] = [];

  function showPage(): void {
    const group = inventoryGroups.find(entry => entry.id === category.value);
    const entriesInCategory = category.value === 'stored' ? [...storedEntries.values()]
      : group ? entries.filter(entry => group.includes(entry.item))
      : entries.filter(entry => entry.category === category.value);
    const pageCount = Math.max(1, Math.ceil(entriesInCategory.length / pageSize));
    const currentPage = Math.min(pageCount - 1, Math.floor(firstItem / pageSize));
    firstItem = currentPage * pageSize;
    const buttons = entriesInCategory.slice(firstItem, firstItem + pageSize).map(entry => entry.button);
    const focused = document.activeElement;
    if (buttons.length !== visibleButtons.length || buttons.some((button, index) => button !== visibleButtons[index])) {
      ledger.replaceChildren(...buttons);
      visibleButtons = buttons;
      if (focused instanceof HTMLButtonElement && buttons.includes(focused)) focused.focus({ preventScroll: true });
    }
    previous.disabled = currentPage === 0;
    next.disabled = currentPage === pageCount - 1;
    if (focused === previous && previous.disabled && !next.disabled) next.focus();
    if (focused === next && next.disabled && !previous.disabled) previous.focus();
    page.value = `${currentPage + 1} / ${pageCount}`;
  }

  function fitPage(): void {
    if (!dialog.open || ledger.clientHeight === 0) return;
    const style = getComputedStyle(ledger);
    const gap = Number.parseFloat(style.rowGap);
    const height = ledger.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
    const rows = Math.max(1, Math.floor((height + gap) / (Number.parseFloat(style.gridAutoRows) + gap)));
    pageSize = rows * Number.parseInt(style.getPropertyValue('--inventory-columns'), 10);
    showPage();
  }

  category.addEventListener('change', () => {
    firstItem = 0;
    showPage();
  });
  clearButton.addEventListener('click', () => {
    clearHand();
    category.focus({ preventScroll: true });
  });
  previous.addEventListener('click', () => {
    firstItem = Math.max(0, firstItem - pageSize);
    showPage();
  });
  next.addEventListener('click', () => {
    firstItem += pageSize;
    showPage();
  });
  new ResizeObserver(fitPage).observe(ledger);
  render();
  showPage();
  return { render, fitPage, showStored() {
    category.value = 'stored';
    firstItem = 0;
    render();
  } };
}
