import { JsonStorage, storageKeys } from './storage';

export const tutorialSteps = ['step1-select', 'step2-place', 'step3-power', 'complete', 'skipped'] as const;
export type TutorialStep = typeof tutorialSteps[number];
export type TutorialEvent = 'item-selected' | 'part-placed' | 'supply-on' | 'next' | 'skip';

export interface TutorialState {
  step: TutorialStep;
}

export const initialTutorial: TutorialState = { step: 'step1-select' };

const advances: Partial<Record<TutorialStep, { event: TutorialEvent; next: TutorialStep }>> = {
  'step1-select': { event: 'item-selected', next: 'step2-place' },
  'step2-place': { event: 'part-placed', next: 'step3-power' },
  'step3-power': { event: 'supply-on', next: 'complete' },
};

export function isFinished(state: TutorialState): boolean {
  return state.step === 'complete' || state.step === 'skipped';
}

// Pure transition: an event that does not match the current step returns the same state.
export function advanceTutorial(state: TutorialState, event: TutorialEvent): TutorialState {
  if (isFinished(state)) return state;
  if (event === 'skip') return skipTutorial();
  const rule = advances[state.step];
  if (rule && (event === rule.event || event === 'next')) return { step: rule.next };
  return state;
}

export function skipTutorial(): TutorialState {
  return { step: 'skipped' };
}

export function completeTutorial(): TutorialState {
  return { step: 'complete' };
}

export function resetTutorial(): TutorialState {
  return { ...initialTutorial };
}

function isStep(value: unknown): value is TutorialStep {
  return tutorialSteps.some(step => step === value);
}

export class TutorialStore {
  constructor(private readonly storage = new JsonStorage()) {}

  load(): TutorialState | undefined {
    const saved = this.storage.read<{ step?: unknown } | null>(storageKeys.tutorial, null);
    return saved && isStep(saved.step) ? { step: saved.step } : undefined;
  }

  save(state: TutorialState): void {
    this.storage.write(storageKeys.tutorial, state);
  }
}
