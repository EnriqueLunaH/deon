export function requestGamePointer(canvas: HTMLCanvasElement): void {
  if (document.pointerLockElement === canvas) return;
  try {
    void canvas.requestPointerLock?.()?.catch(() => undefined);
  } catch {
    // The player can still look around by dragging if the browser blocks capture.
  }
}

export function mouseActivation(event: MouseEvent): boolean {
  return event instanceof PointerEvent && event.pointerType
    ? event.pointerType === 'mouse'
    : window.matchMedia('(any-pointer: fine)').matches;
}
