import { isTheme, ThemeSystem } from './theme-system';
import { JsonStorage, storageKeys } from './storage';

export const textScales = [75, 100, 125, 150] as const;
export type TextScale = typeof textScales[number];

export function loadTextScale(storage = new JsonStorage()): TextScale {
  const saved = storage.read<unknown>(storageKeys.textScale, 100);
  return textScales.find(scale => scale === saved) ?? 100;
}

export function applyTextScale(scale: TextScale, root: HTMLElement = document.documentElement): void {
  root.style.fontSize = `${scale}%`;
  root.dataset.textScale = String(scale);
}

export function setTextScale(scale: TextScale, storage = new JsonStorage(), root?: HTMLElement): boolean {
  applyTextScale(scale, root);
  return storage.write(storageKeys.textScale, scale).ok;
}

export function mountSettingsPanel(dialog: HTMLDialogElement, theme: ThemeSystem, handlers: {
  loadDemo: () => void;
  analytics: { get enabled(): boolean; setEnabled(enabled: boolean): void };
}, storage = new JsonStorage()) {
  const radios = [...dialog.querySelectorAll<HTMLInputElement>('input[name="theme"]')];
  const scale = dialog.querySelector<HTMLSelectElement>('#text-scale')!;
  const analytics = dialog.querySelector<HTMLInputElement>('#analytics-toggle')!;

  function sync(): void {
    for (const radio of radios) radio.checked = radio.value === theme.getTheme();
    scale.value = String(loadTextScale(storage));
    analytics.checked = handlers.analytics.enabled;
  }

  for (const radio of radios) {
    radio.addEventListener('change', () => {
      if (radio.checked && isTheme(radio.value)) theme.setTheme(radio.value);
    });
  }
  scale.addEventListener('change', () => {
    const value = textScales.find(option => String(option) === scale.value);
    if (value) setTextScale(value, storage);
  });
  analytics.addEventListener('change', () => handlers.analytics.setEnabled(analytics.checked));
  dialog.querySelector('#settings-load-demo')!.addEventListener('click', () => {
    dialog.close();
    handlers.loadDemo();
  });
  return { sync };
}
