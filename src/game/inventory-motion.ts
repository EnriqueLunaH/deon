export function mountInventoryMotion(dialog: HTMLDialogElement) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const bottomSheet = window.matchMedia('(max-width: 40rem)');
  const seated = { opacity: 1, transform: 'translate(0, 0)' };
  let active: Animation | undefined;
  let afterClose: (() => void) | undefined;

  function stop(): void {
    active?.cancel();
    active = undefined;
  }

  function reset(): void {
    stop();
    afterClose = undefined;
    dialog.inert = false;
    delete dialog.dataset.closing;
  }

  function play(opening: boolean, finish?: () => void): void {
    const offset = bottomSheet.matches ? 'translateY(22px)' : 'translateX(24px)';
    const parked = { opacity: 0, transform: dialog.matches(':modal') ? offset : seated.transform };
    let from = opening ? parked : seated;
    if (active) {
      const { opacity, transform } = getComputedStyle(dialog);
      from = { opacity: Number(opacity), transform };
    }
    stop();
    if (reducedMotion.matches) {
      finish?.();
      return;
    }

    const to = opening ? seated : parked;
    const distance = Math.abs(to.opacity - from.opacity);
    const animation = dialog.animate([from, to], {
      duration: (opening ? 215 : 155) * Math.max(0.35, distance),
      easing: opening ? 'cubic-bezier(0.22, 0.78, 0.29, 1)' : 'cubic-bezier(0.4, 0, 0.75, 0.76)',
      fill: 'both',
    });
    active = animation;
    animation.onfinish = () => {
      if (active !== animation) return;
      stop();
      finish?.();
    };
  }

  function finishClose(): void {
    const notify = afterClose;
    reset();
    dialog.close();
    notify?.();
  }

  return {
    get closing() { return dialog.hasAttribute('data-closing'); },
    appear() {
      const wasClosing = dialog.hasAttribute('data-closing');
      afterClose = undefined;
      dialog.inert = false;
      delete dialog.dataset.closing;
      play(true);
      if (wasClosing) dialog.querySelector<HTMLElement>('[autofocus]')?.focus({ preventScroll: true });
    },
    close(notify?: () => void) {
      if (!dialog.open || dialog.hasAttribute('data-closing')) return;
      afterClose = notify;
      dialog.dataset.closing = '';
      dialog.inert = true;
      play(false, finishClose);
    },
    finishClose,
  };
}
