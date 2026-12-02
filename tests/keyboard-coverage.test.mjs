import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = ['theme.css', 'styles.css', 'inventory.css', 'start.css', 'repairs.css', 'ui.css']
  .map(file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')).join('\n');
const { document } = new JSDOM(html).window;
const interactive = [...document.querySelectorAll('button, input, select, textarea, a[href], summary, [role="slider"]')];

// Property 10: Keyboard Navigation Coverage (requirements 1.9, 7.2).
test('every interactive element in the markup is reachable with Tab', () => {
  assert.ok(interactive.length > 50);
  for (const element of interactive) {
    const index = element.getAttribute('tabindex');
    const native = ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'A', 'SUMMARY'].includes(element.tagName);
    assert.ok(native ? index === null || Number(index) >= 0 : Number(index) >= 0, `${element.outerHTML.slice(0, 80)} is not focusable`);
  }
});

test('focused controls get a visible 2 px outline', () => {
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px solid/);
});

// Requirement 7.8: every button and form control has an accessible name.
test('buttons and fields have accessible names', () => {
  for (const button of document.querySelectorAll('button')) {
    const name = button.getAttribute('aria-label') ?? button.textContent.trim();
    // Icon slots are filled at runtime, so a named button must not rely on them.
    assert.ok(name.length > 0 || button.id === 'part-control' || button.closest('#part-control'), `unnamed button ${button.outerHTML.slice(0, 90)}`);
  }
  for (const field of document.querySelectorAll('input:not([type="hidden"]), select, textarea')) {
    const labelled = field.getAttribute('aria-label') || field.closest('label') ||
      (field.id && document.querySelector(`label[for="${field.id}"]`)) || field.getAttribute('aria-labelledby');
    assert.ok(labelled, `unlabelled field ${field.outerHTML.slice(0, 90)}`);
  }
  for (const image of document.querySelectorAll('img')) assert.ok(image.hasAttribute('alt'));
});

test('the tutorial overlay leaves the canvas interactive', () => {
  assert.match(css, /#tutorial-overlay\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /#tutorial-card\s*\{[^}]*pointer-events:\s*auto/);
});

test('the layout defines mobile, tablet and desktop breakpoints and 48 px touch targets', () => {
  assert.match(css, /max-width:\s*575\.98px/);
  assert.match(css, /min-width:\s*576px\)\s*and\s*\(max-width:\s*991\.98px/);
  assert.match(css, /min-width:\s*992px/);
  assert.match(css, /pointer:\s*coarse[\s\S]*min-height:\s*48px/);
});

test('the main menu has the five primary actions', () => {
  const actions = [...document.querySelectorAll('#main-menu .app-menu-grid [data-menu]')].map(button => button.dataset.menu);
  assert.deepEqual(actions, ['new', 'load', 'settings', 'help', 'examples']);
});
