import { announce } from './accessibility';
import { tr } from './locale';
import { advanceTutorial, initialTutorial, isFinished, resetTutorial, TutorialStore, type TutorialEvent, type TutorialState } from './tutorial-system';

export interface TutorialContext {
  benchOpen: boolean;
  inventoryOpen: boolean;
}

function stepCopy(state: TutorialState, context: TutorialContext): { title: string; text: string; target?: string } {
  switch (state.step) {
    case 'step1-select':
      return {
        title: tr('Pick a component', 'Elige un componente'),
        text: context.inventoryOpen
          ? tr('Choose a part, such as an LED or a resistor. It goes into your hand.', 'Elige una pieza, como un LED o una resistencia. Quedará en tu mano.')
          : context.benchOpen
            ? tr('Open the Inventory (I) to see the parts case.', 'Abre el Inventario (I) para ver el maletín de piezas.')
            : tr('Walk to the worktable and press E or tap Use breadboard. A demo LED circuit is already on it.', 'Camina a la mesa y presiona E o toca Usar protoboard. Ya tiene un circuito LED de demostración.'),
        target: context.inventoryOpen ? '#inventory-items' : context.benchOpen ? '#open-inventory' : '#use-breadboard',
      };
    case 'step2-place':
      return {
        title: tr('Place it on the breadboard', 'Colócala en la protoboard'),
        text: tr('Select highlighted free contacts for each terminal. Holes in the same column of five are connected.', 'Selecciona contactos libres resaltados para cada terminal. Los agujeros de una misma columna de cinco están conectados.'),
        target: '#breadboard-contacts',
      };
    case 'step3-power':
      return {
        title: tr('Power and test', 'Alimenta y prueba'),
        text: tr('Turn on the power source. Flip the slide switch in the demo and watch the LED respond.', 'Enciende la fuente. Mueve el interruptor de la demostración y mira cómo responde el LED.'),
        target: '#supply-output',
      };
    case 'complete':
      return {
        title: tr('You built a live circuit', 'Armaste un circuito con corriente'),
        text: tr('Open Menu → Examples for more circuits, or Challenges to earn badges. Help is always one click away.', 'Abre Menú → Ejemplos para más circuitos, o Retos para ganar insignias. La ayuda está a un clic.'),
      };
    case 'skipped':
      return { title: '', text: '' };
  }
}

export function mountTutorialPanel(overlay: HTMLElement, context: () => TutorialContext, store = new TutorialStore()) {
  const card = overlay.querySelector<HTMLElement>('#tutorial-card')!;
  const progress = card.querySelector<HTMLElement>('#tutorial-progress')!;
  const title = card.querySelector<HTMLElement>('#tutorial-title')!;
  const text = card.querySelector<HTMLElement>('#tutorial-text')!;
  const next = card.querySelector<HTMLButtonElement>('#tutorial-next')!;
  const skip = card.querySelector<HTMLButtonElement>('#tutorial-skip')!;
  const repeat = card.querySelector<HTMLButtonElement>('#tutorial-repeat')!;
  const dismiss = card.querySelector<HTMLButtonElement>('#tutorial-dismiss')!;
  const saved = store.load();
  let state: TutorialState = saved ?? initialTutorial;
  let visible = !saved || !isFinished(saved);
  let lastKey = '';
  let target: Element | undefined;

  function clearTarget(): void {
    target?.classList.remove('tutorial-target');
    target = undefined;
  }

  function render(): void {
    overlay.hidden = !visible;
    if (!visible) {
      clearTarget();
      return;
    }
    const copy = stepCopy(state, context());
    const index = ['step1-select', 'step2-place', 'step3-power'].indexOf(state.step);
    progress.textContent = index >= 0 ? tr(`Tutorial · step ${index + 1} of 3`, `Tutorial · paso ${index + 1} de 3`) : tr('Tutorial complete', 'Tutorial completado');
    const finished = state.step === 'complete';
    next.hidden = skip.hidden = finished;
    repeat.hidden = dismiss.hidden = !finished;
    const key = `${state.step}|${copy.text}`;
    if (key !== lastKey) {
      lastKey = key;
      title.textContent = copy.title;
      text.textContent = copy.text;
      announce(`${progress.textContent}. ${copy.title}. ${copy.text}`);
    }
    const element = copy.target ? document.querySelector(copy.target) ?? undefined : undefined;
    if (element !== target) {
      clearTarget();
      target = element;
      target?.classList.add('tutorial-target');
    }
  }

  function dispatch(event: TutorialEvent): void {
    const previous = state;
    state = advanceTutorial(state, event);
    if (state === previous) return;
    store.save(state);
    if (state.step === 'skipped') visible = false;
    render();
    if (state.step === 'complete') dismiss.focus({ preventScroll: true });
  }

  next.addEventListener('click', () => dispatch('next'));
  skip.addEventListener('click', () => dispatch('skip'));
  dismiss.addEventListener('click', () => {
    visible = false;
    render();
  });
  repeat.addEventListener('click', () => start());
  card.addEventListener('keydown', event => {
    const buttons = [next, skip, repeat, dismiss].filter(button => !button.hidden);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (state.step === 'complete') {
        visible = false;
        render();
      } else dispatch('skip');
    }
  });

  function start(): void {
    state = resetTutorial();
    store.save(state);
    visible = true;
    lastKey = '';
    render();
    next.focus({ preventScroll: true });
  }

  render();
  return {
    dispatch,
    start,
    render,
    get state() { return state; },
    get visible() { return visible; },
    element: overlay,
  };
}
