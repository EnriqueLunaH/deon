import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { contrastRatio, loadModules, memoryBackend } from './helpers.mjs';

const { ThemeSystem, themes, palettes, JsonStorage } = await loadModules('/src/game/theme-system.ts', '/src/game/storage.ts');

// Property 3: Theme Persistence Round-Trip (requirement 3.4).
test('a saved theme is restored by a new instance on the same storage', () => {
  fc.assert(fc.property(fc.array(fc.constantFrom(...themes), { minLength: 1, maxLength: 8 }), sequence => {
    const backend = memoryBackend();
    const system = new ThemeSystem(new JsonStorage(backend));
    for (const theme of sequence) assert.equal(system.setTheme(theme), true);
    const restored = new ThemeSystem(new JsonStorage(backend));
    assert.equal(restored.getTheme(), sequence.at(-1));
  }));
});

test('corrupt or unknown saved themes fall back to light', () => {
  const backend = memoryBackend();
  backend.setItem('deon.theme', '{not json');
  assert.equal(new ThemeSystem(new JsonStorage(backend)).getTheme(), 'light');
  backend.setItem('deon.theme', '"neon"');
  assert.equal(new ThemeSystem(new JsonStorage(backend)).getTheme(), 'light');
});

test('storage quota failures are reported instead of thrown', () => {
  const backend = memoryBackend();
  backend.setItem = () => {
    const error = new Error('full');
    error.name = 'QuotaExceededError';
    throw error;
  };
  const storage = new JsonStorage(backend);
  assert.deepEqual(storage.write('deon.theme', 'dark'), { ok: false, reason: 'quota' });
  assert.equal(new ThemeSystem(storage).setTheme('dark'), false);
});

// Property 4: WCAG AA Contrast Compliance (requirements 3.7, 7.4, 7.5).
test('every theme meets its text and graphic contrast minimums', () => {
  for (const theme of themes) {
    const p = palettes[theme];
    const text = theme === 'high-contrast' ? 7 : 4.5;
    const pairs = [
      ['text', p.text, p.background], ['text', p.text, p.surface],
      ['text', p.textMuted, p.background], ['text', p.textMuted, p.surface],
      ['text', p.onPrimary, p.primary],
      ['text', p.error, p.background], ['text', p.error, p.surface],
      ['text', p.success, p.background], ['text', p.warning, p.background],
      ['text', p.accent, p.background],
      ['graphic', p.border, p.background], ['graphic', p.focus, p.background], ['graphic', p.primary, p.background],
    ];
    for (const [kind, foreground, background] of pairs) {
      const ratio = contrastRatio(foreground, background);
      const minimum = kind === 'text' ? text : 3;
      assert.ok(ratio >= minimum, `${theme}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`);
    }
  }
});
