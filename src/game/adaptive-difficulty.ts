import { repairKinds, type RepairKind } from './repair-circuit';
import { JsonStorage } from './storage';

const storageKey = 'deon.failures';

export interface FailureRecord {
  count: number;
  lastAttempt: number;
  hintsShown: string[];
}

export class AdaptiveDifficultyManager {
  private failures = new Map<RepairKind, FailureRecord>();

  constructor(private readonly storage = new JsonStorage()) {
    this.load();
  }

  recordFailure(kind: RepairKind): number {
    const record = this.failures.get(kind) ?? { count: 0, lastAttempt: 0, hintsShown: [] };
    record.count++;
    record.lastAttempt = Date.now();
    this.failures.set(kind, record);
    this.save();
    return record.count;
  }

  getFailureCount(kind: RepairKind): number {
    return this.failures.get(kind)?.count ?? 0;
  }

  resetFailures(kind: RepairKind): void {
    this.failures.delete(kind);
    this.save();
  }

  shouldShowHint(kind: RepairKind): boolean { return this.getFailureCount(kind) >= 1; }
  shouldShowSchematic(kind: RepairKind): boolean { return this.getFailureCount(kind) >= 2; }
  shouldShowGhost(kind: RepairKind): boolean { return this.getFailureCount(kind) >= 3; }

  private save(): void {
    const data: Record<string, FailureRecord> = {};
    for (const [kind, record] of this.failures) data[kind] = record;
    this.storage.write(storageKey, data);
  }

  private load(): void {
    const saved = this.storage.read<Record<string, FailureRecord> | null>(storageKey, null);
    if (!saved) return;
    for (const [kind, record] of Object.entries(saved) as [RepairKind, FailureRecord][]) {
      if ((repairKinds as readonly string[]).includes(kind) && typeof record.count === 'number') {
        this.failures.set(kind, record);
      }
    }
  }
}
