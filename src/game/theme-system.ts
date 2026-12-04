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

// Light is the diorama at dusk: washi paper, warm ink, a teal shop awning and a
// red lantern accent. Dark is the same street at night. They match the --dio-*
// tokens in src/theme.css. Text pairs meet 4.5:1 (7:1 in high contrast) on both
// background and surface; tests/theme.test.mjs checks it.
export const palettes: Record<Theme, Palette> = {
  light: {
    background: '#fbf3e4', surface: '#fffaf1', text: '#3b2a20', textMuted: '#6b4f3d',
    primary: '#2b6f68', onPrimary: '#ffffff', success: '#2d6a37', error: '#a3302a',
    warning: '#7d5200', accent: '#a83a25', border: '#9a7350', focus: '#1c5fb8',
  },
  dark: {
    background: '#1f1a26', surface: '#2b2433', text: '#f6ead6', textMuted: '#d2bfa6',
    primary: '#7fd0c4', onPrimary: '#13211f', success: '#8fd69a', error: '#ff9a86',
    warning: '#f4c05a', accent: '#ff9a7c', border: '#9a8470', focus: '#8ab8ff',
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
