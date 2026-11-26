export type GameLocale = 'en-US' | 'es-MX';

const storageKey = 'deon.locale';
let locale: GameLocale = 'en-US';
const englishText = new WeakMap<HTMLElement, string>();
const englishLabels = new WeakMap<HTMLElement, string>();

export function savedLocale(): GameLocale | undefined {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'en-US' || saved === 'es-MX') return saved;
  } catch {
    // Storage can be disabled even when the game is available.
  }
}

export function setLocale(next: GameLocale): void {
  locale = next;
}

export function rememberLocale(): void {
  try {
    localStorage.setItem(storageKey, locale);
  } catch {
    // The choice still applies to the current session.
  }
}

export function tr(english: string, spanish: string): string {
  return locale === 'es-MX' ? spanish : english;
}

export function localizeMarkup(root: HTMLElement): void {
  document.documentElement.lang = locale;
  for (const element of root.querySelectorAll<HTMLElement>('[data-es]')) {
    const english = englishText.get(element) ?? element.textContent ?? '';
    englishText.set(element, english);
    element.textContent = tr(english, element.dataset.es!);
  }
  for (const element of root.querySelectorAll<HTMLElement>('[data-es-label]')) {
    const english = englishLabels.get(element) ?? element.getAttribute('aria-label') ?? '';
    englishLabels.set(element, english);
    element.setAttribute('aria-label', tr(english, element.dataset.esLabel!));
  }
}
