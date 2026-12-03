import { repairKinds, type RepairKind } from './repair-circuit';
import { JsonStorage } from './storage';

export type RepairObjectState = 'broken' | 'partial' | 'working' | 'assisted';

export interface RepairVisualRecord {
  state: RepairObjectState;
  assisted: boolean;
  completedAt?: number;
}

const storageKey = 'deon.repair-visuals';
const kinds: readonly RepairKind[] = repairKinds;

type Handler = (kind: RepairKind, state: RepairObjectState) => void;

export class RepairVisualManager {
  private records = new Map<RepairKind, RepairVisualRecord>();
  private listeners = new Set<Handler>();

  constructor(private readonly storage = new JsonStorage()) {
    this.load();
  }

  getState(kind: RepairKind): RepairVisualRecord {
    return this.records.get(kind) ?? { state: 'working', assisted: false };
  }

  setState(kind: RepairKind, state: RepairObjectState, assisted = false): void {
    const record: RepairVisualRecord = {
      state,
      assisted,
      completedAt: state === 'broken' ? undefined : this.getState(kind).completedAt,
    };
    if (state === 'working' || state === 'assisted') record.completedAt = Date.now();
    this.records.set(kind, record);
    this.save();
    for (const listener of this.listeners) listener(kind, record.state);
  }

  onChange(listener: Handler): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private save(): void {
    const data: Record<string, RepairVisualRecord> = {};
    for (const [kind, record] of this.records) data[kind] = record;
    this.storage.write(storageKey, data);
  }

  private load(): void {
    const saved = this.storage.read<Record<string, RepairVisualRecord> | null>(storageKey, null);
    if (!saved) return;
    for (const kind of kinds) {
      const record = saved[kind];
      if (record && ['broken', 'partial', 'working', 'assisted'].includes(record.state)) {
        this.records.set(kind, record);
      }
    }
  }
}
