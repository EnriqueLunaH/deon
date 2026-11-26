import { contactLabel, type Breadboard, type Pushbutton } from './breadboard';
import { tr } from './locale';

export function mountPushbuttonControls(grid: HTMLElement, isSelecting: () => boolean,
  onChange: (pressed?: boolean) => void, onSelect: (part: Pushbutton) => void) {
  const controls = new Map<Pushbutton, { button: HTMLButtonElement; endpoints: string; release: () => boolean }>();
  const byButton = new Map<HTMLButtonElement, Pushbutton>();

  function mount(board: Breadboard, part: Pushbutton) {
    const { width, height } = board.layout.face;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'breadboard-actuator';
    button.style.left = `${50 * (part.from.x + part.to.x) / width}%`;
    button.style.top = `${50 * (part.from.y + part.to.y) / height}%`;
    const from = contactLabel(part.from);
    const to = contactLabel(part.to);
    const endpoints = tr(`pushbutton between ${from} and ${to}`, `el pulsador entre ${from} y ${to}`);
    button.setAttribute('aria-keyshortcuts', 'Space Enter');
    grid.append(button);
    byButton.set(button, part);

    let pointer: number | undefined;
    let heldKey: string | undefined;
    function update(): void {
      const pressed = pointer !== undefined || heldKey !== undefined;
      if (board.setPressed(part, pressed)) onChange(pressed);
    }
    button.addEventListener('pointerdown', event => {
      if (isSelecting() || pointer !== undefined || event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      pointer = event.pointerId;
      update();
    });
    const endPointer = (event: PointerEvent) => {
      if (pointer !== event.pointerId) return;
      pointer = undefined;
      update();
    };
    button.addEventListener('pointerup', endPointer);
    button.addEventListener('pointercancel', endPointer);
    button.addEventListener('lostpointercapture', endPointer);
    button.addEventListener('contextmenu', event => event.preventDefault());

    button.addEventListener('keydown', event => {
      if (isSelecting() || (event.key !== ' ' && event.key !== 'Enter')) return;
      event.preventDefault();
      if (event.repeat || heldKey !== undefined) return;
      heldKey = event.key;
      update();
    });
    button.addEventListener('keyup', event => {
      if (heldKey !== event.key) return;
      event.preventDefault();
      heldKey = undefined;
      update();
    });
    button.addEventListener('blur', () => {
      if (heldKey === undefined) return;
      heldKey = undefined;
      update();
    });
    button.addEventListener('click', () => {
      if (isSelecting()) onSelect(part);
    });
    return {
      button,
      endpoints,
      release() {
        const captured = pointer;
        pointer = undefined;
        heldKey = undefined;
        if (captured !== undefined && button.hasPointerCapture(captured)) button.releasePointerCapture(captured);
        return board.setPressed(part, false);
      },
    };
  }

  function releaseAll(): void {
    let changed = false;
    for (const control of controls.values()) {
      if (control.release()) changed = true;
    }
    if (changed) onChange();
  }

  window.addEventListener('blur', releaseAll);
  return {
    releaseAll,
    partFor(button: HTMLButtonElement) { return byButton.get(button); },
    render(board: Breadboard, selection?: Pushbutton) {
      const installed = new Set(board.parts.filter(part => part.kind === 'pushbutton'));
      for (const [part, { button }] of controls) {
        if (installed.has(part)) continue;
        button.remove();
        controls.delete(part);
        byButton.delete(button);
      }
      for (const part of installed) {
        const control = controls.get(part) ?? mount(board, part);
        controls.set(part, control);
        const action = isSelecting() ? tr('Select', 'Selecciona') : tr('Hold', 'Mantén presionado');
        control.button.title = `${action} ${control.endpoints}`;
        control.button.setAttribute('aria-label', control.button.title);
        control.button.setAttribute('aria-pressed', String(isSelecting() ? part === selection : board.isPressed(part)));
      }
    },
  };
}
