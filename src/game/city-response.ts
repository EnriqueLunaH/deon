import { tr } from './locale';
import { repairDetails, type RepairKind } from './repair-circuit';

export interface RepairCelebration {
  kind: RepairKind;
  site: string;
  assisted: boolean;
  completed: number;
}

const symbols: Record<RepairKind, string> = { lamp: '✦', chime: '♪', fan: '✺', pumpkin: '▼' };

/** Shows a short, skippable card in the city when a repair passes its test. */
export class CityResponseManager {
  private readonly overlay: HTMLElement;
  private timer: number | undefined;

  constructor(parent: HTMLElement = document.body) {
    this.overlay = document.createElement('div');
    this.overlay.id = 'city-response-overlay';
    this.overlay.setAttribute('role', 'status');
    this.overlay.hidden = true;
    this.overlay.addEventListener('click', () => this.hide());
    parent.append(this.overlay);
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.overlay.hidden) this.hide();
    });
  }

  get visible(): boolean { return !this.overlay.hidden; }

  onRepairComplete({ kind, site, assisted, completed }: RepairCelebration): void {
    const card = document.createElement('div');
    card.className = 'city-response-card';
    card.dataset.kind = kind;
    const icon = document.createElement('span');
    icon.className = 'city-response-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = symbols[kind];
    const title = document.createElement('strong');
    title.textContent = tr('Repair complete!', '¡Reparación lista!');
    const where = document.createElement('span');
    where.className = 'city-response-site';
    where.textContent = `${tr(...repairDetails[kind].name)} · ${site}`;
    const note = document.createElement('span');
    note.className = 'city-response-note';
    note.textContent = kind === 'pumpkin' ? tr('Every jack-o’-lantern in the city lit up!', '¡Se encendieron todas las calabazas de la ciudad!')
      : assisted ? tr('Solved with the ghost guide. Try the next one on your own.', 'Resuelto con la guía fantasma. Intenta el siguiente por tu cuenta.')
      : tr(`${completed} ${completed === 1 ? 'repair' : 'repairs'} completed`, `${completed} ${completed === 1 ? 'reparación completada' : 'reparaciones completadas'}`);
    card.append(icon, title, where, note);
    this.overlay.replaceChildren(card);
    this.overlay.hidden = false;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), 4500);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.overlay.hidden = true;
  }
}
