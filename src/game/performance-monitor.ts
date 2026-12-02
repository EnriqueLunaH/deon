// Non-standard browser APIs, feature-detected before use.
type MemoryInfo = { usedJSHeapSize: number };
type BatteryInfo = { level: number; charging: boolean; addEventListener(type: string, listener: () => void): void };

export const memoryWarningBytes = 150 * 1024 * 1024;
export const lowBatteryLevel = 0.2;

export interface PerformanceSignals {
  reducedMotion: boolean;
  memoryBytes?: number;
  battery?: { level: number; charging: boolean };
}

export function needsPerformanceMode({ reducedMotion, memoryBytes, battery }: PerformanceSignals): boolean {
  return reducedMotion || (memoryBytes ?? 0) > memoryWarningBytes ||
    (battery !== undefined && !battery.charging && battery.level <= lowBatteryLevel);
}

let performanceMode = false;
const listeners = new Set<(enabled: boolean) => void>();

export function isPerformanceMode(): boolean {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  return performanceMode;
}

export function onPerformanceModeChange(listener: (enabled: boolean) => void): void {
  listeners.add(listener);
}

export function mountPerformanceMonitor(onWarning: (message: { memoryMb?: number; frameMs: number }) => void) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let battery: { level: number; charging: boolean } | undefined;
  let frames = 0;
  let frameTotal = 0;
  let warnedMemory = false;

  const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryInfo> };
  nav.getBattery?.().then(info => {
    const read = () => { battery = { level: info.level, charging: info.charging }; };
    read();
    info.addEventListener('levelchange', read);
    info.addEventListener('chargingchange', read);
  }).catch(() => {});

  function memoryBytes(): number | undefined {
    const memory = (performance as Performance & { memory?: MemoryInfo }).memory;
    return memory?.usedJSHeapSize;
  }

  function evaluate(): void {
    const memory = memoryBytes();
    const next = needsPerformanceMode({ reducedMotion: motion.matches, memoryBytes: memory, battery });
    const frameMs = frames ? frameTotal / frames : 0;
    if (memory !== undefined && memory > memoryWarningBytes && !warnedMemory) {
      warnedMemory = true;
      onWarning({ memoryMb: Math.round(memory / 1048576), frameMs });
    }
    if (next) console.info(`Deon performance mode: ${frameMs.toFixed(1)} ms per frame, ${memory ? `${Math.round(memory / 1048576)} MB` : 'memory unknown'}.`);
    frames = frameTotal = 0;
    if (next !== performanceMode) {
      performanceMode = next;
      for (const listener of listeners) listener(next);
    }
  }

  const timer = window.setInterval(evaluate, 5000);
  motion.addEventListener('change', evaluate);
  return {
    frame(deltaSeconds: number) {
      frames++;
      frameTotal += deltaSeconds * 1000;
    },
    stop() { window.clearInterval(timer); },
  };
}
