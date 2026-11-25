import { startGame } from './game/game';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const message = document.querySelector<HTMLElement>('#game-error')!;

try {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (context) {
    startGame(canvas, context);
  } else {
    message.textContent = 'Deon needs a browser with WebGL 2.';
    message.hidden = false;
  }
} catch (error) {
  message.hidden = false;
  console.error('Unable to start Deon.', error);
}
