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
