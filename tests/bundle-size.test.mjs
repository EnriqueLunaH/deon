import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';

const assets = new URL('../dist/assets/', import.meta.url);

// Requirement 6.5: the entry chunk stays under 400 KB gzipped. Run `npm run build` first.
test('the gzipped entry chunk is under 400 KB', { skip: !existsSync(assets) && 'dist has not been built' }, () => {
  const files = readdirSync(assets).filter(file => file.endsWith('.js'));
  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const entry = files.find(file => html.includes(file));
  assert.ok(entry, 'entry chunk referenced by dist/index.html');
  const size = gzipSync(readFileSync(new URL(entry, assets))).length;
  assert.ok(size < 400 * 1024, `${entry} is ${(size / 1024).toFixed(1)} KB gzipped`);
  // Help, examples and challenges load on demand.
  for (const lazy of ['help-system', 'example-circuits', 'challenges']) {
    assert.ok(files.some(file => file.startsWith(`${lazy}-`)), `${lazy} is a separate chunk`);
  }
});
