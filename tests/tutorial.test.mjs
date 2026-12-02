import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules, memoryBackend } from './helpers.mjs';

const { advanceTutorial, initialTutorial, isFinished, resetTutorial, TutorialStore, JsonStorage } = await loadModules(
  '/src/game/tutorial-system.ts', '/src/game/storage.ts');

const order = ['step1-select', 'step2-place', 'step3-power', 'complete'];
const triggers = { 'step1-select': 'item-selected', 'step2-place': 'part-placed', 'step3-power': 'supply-on' };
const events = ['item-selected', 'part-placed', 'supply-on', 'next', 'skip'];

test('completing the three actions in order finishes the tutorial', () => {
  let state = initialTutorial;
  for (const event of ['item-selected', 'part-placed', 'supply-on']) state = advanceTutorial(state, event);
  assert.equal(state.step, 'complete');
});

test('out-of-order events leave the state unchanged', () => {
  assert.equal(advanceTutorial(initialTutorial, 'supply-on'), initialTutorial);
  assert.equal(advanceTutorial(initialTutorial, 'part-placed'), initialTutorial);
});

// Property 1: Tutorial State Machine Transitions (requirements 1.3, 1.4, 1.5).
test('every transition goes to the next step, to skipped, or changes nothing', () => {
  fc.assert(fc.property(fc.array(fc.constantFrom(...events), { maxLength: 30 }), sequence => {
    let state = initialTutorial;
    for (const event of sequence) {
      const next = advanceTutorial(state, event);
      if (isFinished(state)) assert.equal(next, state);
      else if (event === 'skip') assert.equal(next.step, 'skipped');
      else if (event === 'next' || event === triggers[state.step]) assert.equal(next.step, order[order.indexOf(state.step) + 1]);
      else assert.equal(next, state);
      state = next;
    }
  }));
});

test('a completed tutorial survives a reload and reset starts over', () => {
  const backend = memoryBackend();
  new TutorialStore(new JsonStorage(backend)).save({ step: 'complete' });
  assert.deepEqual(new TutorialStore(new JsonStorage(backend)).load(), { step: 'complete' });
  assert.equal(resetTutorial().step, 'step1-select');
  backend.setItem('deon.tutorial', '{"step":"bogus"}');
  assert.equal(new TutorialStore(new JsonStorage(backend)).load(), undefined);
});
