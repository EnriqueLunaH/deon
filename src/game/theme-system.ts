import { JsonStorage, storageKeys } from './storage';

export const themes = ['light', 'dark', 'high-contrast'] as const;
export type Theme = typeof themes[number];

export interface Palette {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  success: string;
  error: string;
  warning: string;
  accent: string;
  border: string;
  focus: string;
}

// Light keeps Deon's original greens. Text pairs meet 4.5:1 (7:1 in high
// contrast) on both background and surface; tests/contrast.test.mjs checks it.
export const palettes: Record<Theme, Palette> = {
  light: {
    background: '#f7f8f1', surface: '#ffffff', text: '#203934', textMuted: '#46605a',
    primary: '#2a514f', onPrimary: '#ffffff', success: '#2d6a37', error: '#a3302a',
    warning: '#7d5200', accent: '#ab392e', border: '#6f8a80', focus: '#1c5fb8',
  },
  dark: {
    background: '#101a18', surface: '#1a2825', text: '#e6efe9', textMuted: '#b6c7bf',
    primary: '#8fd3c2', onPrimary: '#0d1f1c', success: '#7fd690', error: '#ff8f86',
    warning: '#f2c45a', accent: '#ff9a8c', border: '#7d978e', focus: '#8ab8ff',
  },
  'high-contrast': {
    background: '#000000', surface: '#000000', text: '#ffffff', textMuted: '#ffffff',
    primary: '#ffff00', onPrimary: '#000000', success: '#00ff66', error: '#ff8a8a',
    warning: '#ffd000', accent: '#00ffff', border: '#ffffff', focus: '#ffff00',
  },
};

export const themeTransitionMs = 200;

function cssName(key: string): string {
  return `--deon-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
}

export function isTheme(value: unknown): value is Theme {
  return themes.some(theme => theme === value);
}

export class ThemeSystem {
  private current: Theme;

  constructor(private readonly storage = new JsonStorage(), private readonly root?: HTMLElement) {
    const saved = storage.read<unknown>(storageKeys.theme, 'light');
    this.current = isTheme(saved) ? saved : 'light';
  }

  getTheme(): Theme {
    return this.current;
  }

  setTheme(theme: Theme): boolean {
    this.current = theme;
    this.apply();
    return this.storage.write(storageKeys.theme, theme).ok;
  }

  apply(): void {
    const root = this.root ?? (typeof document === 'undefined' ? undefined : document.documentElement);
    if (!root) return;
    root.dataset.theme = this.current;
    root.style.setProperty('--deon-theme-transition', `${themeTransitionMs}ms`);
    root.style.colorScheme = this.current === 'light' ? 'light' : 'dark';
    for (const [key, value] of Object.entries(palettes[this.current])) root.style.setProperty(cssName(key), value);
  }
}
