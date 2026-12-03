
import type { RepairKind } from './repair-circuit';
import { tr } from './locale';

export interface CityResponseConfig {
  onComplete: (kind: RepairKind) => void;
}

export class CityResponseManager {
  private overlay: HTMLElement;
  private timer: number | undefined;

  constructor(private readonly config: CityResponseConfig) {
    this.overlay = document.createElement('div');
    this.overlay.id = 'city-response-overlay';
    this.overlay.hidden = true;
    document.body.append(this.overlay);
  }

  onRepairComplete(kind: RepairKind): void {
    this.show(kind);
    this.config.onComplete(kind);
  }

  private show(kind: RepairKind): void {
    const messages: Record<RepairKind, [string, string]> = {
      lamp: ['The porch lamp is on!', '¡La lámpara de la entrada está encendida!'],
      chime: ['The door chime works again!', '¡El timbre de la puerta funciona de nuevo!'],
      fan: ['The desk fan is spinning!', '¡El ventilador de mesa está girando!'],
    };
    const [title, titleEs] = messages[kind];
    const card = document.createElement('div');
    card.className = 'city-response-card';
    const icon = document.createElement('div');
    icon.className = 'city-response-icon';
    icon.textContent = '✓';
    const titleEl = document.createElement('div');
    titleEl.className = 'city-response-title';
    titleEl.textContent = tr(title, titleEs);
    const hint = document.createElement('div');
    hint.className = 'city-response-hint';
    hint.textContent = tr('Press Escape to continue', 'Presiona Escape para continuar');
    card.append(icon, titleEl, hint);
    this.overlay.replaceChildren(card);
    this.overlay.hidden = false;
    this.timer = window.setTimeout(() => this.hide(), 4000);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.overlay.hidden = true;
  }

  mountEscapeListener(): void {
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.overlay.hidden) {
        event.preventDefault();
        this.hide();
      }
    });
  }
}
