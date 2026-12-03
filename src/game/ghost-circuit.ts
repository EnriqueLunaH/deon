import { createPart, type Breadboard } from './breadboard';
import type { SupplySettings } from './power-supply';
import type { RepairKind } from './repair-circuit';

type Phrase = [english: string, spanish: string];

export interface GhostMark {
  contact: string;
  label: string;
}

export interface RepairSolution {
  /** Contacts the ghost outlines on the repair breadboard, with a short tag on each. */
  marks: GhostMark[];
  /** A control outside the board that the ghost outlines, such as the current limit field. */
  field?: string;
  steps: Phrase;
  /** Applies the same fix the ghost shows. Tests use it to prove the ghost passes the repair check. */
  apply(board: Breadboard, settings: SupplySettings): boolean;
}

function contact(board: Breadboard, label: string) {
  return board.layout.contacts.find(entry => entry.label === label);
}

export const repairSolutions: Record<RepairKind, RepairSolution> = {
  lamp: {
    marks: [{ contact: 'B5', label: '1' }, { contact: 'C8', label: '2' }],
    steps: ['Ghost: run a jumper from B5 to C8 to close the lamp’s return path.',
      'Fantasma: pon un cable de B5 a C8 para cerrar el retorno de la lámpara.'],
    apply(board) {
      const from = contact(board, 'B5'), to = contact(board, 'C8');
      const jumper = from && to && createPart({ kind: 'jumper', color: 'orange' }, [from, to]);
      return Boolean(jumper && board.insertPart(jumper));
    },
  },
  chime: {
    marks: [{ contact: 'C2', label: '+' }, { contact: 'C4', label: '−' }],
    steps: ['Ghost: move the positive lead to C2 and the negative lead to C4.',
      'Fantasma: mueve el cable positivo a C2 y el negativo a C4.'],
    apply(board) {
      const positive = contact(board, 'C2'), negative = contact(board, 'C4');
      return Boolean(positive && negative && board.connectLead('positive', positive) && board.connectLead('negative', negative));
    },
  },
  fan: {
    marks: [],
    field: '#supply-set-current',
    steps: ['Ghost: keep 5 V and set the current limit to 800 mA so the motor can start.',
      'Fantasma: deja 5 V y sube el límite de corriente a 800 mA para que arranque el motor.'],
    apply(_board, settings) {
      settings.currentLimit = 800;
      return true;
    },
  },
  pumpkin: {
    marks: [{ contact: 'C4', label: '1' }, { contact: 'C9', label: '2' }],
    steps: ['Ghost: place the 330 Ω resistor from C4 to C9, between the LED’s cathode and the negative lead.',
      'Fantasma: coloca la resistencia de 330 Ω de C4 a C9, entre el cátodo del LED y el negativo.'],
    apply(board) {
      const from = contact(board, 'C4'), to = contact(board, 'C9');
      const resistor = from && to && createPart({ kind: 'resistor', ohms: 330 }, [from, to]);
      return Boolean(resistor && board.insertPart(resistor));
    },
  },
};

/** Outlines the solution on the live repair breadboard without changing the circuit. */
export class GhostCircuit {
  private kind: RepairKind | undefined;

  constructor(private readonly root: ParentNode) {}

  get active(): boolean { return this.kind !== undefined; }

  show(kind: RepairKind): void {
    this.hide();
    this.kind = kind;
    this.apply();
  }

  /** Reapplies the outline after the panel rebuilds its contacts, for example on resize. */
  refresh(): void {
    if (!this.kind) return;
    const { marks, field } = repairSolutions[this.kind];
    const selectors = [...marks.map(mark => `[data-contact="${mark.contact}"]`), ...(field ? [field] : [])];
    if (selectors.some(selector => this.root.querySelector(selector)?.hasAttribute('data-ghost') === false)) this.apply();
  }

  hide(): void {
    for (const element of this.root.querySelectorAll<HTMLElement>('[data-ghost]')) {
      element.classList.remove('is-ghost-contact', 'is-ghost-field');
      delete element.dataset.ghost;
    }
    this.kind = undefined;
  }

  private apply(): void {
    if (!this.kind) return;
    const { marks, field } = repairSolutions[this.kind];
    for (const { contact: label, label: tag } of marks) {
      const button = this.root.querySelector<HTMLElement>(`[data-contact="${label}"]`);
      if (!button) continue;
      button.classList.add('is-ghost-contact');
      button.dataset.ghost = tag;
    }
    const control = field ? this.root.querySelector<HTMLElement>(field) : null;
    if (control) {
      control.classList.add('is-ghost-field');
      control.dataset.ghost = '';
    }
  }
}
