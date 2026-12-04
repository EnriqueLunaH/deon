export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const storageKeys = {
  theme: 'deon.theme',
  textScale: 'deon.text-scale',
  tutorial: 'deon.tutorial',
  lampGuide: 'deon.lamp-guide-skipped',
  repairs: 'deon.repairs',
  achievements: 'deon.achievements',
  analytics: 'deon.analytics',
  analyticsEvents: 'deon.analytics-events',
  repairVisuals: 'deon.repair-visuals',
  failures: 'deon.failures',
  daily: 'deon.daily',
  nightmares: 'deon.nightmares',
} as const;

export type StorageKey = typeof storageKeys[keyof typeof storageKeys];

export type WriteResult = { ok: true } | { ok: false; reason: 'quota' | 'unavailable' };

const memory = new Map<string, string>();
const memoryBackend: StorageBackend = {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: key => void memory.delete(key),
};

export function browserStorage(): StorageBackend {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // Storage can be blocked by privacy settings.
  }
  return memoryBackend;
}

export function isQuotaError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: number }).code;
  return error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
}

export class JsonStorage {
  constructor(private readonly backend: StorageBackend = browserStorage()) {}

  read<T>(key: string, fallback: T): T {
    try {
      const raw = this.backend.getItem(key);
      return raw === null ? fallback : JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  write(key: string, value: unknown): WriteResult {
    try {
      this.backend.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: isQuotaError(error) ? 'quota' : 'unavailable' };
    }
  }

  remove(key: string): void {
    try {
      this.backend.removeItem(key);
    } catch {
      // Nothing to remove when storage is unavailable.
    }
  }
}

