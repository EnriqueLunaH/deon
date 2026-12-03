import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { JSDOM } from 'jsdom';
import { loadModules, memoryBackend } from './helpers.mjs';

const { window } = new JSDOM('<!doctype html><body></body>', { url: 'https://deon.example/' });
for (const key of ['window', 'document', 'HTMLElement', 'Node']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}

const {
  GhostCircuit, repairSolutions, repairSchematic, schematicLegend, CityResponseManager, AdaptiveDifficultyManager, JsonStorage,
  createRepairCircuit, checkRepair, repairKinds, breadboardLayouts, readSupply, advanceSupply,
} = await loadModules('/src/game/ghost-circuit.ts', '/src/game/repair-schematic.ts', '/src/game/city-response.ts',
  '/src/game/adaptive-difficulty.ts', '/src/game/storage.ts', '/src/game/repair-circuit.ts', '/src/game/breadboard.ts',
  '/src/game/power-supply.ts');

function settle(board, settings, duration = 1.5) {
  let power = readSupply(board, settings);
  let step = 1e-6;
  let elapsed = 0;
  for (let attempt = 0; attempt < 100 && elapsed < duration && power.transientActive; attempt++) {
    const result = advanceSupply(board, settings, power, duration - elapsed, step);
    ({ power } = result);
    step = result.suggestedStep;
    elapsed += result.simulated;
  }
  return power;
}

test('every ghost fix passes its repair on every breadboard model', () => {
  for (const layout of Object.values(breadboardLayouts)) {
    for (const kind of repairKinds) {
      const { board, settings } = createRepairCircuit(kind, layout);
      assert.notEqual(checkRepair(kind, board, settle(board, settings)), 'pass', `${kind} starts broken`);
      const solution = repairSolutions[kind];
      for (const { contact } of solution.marks) {
        assert.ok(layout.contacts.some(entry => entry.label === contact), `${kind} marks ${contact} on ${layout.contacts.length}-point board`);
      }
      assert.equal(solution.apply(board, settings), true, kind);
      assert.equal(checkRepair(kind, board, settle(board, settings)), 'pass', kind);
    }
  }
});

test('the ghost outlines the fix without changing the board, and survives a contact rebuild', () => {
  const root = document.createElement('div');
  const contacts = () => ['B5', 'C8', 'C2', 'C4'].map(label => {
    const button = document.createElement('button');
    button.className = 'breadboard-contact';
    button.dataset.contact = label;
    return button;
  });
  const field = document.createElement('input');
  field.id = 'supply-set-current';
  root.append(...contacts(), field);
  const ghost = new GhostCircuit(root);

  ghost.show('lamp');
  assert.equal(ghost.active, true);
  assert.deepEqual([...root.querySelectorAll('.is-ghost-contact')].map(node => `${node.dataset.contact}:${node.dataset.ghost}`), ['B5:1', 'C8:2']);

  root.querySelectorAll('.breadboard-contact').forEach(node => node.remove());
  root.prepend(...contacts());
  ghost.refresh();
  assert.equal(root.querySelectorAll('.is-ghost-contact').length, 2, 'reapplied after rebuild');

  ghost.show('fan');
  assert.equal(root.querySelectorAll('.is-ghost-contact').length, 0, 'switching kinds clears old marks');
  assert.ok(field.classList.contains('is-ghost-field'));

  ghost.hide();
  assert.equal(ghost.active, false);
  assert.equal(root.querySelectorAll('[data-ghost]').length, 0);
});

test('the robot’s sketch describes each fault for screen readers', () => {
  for (const kind of repairKinds) {
    const svg = repairSchematic(kind);
    assert.equal(svg.getAttribute('role'), 'img');
    assert.ok(svg.getAttribute('aria-label').length > 40, kind);
    assert.ok(svg.querySelector('.schematic-fault'), `${kind} marks the fault`);
    const legend = schematicLegend(kind);
    assert.ok(legend.querySelector('.schematic-fault-text').textContent.length > 8, `${kind} names the fault`);
    assert.ok(legend.querySelector('.schematic-fix-text').textContent.length > 8, `${kind} names the fix`);
  }
});

test('a passed repair shows a skippable city celebration', () => {
  const host = document.createElement('div');
  const response = new CityResponseManager(host);
  response.onRepairComplete({ kind: 'fan', site: 'Home 4', assisted: true, completed: 3 });
  assert.equal(response.visible, true);
  assert.match(host.textContent, /Home 4/);
  assert.match(host.textContent, /ghost/i);
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(response.visible, false);
});

test('repair help only escalates, from hint to sketch to ghost, until the repair passes', () => {
  fc.assert(fc.property(fc.array(fc.constantFrom('fail', 'pass'), { maxLength: 30 }), fc.constantFrom(...repairKinds), (events, kind) => {
    const help = new AdaptiveDifficultyManager(new JsonStorage(memoryBackend()));
    let previous = 0;
    for (const event of events) {
      if (event === 'pass') help.resetFailures(kind);
      else help.recordFailure(kind);
      const level = [help.shouldShowHint(kind), help.shouldShowSchematic(kind), help.shouldShowGhost(kind)];
      // A later level never appears without the earlier ones.
      assert.deepEqual(level, [...level].sort((a, b) => Number(b) - Number(a)));
      const current = level.filter(Boolean).length;
      if (event === 'fail') assert.ok(current >= previous && current <= previous + 1);
      else assert.equal(current, 0);
      previous = current;
    }
  }));
});
