import { startGame } from './game/game';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;

try {
  startGame(canvas);
} catch (error) {
  document.querySelector<HTMLElement>('#game-error')!.hidden = false;
  console.error('Unable to start Deon.', error);
}
