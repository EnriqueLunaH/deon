// Checks that every piece of English copy in index.html has a Spanish (es-MX) counterpart.
// localizeMarkup() in src/game/locale.ts swaps text from data-es and aria-label from data-es-label.
// Exit code 1 lists each element that is missing its translation, so a Kiro hook can hand it to the agent.
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const file = process.argv[2] ?? new URL('../index.html', import.meta.url);
const { document } = new JSDOM(readFileSync(file, 'utf8')).window;

// Text that reads the same in both languages, or is not shown as prose.
const skipTags = new Set(['SCRIPT', 'STYLE', 'TITLE', 'KBD', 'CODE', 'svg']);
const sameInBothLanguages = /^(Deon|[A-Z]{1,3}\d*|[\d\s.,:×+\-−–—/%°µΩ⎓()]+|[A-Z]?[\d.]+\s?(V|mA|Ω|kΩ|µF|nF|pF|mm|ms|s)?)$/u;

function translated(element) {
  // Stop at <body>: <html lang> sets the page default and does not mark copy as intentional.
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    if (node.hasAttribute?.('data-es')) return true;
    if (node.hasAttribute?.('data-no-translate')) return true;
    // Copy already written in one language on purpose, such as each option on the language picker.
    if (node.hasAttribute?.('lang')) return true;
  }
  return false;
}

function describe(element) {
  const id = element.id ? `#${element.id}` : '';
  const classes = element.classList.length ? `.${[...element.classList].join('.')}` : '';
  return `<${element.tagName.toLowerCase()}${id}${classes}>`;
}

const problems = [];
const walker = document.createTreeWalker(document.body, 4 /* NodeFilter.SHOW_TEXT */);
for (let node = walker.nextNode(); node; node = walker.nextNode()) {
  const text = node.textContent.replace(/\s+/g, ' ').trim();
  const parent = node.parentElement;
  if (!text || !/\p{L}{2,}/u.test(text) || sameInBothLanguages.test(text)) continue;
  if ([...ancestors(parent)].some(element => skipTags.has(element.tagName))) continue;
  if (!translated(parent)) problems.push(`${describe(parent)} text "${text}" has no data-es`);
}
for (const element of document.querySelectorAll('[aria-label]')) {
  const label = element.getAttribute('aria-label');
  if (/\p{L}{2,}/u.test(label) && !sameInBothLanguages.test(label) && !element.hasAttribute('data-es-label')) {
    problems.push(`${describe(element)} aria-label "${label}" has no data-es-label`);
  }
}

function* ancestors(element) {
  for (let node = element; node; node = node.parentElement) yield node;
}

if (problems.length) {
  console.error(`index.html has ${problems.length} untranslated string(s). Add data-es or data-es-label with the es-MX text:`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log('index.html: every English string has an es-MX translation.');
