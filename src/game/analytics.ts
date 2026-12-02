import { JsonStorage, storageKeys } from './storage';

export type AnalyticsEvent =
  | { type: 'feature'; name: string; at: number }
  | { type: 'error'; code: string; at: number }
  | { type: 'page-load'; ms: number; at: number }
  | { type: 'session'; seconds: number; at: number };

const maximumEvents = 500;

// Opt-in, off by default. Events stay in this browser and hold no identifiers.
// Sending them is blocked until an endpoint exists (decision D7).
export class LocalAnalytics {
  private on: boolean;
  private readonly started = Date.now();

  constructor(private readonly storage = new JsonStorage()) {
    this.on = storage.read<unknown>(storageKeys.analytics, false) === true;
  }

  get enabled(): boolean {
    return this.on;
  }

  setEnabled(enabled: boolean): void {
    this.on = enabled;
    this.storage.write(storageKeys.analytics, enabled);
    if (!enabled) this.storage.remove(storageKeys.analyticsEvents);
  }

  events(): AnalyticsEvent[] {
    const saved = this.storage.read<unknown>(storageKeys.analyticsEvents, []);
    return Array.isArray(saved) ? saved as AnalyticsEvent[] : [];
  }

  private record(event: AnalyticsEvent): void {
    if (!this.on) return;
    this.storage.write(storageKeys.analyticsEvents, [...this.events(), event].slice(-maximumEvents));
  }

  feature(name: string): void {
    this.record({ type: 'feature', name, at: Date.now() });
  }

  error(code: string): void {
    this.record({ type: 'error', code, at: Date.now() });
  }

  pageLoad(): void {
    const entry = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
    const ms = entry ? entry.loadEventEnd || entry.domContentLoadedEventEnd : performance.now();
    this.record({ type: 'page-load', ms: Math.round(ms), at: Date.now() });
  }

  endSession(): void {
    this.record({ type: 'session', seconds: Math.round((Date.now() - this.started) / 1000), at: Date.now() });
  }
}
