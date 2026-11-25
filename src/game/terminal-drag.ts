import { partContacts, type BoardPart, type BreadboardLayout, type Contact, type TerminalIndex } from './breadboard';
import { createFaceCanvas } from './breadboard-face';

export interface TerminalMove {
  part: BoardPart;
  terminal: TerminalIndex;
}

interface Drag {
  move: TerminalMove;
  button: HTMLButtonElement;
  pointer: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

export function mountTerminalDrag(grid: HTMLElement, viewport: HTMLElement, getLayout: () => BreadboardLayout, handlers: {
  terminalAt: (target: EventTarget | null) => TerminalMove | undefined;
  start: (move: TerminalMove) => void;
  end: (move: TerminalMove, destination?: Contact) => void;
  accepts: (move: TerminalMove, destination: Contact) => boolean;
}) {
  const overlay = createFaceCanvas();
  overlay.className = 'terminal-drag-preview';
  const ctx = overlay.getContext('2d')!;
  grid.append(overlay);
  let drag: Drag | undefined;
  let frame = 0;
  let ignoreClick = false;

  function location(x: number, y: number) {
    const { face, contacts } = getLayout();
    const bounds = grid.getBoundingClientRect();
    const visible = viewport.getBoundingClientRect();
    const point = {
      x: (x - bounds.left) * face.width / bounds.width,
      y: (y - bounds.top) * face.height / bounds.height,
    };
    let contact: Contact | undefined;
    if (x >= visible.left && x < visible.right && y >= visible.top && y < visible.bottom) {
      let closest = 11 ** 2;
      for (const candidate of contacts) {
        const distance = (point.x - candidate.x) ** 2 + (point.y - candidate.y) ** 2;
        if (distance >= closest) continue;
        closest = distance;
        contact = candidate;
      }
    }
    return { point, contact };
  }

  function preview(gesture: Drag): void {
    const { contact, point } = location(gesture.x, gesture.y);
    const end = contact ?? point;
    const valid = contact && handlers.accepts(gesture.move, contact);
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    ctx.strokeStyle = valid ? '#15816a' : '#aa5440';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    partContacts(gesture.move.part).forEach((anchor, index) => {
      if (index === gesture.move.terminal) return;
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(end.x, end.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(end.x, end.y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  function scrollAtEdge(): void {
    if (!drag?.active) return;
    const visible = viewport.getBoundingClientRect();
    const { x, y } = drag;
    if (x >= visible.left && x < visible.right && y >= visible.top && y < visible.bottom) {
      const margin = 26;
      const delta = Math.max(0, margin - (visible.right - x)) - Math.max(0, margin - (x - visible.left));
      const before = viewport.scrollLeft;
      viewport.scrollLeft += delta / 3;
      if (viewport.scrollLeft !== before) preview(drag);
    }
    frame = requestAnimationFrame(scrollAtEdge);
  }

  function cancel(): void {
    if (!drag) return;
    const { button, pointer, active } = drag;
    drag = undefined;
    if (active) ignoreClick = true;
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
    cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, overlay.width, overlay.height);
  }

  grid.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    ignoreClick = false;
    const button = event.target;
    const move = handlers.terminalAt(button);
    if (!move || !(button instanceof HTMLButtonElement)) return;
    button.setPointerCapture(event.pointerId);
    const { clientX: x, clientY: y } = event;
    drag = { move, button, pointer: event.pointerId, startX: x, startY: y, x, y, active: false };
  });
  grid.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.active) {
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 5) return;
      drag.active = true;
      handlers.start(drag.move);
      frame = requestAnimationFrame(scrollAtEdge);
    }
    preview(drag);
  });
  grid.addEventListener('pointerup', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const { move, active } = drag;
    const destination = active ? location(event.clientX, event.clientY).contact : undefined;
    cancel();
    if (active) handlers.end(move, destination);
  });
  const abort = () => {
    if (!drag) return;
    const { move, active } = drag;
    cancel();
    if (active) handlers.end(move);
  };
  const interrupted = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) abort();
  };
  grid.addEventListener('pointercancel', interrupted);
  grid.addEventListener('lostpointercapture', interrupted);
  window.addEventListener('blur', abort);
  grid.addEventListener('click', event => {
    if (!ignoreClick || event.detail === 0) return;
    ignoreClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true });

  return {
    cancel,
    resize() {
      const { width, height } = getLayout().face;
      overlay.width = width;
      overlay.height = height;
    },
  };
}
