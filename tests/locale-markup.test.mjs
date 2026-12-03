import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/check-locale.mjs', import.meta.url));
const indexHtml = fileURLToPath(new URL('../index.html', import.meta.url));
const check = file => spawnSync(process.execPath, [script, file], { encoding: 'utf8' });

test('every English string in index.html has an es-MX translation', () => {
  const result = check(indexHtml);
  assert.equal(result.status, 0, result.stderr);
});

test('the locale check reports untranslated text and labels', () => {
  const planted = readFileSync(indexHtml, 'utf8').replace('<button id="repair-test-run"',
    '<button id="probe" aria-label="Probe label">Untranslated probe</button><button id="repair-test-run"');
  const file = join(mkdtempSync(join(tmpdir(), 'deon-locale-')), 'index.html');
  writeFileSync(file, planted);
  const result = check(file);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Untranslated probe/);
  assert.match(result.stderr, /aria-label "Probe label"/);
});
