import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { loadModules } from './helpers.mjs';

// A DOM smoke test: mounts the menus, panels and tutorial against index.html
// with a stub workbench, to catch missing elements and broken wiring.
const dom = new JSDOM(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), { url: 'https://deon.example/' });
const { window } = dom;
for (const key of ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'HTMLDialogElement', 'HTMLButtonElement', 'HTMLInputElement',
  'HTMLSelectElement', 'HTMLTextAreaElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'matchMedia']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.matchMedia = window.matchMedia;
window.HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', ''); };
window.HTMLDialogElement.prototype.show ??= function () { this.setAttribute('open', ''); };
window.HTMLDialogElement.prototype.close ??= function (value) {
  if (!this.hasAttribute('open')) return;
  if (value !== undefined) this.returnValue = value;
  this.removeAttribute('open');
  this.dispatchEvent(new window.Event('close'));
};
const noop = () => {};
const context = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 10 }) : key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop, set: () => true });
window.HTMLCanvasElement.prototype.getContext = () => context;
globalThis.Path2D ??= class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} closePath() {} rect() {} };

const { mountAppUi, Breadboard, readSupply, isAppDialogOpen, localizeMarkup } = await loadModules(
  '/src/game/app-ui.ts', '/src/game/breadboard.ts', '/src/game/power-supply.ts', '/src/game/accessibility.ts', '/src/game/locale.ts');

const root = document.querySelector('main');
localizeMarkup(root);
const board = new Breadboard();
const settings = { enabled: false, voltage: 5, currentLimit: 10 };
const loads = [];
const workbench = {
  layout: board.layout, activeBoard: { id: 1 }, atRepair: false, settings,
  get circuit() { return { board, power: readSupply(board, settings) }; },
  replaceCircuit(next, label) {
    for (const part of [...board.parts]) board.removePart(part);
    board.connectLead('positive');
    board.connectLead('negative');
    for (const part of next.board.parts) assert.ok(board.insertPart(part));
    board.connectLead('positive', next.board.leads.positive);
    board.connectLead('negative', next.board.leads.negative);
    Object.assign(settings, next.settings);
    loads.push(label);
    return true;
  },
  playCue: noop, setPartPosition: () => true,
};
const bench = { save: () => true, restoreInfo: { firstVisit: true, problems: [] }, savedAt: undefined, boards: [] };
let paused = 0;
let lampStep;
const ui = mountAppUi({
  root, bench, workbench: () => workbench, pause: () => paused++, resume: noop,
  benchDialog: document.querySelector('#breadboard-panel'), inventoryDialog: document.querySelector('#inventory-panel'),
  lampGuide: () => lampStep,
});
after(() => ui.stop());
const click = selector => document.querySelector(selector).dispatchEvent(new window.Event('click', { bubbles: true }));
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
// Panels load their content with dynamic import(), so wait for it.
async function until(condition, label) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  assert.fail(`timed out waiting for ${label}`);
}

test('a first visit loads the demo without asking', async () => {
  await ui.start();
  assert.equal(loads.length, 1);
  assert.equal(board.parts.length, 3);
  assert.equal(document.querySelector('#tutorial-overlay').hidden, true);
});

test('the menu opens settings and the theme radio applies and saves the theme', async () => {
  click('#open-menu');
  assert.ok(document.querySelector('#main-menu').open);
  assert.ok(isAppDialogOpen());
  click('#main-menu [data-menu="settings"]');
  assert.equal(document.querySelector('#main-menu').open, false);
  assert.ok(document.querySelector('#settings-panel').open);
  const dark = document.querySelector('input[name="theme"][value="dark"]');
  dark.checked = true;
  dark.dispatchEvent(new window.Event('change'));
  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(window.localStorage.getItem('deon.theme'), '"dark"');
  const scale = document.querySelector('#text-scale');
  scale.value = '125';
  scale.dispatchEvent(new window.Event('change'));
  assert.equal(document.documentElement.style.fontSize, '125%');
  document.querySelector('#settings-panel').close();
  assert.ok(paused >= 1);
});

test('help search highlights matches and View tutorial restarts the tutorial', async () => {
  click('#open-help');
  await until(() => document.querySelector('#help-panel').open, 'help');
  const search = document.querySelector('#help-search');
  search.value = 'LED';
  search.dispatchEvent(new window.Event('input'));
  assert.ok(document.querySelectorAll('#help-results mark').length > 0);
  assert.ok(document.querySelectorAll('#help-topics details').length >= 10);
  assert.ok(document.querySelectorAll('#help-faq details').length >= 15);
  click('#tutorial-skip');
  assert.equal(document.querySelector('#tutorial-overlay').hidden, true);
  click('#help-view-tutorial');
  assert.equal(document.querySelector('#tutorial-overlay').hidden, false);
  assert.match(document.querySelector('#tutorial-progress').textContent, /step 1 of 3/);
});

