import { getIcon, type IconName } from './icon-library';

export type Priority = 'polite' | 'assertive';

const stack: HTMLDialogElement[] = [];

// Opens an app dialog as modal and remembers the order, so floating elements
// can follow the topmost dialog (content outside a modal dialog is inert).
export function openAppDialog(dialog: HTMLDialogElement, focus?: HTMLElement | null): void {
  if (!dialog.open) dialog.showModal();
  const index = stack.indexOf(dialog);
  if (index >= 0) stack.splice(index, 1);
  stack.push(dialog);
  (focus ?? dialog.querySelector<HTMLElement>('[autofocus], input, select, button:not([data-close])'))?.focus({ preventScroll: true });
}

export function isAppDialogOpen(): boolean {
  return stack.some(dialog => dialog.open);
}

export function mountAppDialog(dialog: HTMLDialogElement, onClose?: () => void): void {
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-close]')) button.addEventListener('click', () => dialog.close());
  // Clicking the backdrop closes the dialog, like Escape.
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
  dialog.addEventListener('close', () => {
    const index = stack.indexOf(dialog);
    if (index >= 0) stack.splice(index, 1);
    onClose?.();
  });
}

export function topHost(fallback: HTMLElement): HTMLElement {
  for (let index = stack.length - 1; index >= 0; index--) if (stack[index].open) return stack[index];
  const bench = document.querySelector<HTMLDialogElement>('#breadboard-panel');
  if (bench?.open) return bench;
  const inventory = document.querySelector<HTMLDialogElement>('#inventory-panel');
  if (inventory?.open && inventory.matches(':modal')) return inventory;
  return fallback;
}

export function followTopLayer(element: HTMLElement, fallback: HTMLElement): void {
  const host = topHost(fallback);
  if (element.parentElement !== host) host.append(element);
}

let polite: HTMLElement | undefined;
let assertive: HTMLElement | undefined;

export function mountAnnouncer(root: HTMLElement): void {
  polite = root.querySelector<HTMLElement>('#announcer-polite') ?? undefined;
  assertive = root.querySelector<HTMLElement>('#announcer-assertive') ?? undefined;
}

export function announce(text: string, priority: Priority = 'polite'): void {
  const region = priority === 'assertive' ? assertive : polite;
  if (!region) return;
  // Clearing first makes screen readers repeat identical messages.
  region.textContent = '';
  queueMicrotask(() => { region.textContent = text; });
}

export function fillIcons(root: ParentNode): void {
  for (const slot of root.querySelectorAll<HTMLElement>('[data-icon]')) {
    if (!slot.firstElementChild) slot.innerHTML = getIcon(slot.dataset.icon as IconName);
  }
}

export function buttonsWithoutName(root: ParentNode): HTMLButtonElement[] {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].filter(button =>
    !button.getAttribute('aria-label')?.trim() && !button.textContent?.trim() && !button.hasAttribute('aria-labelledby'));
}
