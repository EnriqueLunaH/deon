export const zoomRange = { min: 1, max: 3 } as const;

export function pinchScale(startDistance: number, distance: number, startScale: number): number {
  if (!(startDistance > 0) || !(distance > 0)) return Math.min(zoomRange.max, Math.max(zoomRange.min, startScale));
  return Math.min(zoomRange.max, Math.max(zoomRange.min, startScale * distance / startDistance));
}

// Two touch pointers on the viewport scale the contact grid. One pointer keeps
// the normal tap, drag and press behavior of the board.
export function mountBoardZoom(viewport: HTMLElement, grid: HTMLElement) {
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { distance: number; scale: number } | undefined;
  let scale = 1;

  const distance = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  function apply(next: number, origin?: { x: number; y: number }): void {
    scale = next;
    if (scale <= zoomRange.min + 0.01) {
      scale = 1;
      delete grid.dataset.zoomed;
      grid.style.removeProperty('--board-zoom');
      return;
    }
    grid.dataset.zoomed = '';
    grid.style.setProperty('--board-zoom', scale.toFixed(3));
    if (origin) {
      const box = grid.getBoundingClientRect();
      const x = ((origin.x - box.left) / box.width) * 100;
      const y = ((origin.y - box.top) / box.height) * 100;
      grid.style.setProperty('--zoom-origin', `${x.toFixed(1)}% ${y.toFixed(1)}%`);
    }
  }

  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2) {
      pinch = { distance: distance(), scale };
      // Stop the first finger from being treated as a tap or drag.
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true });
  viewport.addEventListener('pointermove', event => {
    if (!touches.has(event.pointerId)) return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!pinch || touches.size !== 2) return;
    event.preventDefault();
    event.stopPropagation();
    const [a, b] = [...touches.values()];
    apply(pinchScale(pinch.distance, distance(), pinch.scale), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }, { capture: true });
  const end = (event: PointerEvent) => {
    touches.delete(event.pointerId);
    if (touches.size < 2) pinch = undefined;
  };
  viewport.addEventListener('pointerup', end, { capture: true });
  viewport.addEventListener('pointercancel', end, { capture: true });

  return {
    get scale() { return scale; },
    reset() { apply(1); },
  };
}
