import { createInventoryArt } from './inventory-art';
import { inventoryCategories, inventoryCategory } from './inventory-categories';
import { inventoryGroups, inventoryItems, itemLabel, type InventoryItem } from './inventory';
import { tr } from './locale';

export function mountInventoryPanel(dialog: HTMLDialogElement,
  isSelected: (item: InventoryItem) => boolean, equip: (item: InventoryItem) => void,
  isAvailable: (item: InventoryItem) => boolean, clearHand: () => void) {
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

  const entries = inventoryItems.map(item => {
    const name = itemLabel(item);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inventory-item';
    button.title = name;
    button.addEventListener('click', () => equip(item));

    const caption = document.createElement('span');
    caption.className = 'inventory-name';
    caption.textContent = name;
    const illustration = createInventoryArt(item);
    const picture = document.createElement('span');
    picture.className = 'inventory-picture';
    picture.append(illustration);
    button.append(picture, caption);
    return { item, name, button, illustration, category: inventoryCategory(item) };
  });

  function render(): void {
    let equippedName = tr('Empty hand', 'Mano vacía');
    let equippedArt: HTMLCanvasElement | undefined;
    for (const { item, name, button, illustration } of entries) {
      const selected = isSelected(item);
      button.disabled = !isAvailable(item);
      if (item.kind !== 'supply') button.setAttribute('aria-pressed', String(selected));
      if (selected && item.kind !== 'breadboard') {
        equippedName = name;
        equippedArt = illustration;
      }
    }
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
    const entriesInCategory = group ? entries.filter(entry => group.includes(entry.item))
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
  return { render, fitPage };
}
