import { localizeMarkup, rememberLocale, savedLocale, setLocale, tr, type GameLocale } from './game/locale';
import { mouseActivation, requestGamePointer } from './game/pointer-lock';
import { applyTextScale, loadTextScale } from './game/settings-panel';
import { ThemeSystem } from './game/theme-system';

// Apply saved display settings before the start screen paints.
new ThemeSystem().apply();
applyTextScale(loadTextScale());

const startScreen = document.querySelector<HTMLElement>('#start-screen')!;
const status = document.querySelector<HTMLParagraphElement>('#start-status')!;
const options = [...startScreen.querySelectorAll<HTMLButtonElement>('button[data-locale]')];
const game = document.querySelector<HTMLElement>('main')!;
const canvas = game.querySelector<HTMLCanvasElement>('#game')!;

const saved = savedLocale();
if (saved) options.find(button => button.dataset.locale === saved)?.focus({ preventScroll: true });

// Until a language is chosen, the start screen previews the saved one, or the
// browser's, and follows whichever option the player points at or focuses.
let showcase: { refresh(): void; stop(): void } | undefined;
function preview(choice: GameLocale): void {
  setLocale(choice);
  localizeMarkup(startScreen);
  showcase?.refresh();
}
preview(saved ?? (navigator.language.toLowerCase().startsWith('es') ? 'es-MX' : 'en-US'));
for (const button of options) {
  const choice = button.dataset.locale as GameLocale;
  button.addEventListener('pointerenter', () => { if (!button.disabled) preview(choice); });
  button.addEventListener('focus', () => preview(choice));
}

const pick = <T extends Element>(selector: string) => startScreen.querySelector<T>(selector)!;
requestAnimationFrame(() => {
  import('./start-showcase').then(({ mountStartShowcase }) => {
    if (startScreen.hidden) return;
    showcase = mountStartShowcase({
      stage: pick('.start-stage'),
      board: pick('.start-board-face'),
      flow: pick('.start-board-flow'),
      glow: pick('.start-led-glow'),
      readout: { volts: pick('.start-lcd-volts'), milliamps: pick('.start-lcd-milliamps'), mode: pick('.start-lcd-mode') },
      caption: { root: pick('.start-caption'), step: pick('.start-caption-step'), title: pick('.start-caption-title'), detail: pick('.start-caption-detail') },
      check: { root: pick('.start-check'), summary: pick('.start-check-summary'), code: pick('.start-check-code'), title: pick('.start-check-title'), more: pick('.start-check-more') },
      steps: [...startScreen.querySelectorAll<HTMLElement>('.start-steps li')],
      facts: Object.fromEntries([...startScreen.querySelectorAll<HTMLElement>('[data-fact]')].map(fact => [fact.dataset.fact, fact])),
    });
    startScreen.dataset.live = '';
  }).catch(error => console.error('Unable to start the board preview.', error));
});

for (const button of options) {
  button.addEventListener('click', async event => {
    const choice = button.dataset.locale as GameLocale;
    setLocale(choice);
    status.lang = choice;
    for (const option of options) option.disabled = true;
    status.textContent = tr('Opening Deon…', 'Abriendo Deon…');
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (context) {
        game.hidden = false;
        if (mouseActivation(event)) requestGamePointer(canvas);
        const { startGame } = await import('./game/game');
        localizeMarkup(game);
        startGame(canvas, context);
        rememberLocale();
        startScreen.hidden = true;
        showcase?.stop();
        canvas.focus({ preventScroll: true });
        return;
      }
      status.textContent = tr('Deon needs a browser with WebGL 2.', 'Deon necesita un navegador compatible con WebGL 2.');
    } catch (error) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      game.hidden = true;
      status.textContent = tr('Deon couldn’t start. Try reloading the page.', 'Deon no pudo iniciar. Intenta recargar la página.');
      console.error('Unable to start Deon.', error);
    }
    for (const option of options) option.disabled = false;
    button.focus({ preventScroll: true });
  });
}