test('bench events walk the tutorial to completion', () => {
  workbench.atRepair = true;
  ui.frame(0);
  assert.equal(document.querySelector('#tutorial-overlay').hidden, true);
  ui.itemSelected();
  workbench.atRepair = false;
  ui.frame(0);
  assert.match(document.querySelector('#tutorial-progress').textContent, /step 1 of 3/);
  ui.itemSelected();
  ui.hooks.onPartPlaced();
  ui.hooks.onSupplyEnabled();
  assert.match(document.querySelector('#tutorial-progress').textContent, /complete/i);
  assert.equal(document.querySelector('#tutorial-dismiss').hidden, false);
});

test('the example library shows five cards and loading one asks before replacing', async () => {
  click('#open-menu');
  click('#main-menu [data-menu="examples"]');
  await until(() => document.querySelectorAll('#example-cards .app-card').length > 0, 'example cards');
  const cards = document.querySelectorAll('#example-cards .app-card');
  assert.equal(cards.length, 5);
  cards[1].dispatchEvent(new window.Event('click'));
  await until(() => document.querySelector('#confirm-dialog').open, 'confirmation');
  document.querySelector('#confirm-actions .primary').dispatchEvent(new window.Event('click'));
  await until(() => loads.length === 2, 'template load');
  await tick();
  assert.ok(board.parts.some(part => part.kind === 'transistor'));
  assert.ok(document.querySelector('#example-detail input[type="range"]'), 'the bias template exposes a slider');
});

test('challenges render ten entries, hints reveal one level at a time, and a check awards points', async () => {
  click('#open-menu');
  click('#main-menu [data-menu="challenges"]');
  await until(() => document.querySelectorAll('#challenge-list li').length > 0, 'challenge list');
  assert.ok(document.querySelectorAll('#challenge-list li').length >= 10);
  const hint = () => [...document.querySelectorAll('#challenge-current button')].find(button => /Hint|All hints/.test(button.textContent));
  hint().dispatchEvent(new window.Event('click'));
  assert.equal(document.querySelectorAll('#challenge-current ol')[1].children.length, 1);
  hint().dispatchEvent(new window.Event('click'));
  assert.equal(document.querySelectorAll('#challenge-current ol')[1].children.length, 2);
  // Raising the bias lights the template's LED, which completes "First light".
  board.setPosition(board.parts.find(part => part.kind === 'potentiometer'), 0.6);
  settings.enabled = true;
  const check = [...document.querySelectorAll('#challenge-current button')].find(button => /Check/.test(button.textContent));
  check.dispatchEvent(new window.Event('click'));
  await until(() => /^10 points/.test(document.querySelector('#challenge-score').textContent),
    `score (${document.querySelector('#challenge-current [role="status"]')?.textContent})`);
  assert.ok(document.querySelectorAll('#challenge-leaderboard tr').length >= 6);
});

test('a failed save shows a Retry action that calls the save again', () => {
  let attempts = 0;
  ui.hooks.onSaveFailed(() => ++attempts > 0);
  const notice = document.querySelector('#app-notice');
  assert.equal(notice.hidden, false);
  const retry = [...notice.querySelectorAll('#app-notice-actions button')].find(button => button.textContent === 'Retry');
  assert.ok(retry);
  retry.dispatchEvent(new window.Event('click'));
  assert.equal(attempts, 1);
});

test('the lamp guide highlights and invokes the real controls, and can be reopened without changing the workbench tutorial', async () => {
  const query = selector => document.querySelector(selector);
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  query('#tutorial-dismiss').click();
  const workshopSave = window.localStorage.getItem('deon.tutorial');
  lampStep = 'accept';
  const alert = query('#repair-alert');
  alert.hidden = false;
  alert.addEventListener('click', () => { lampStep = 'first'; }, { once: true });
  const firstContact = document.createElement('button');
  firstContact.dataset.contact = 'B5';
  firstContact.addEventListener('click', () => { lampStep = 'second'; }, { once: true });
  query('#breadboard-contacts').append(firstContact);
  ui.frame(0);
  assert.match(query('#tutorial-progress').textContent, /step 1 of 6/);
  assert.ok(alert.classList.contains('tutorial-target'));
  query('#tutorial-next').click();
  assert.match(query('#tutorial-progress').textContent, /step 4 of 6/);
  assert.ok(firstContact.classList.contains('tutorial-target'));
  query('#tutorial-skip').click();
  assert.ok(query('#tutorial-overlay').hidden);
  assert.ok(!firstContact.classList.contains('tutorial-target'));
  assert.equal(window.localStorage.getItem('deon.tutorial'), workshopSave);
  query('#open-help').click();
  await until(() => query('#help-panel').open, 'lamp guide help');
  assert.ok(!query('#help-lamp-guide').hidden);
  query('#help-lamp-guide').click();
  assert.ok(firstContact.classList.contains('tutorial-target'));
  query('#tutorial-next').click();
  assert.match(query('#tutorial-progress').textContent, /step 5 of 6/);
});
