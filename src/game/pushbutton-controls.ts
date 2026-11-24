import { breadboardFace, type Breadboard, type Pushbutton } from './breadboard';

export function mountPushbuttonControls(grid: HTMLElement, board: Breadboard, isRemoving: () => boolean,
  onChange: () => void, onRemove: (part: Pushbutton) => void) {
  const controls = new Map<Pushbutton, { button: HTMLButtonElement; endpoints: string; release: () => boolean }>();
  const byButton = new Map<HTMLButtonElement, Pushbutton>();

  function mount(part: Pushbutton) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'breadboard-actuator';
    button.style.left = `${50 * (part.from.x + part.to.x) / breadboardFace.width}%`;
    button.style.top = `${50 * (part.from.y + part.to.y) / breadboardFace.height}%`;
    const endpoints = `pushbutton between ${part.from.label} and ${part.to.label}`;
    button.setAttribute('aria-keyshortcuts', 'Space Enter');
    grid.append(button);
    byButton.set(button, part);

    let pointer: number | undefined;
    let heldKey: string | undefined;
    function update(): void {
      if (board.setPressed(part, pointer !== undefined || heldKey !== undefined)) onChange();
    }
    button.addEventListener('pointerdown', event => {
      if (isRemoving() || pointer !== undefined || event.button !== 0) return;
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
      if (isRemoving() || (event.key !== ' ' && event.key !== 'Enter')) return;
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
      if (isRemoving()) onRemove(part);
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
    render() {
      const installed = new Set(board.parts.filter(part => part.kind === 'pushbutton'));
      for (const [part, { button }] of controls) {
        if (installed.has(part)) continue;
        button.remove();
        controls.delete(part);
        byButton.delete(button);
      }
      for (const part of installed) {
        const control = controls.get(part) ?? mount(part);
        controls.set(part, control);
        control.button.title = `${isRemoving() ? 'Remove' : 'Hold'} ${control.endpoints}`;
        control.button.setAttribute('aria-label', control.button.title);
        control.button.setAttribute('aria-pressed', String(board.isPressed(part)));
      }
    },
  };
}
