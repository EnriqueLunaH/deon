import { arrow, autoUpdate, computePosition, flip, hide, offset, shift } from '@floating-ui/dom';

interface ContactHint {
  name: string;
  detail: string;
  occupant?: string;
}

export function mountContactTooltip(dialog: HTMLDialogElement, grid: HTMLElement,
  describe: (button: HTMLButtonElement) => ContactHint | undefined, isMovingTerminal: () => boolean) {
  const tooltip = dialog.querySelector<HTMLElement>('#contact-tooltip')!;
  const name = tooltip.querySelector<HTMLElement>('.contact-tooltip-name')!;
  const detail = tooltip.querySelector<HTMLElement>('.contact-tooltip-detail')!;
  const occupant = tooltip.querySelector<HTMLElement>('.contact-tooltip-occupant')!;
  const tip = tooltip.querySelector<HTMLElement>('.contact-tooltip-arrow')!;
  const edges = { boundary: dialog, padding: 10 };
  const middleware = [offset(8), flip(edges), shift(edges), arrow({ element: tip, padding: 8 }), hide()];
  let anchor: HTMLButtonElement | undefined;
  let timer: number | undefined;
  let stopPositioning: (() => void) | undefined;
  let positionRequest = 0;

  function dismiss(): void {
    positionRequest++;
    window.clearTimeout(timer);
    stopPositioning?.();
    stopPositioning = undefined;
    anchor?.removeAttribute('aria-describedby');
    anchor = undefined;
    tooltip.hidden = true;
  }

  function refresh(): void {
    if (!anchor || tooltip.hidden) return;
    const hint = describe(anchor);
    if (!hint) {
      dismiss();
      return;
    }
    name.textContent = hint.name;
    detail.textContent = hint.detail;
    occupant.textContent = hint.occupant ?? '';
    occupant.hidden = !hint.occupant;
  }

  function reveal(button: HTMLButtonElement): void {
    if (!dialog.open || !button.isConnected || isMovingTerminal()) {
      dismiss();
      return;
    }
    tooltip.style.visibility = 'hidden';
    tooltip.hidden = false;
    refresh();
    if (tooltip.hidden) return;
    button.setAttribute('aria-describedby', tooltip.id);
    stopPositioning = autoUpdate(button, tooltip, async () => {
      const request = ++positionRequest;
      const position = await computePosition(button, tooltip, { placement: 'top', strategy: 'fixed', middleware });
      if (request !== positionRequest) return;
      tooltip.style.left = `${position.x}px`;
      tooltip.style.top = `${position.y}px`;
      tooltip.style.visibility = position.middlewareData.hide?.referenceHidden ? 'hidden' : 'visible';
      tooltip.dataset.placement = position.placement;
      tooltip.style.setProperty('--tooltip-arrow-x', `${position.middlewareData.arrow?.x ?? 0}px`);
    });
  }

  function show(button: HTMLButtonElement, delay = 0): void {
    if (isMovingTerminal()) return;
    if (anchor === button && !tooltip.hidden) {
      window.clearTimeout(timer);
      return;
    }
    dismiss();
    anchor = button;
    if (delay) timer = window.setTimeout(() => reveal(button), delay);
    else reveal(button);
  }

  function contactButton(target: EventTarget | null): HTMLButtonElement | undefined {
    if (target instanceof HTMLButtonElement && target.classList.contains('breadboard-contact')) return target;
  }

  function leave(): void {
    window.clearTimeout(timer);
    if (tooltip.hidden) dismiss();
    else if (!anchor?.matches(':focus-visible')) timer = window.setTimeout(dismiss, 180);
  }

  grid.addEventListener('pointerover', event => {
    const button = contactButton(event.target);
    if (button && event.pointerType !== 'touch' && event.buttons === 0) show(button, 220);
  });
  grid.addEventListener('pointerout', event => {
    if (anchor && event.target === anchor && event.pointerType !== 'touch') leave();
  });
  tooltip.addEventListener('pointerenter', () => window.clearTimeout(timer));
  tooltip.addEventListener('pointerleave', event => {
    if (event.relatedTarget !== anchor) leave();
  });
  grid.addEventListener('focusin', event => {
    const button = contactButton(event.target);
    if (button?.matches(':focus-visible')) show(button);
  });
  grid.addEventListener('focusout', event => {
    if (anchor && event.target === anchor && !anchor.matches(':hover') && !tooltip.matches(':hover')) dismiss();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || tooltip.hidden || tooltip.style.visibility !== 'visible') return;
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  }, { capture: true });
  dialog.addEventListener('pointerdown', dismiss, { capture: true });
  dialog.addEventListener('close', dismiss);
  window.addEventListener('blur', dismiss);

  return { dismiss, refresh };
}
