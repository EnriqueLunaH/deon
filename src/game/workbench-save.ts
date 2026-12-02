import { Breadboard, breadboardIds, createPart, defaultBreadboardId, isAdjustable, partContacts, type BoardPart, type BreadboardId, type BreadboardLayout, type Contact } from './breadboard';
import { environmentKeys, environmentRanges, type CircuitEnvironment } from './component-models';
import { inventoryItems, itemKey } from './inventory';
import { currentLimitRange, defaultSupplySettings, type SupplySettings } from './power-supply';
import { voltageRange } from './voltage-knob';

const activeBoardKey = 'deon.active-breadboard';
const version = 1;

const itemsByKey = new Map(inventoryItems
  .filter(item => item.kind !== 'supply' && item.kind !== 'breadboard')
  .map(item => [itemKey(item), item]));

function storageKey(id: BreadboardId): string {
  return id === defaultBreadboardId ? 'deon.workbench' : `deon.workbench.${id}`;
}

export function loadActiveBreadboard(): BreadboardId {
  try {
    const saved = window.localStorage.getItem(activeBoardKey);
    return breadboardIds.find(id => id === saved) ?? defaultBreadboardId;
  } catch {
    return defaultBreadboardId;
  }
}

interface SavedPart {
  item: string;
  pins: number[];
  position?: number;
}

interface WorkbenchSave {
  version: typeof version;
  parts: SavedPart[];
  leads: { positive?: number; negative?: number };
  supply: SupplySettings;
  environment: CircuitEnvironment;
}

function record(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
}

function contactAt(contacts: readonly Contact[], id: unknown): Contact | undefined {
  if (typeof id === 'number' && Number.isInteger(id)) return contacts[id];
}

function restorePart(contacts: readonly Contact[], value: unknown): BoardPart | undefined {
  const saved = record(value);
  if (!saved || typeof saved.item !== 'string') return;
  const item = itemsByKey.get(saved.item);
  const ids = Array.isArray(saved.pins) ? saved.pins
    : saved.third === undefined ? [saved.first, saved.second] : [saved.first, saved.second, saved.third];
  const pins = Array.from(ids, id => contactAt(contacts, id));
  if (!item || !pins.every((pin): pin is Contact => pin !== undefined)) return;
  return createPart(item, pins);
}

function validSetting(value: unknown, min: number, max: number): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) return value;
}

export function loadWorkbench(layout: BreadboardLayout): { board: Breadboard; settings: SupplySettings } {
  return restoreWorkbench(layout, legacyWorkbench(layout.id));
}

export function legacyWorkbench(id: BreadboardId): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(storageKey(id)) ?? 'null');
  } catch {
    return null;
  }
}

export interface RestoreReport {
  valid: boolean;
  problems: string[];
}

export function restoreWorkbench(layout: BreadboardLayout, value: unknown) {
  const board = new Breadboard(layout);
  const saved = record(value);
  const report: RestoreReport = { valid: true, problems: [] };
  if (saved?.version !== version) {
    if (value !== null && value !== undefined) report.problems.push(`unsupported version ${String(saved?.version)}`);
    report.valid = value === null || value === undefined;
    return { board, settings: { ...defaultSupplySettings }, report };
  }
  const settings = restoreSupplySettings(saved.supply);

  if (Array.isArray(saved.parts)) {
    for (const [index, value] of saved.parts.entries()) {
      const part = restorePart(layout.contacts, value);
      if (!part) {
        const key = record(value)?.item;
        report.problems.push(itemsByKey.has(String(key)) ? `part ${index} has invalid pins` : `part ${index} has unknown item ${String(key)}`);
        continue;
      }
      if (!board.insertPart(part)) {
        report.problems.push(`part ${index} (${String(record(value)?.item)}) does not fit`);
        continue;
      }
      const position = record(value)?.position;
      if (part.kind === 'switch' && (position === 0 || position === 1)) board.setPosition(part, position);
      if (part.kind === 'potentiometer') board.setPosition(part, validSetting(position, 0, 1) ?? board.position(part));
    }
  }
  const leads = record(saved.leads);
  board.connectLead('positive', contactAt(layout.contacts, leads?.positive));
  board.connectLead('negative', contactAt(layout.contacts, leads?.negative));
  const environment = record(saved.environment);
  for (const key of environmentKeys) {
    const range = environmentRanges[key];
    board.environment[key] = validSetting(environment?.[key], range.min, range.max) ?? range.initial;
  }
  report.valid = report.problems.length === 0;
  return { board, settings, report };
}

export interface AutosaveTimers {
  setInterval(callback: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export const autosaveIntervalMs = 30_000;

// Saves at most once per interval, and only after a change.
export function createAutosave(save: () => boolean, timers: AutosaveTimers = globalThis as unknown as AutosaveTimers,
  intervalMs = autosaveIntervalMs) {
  let dirty = false;
  const flush = (): boolean => {
    if (!dirty) return true;
    const saved = save();
    if (saved) dirty = false;
    return saved;
  };
  const handle = timers.setInterval(flush, intervalMs);
  return {
    markDirty() { dirty = true; },
    markClean() { dirty = false; },
    get dirty() { return dirty; },
    flush,
    stop() { timers.clearInterval(handle); },
  };
}

export function restoreSupplySettings(value: unknown): SupplySettings {
  const settings = { ...defaultSupplySettings };
  const supply = record(value);
  const voltage = validSetting(supply?.voltage, voltageRange.min, voltageRange.max);
  const currentLimit = validSetting(supply?.currentLimit, currentLimitRange.min, currentLimitRange.max);
  settings.voltage = voltage ?? settings.voltage;
  settings.currentLimit = currentLimit ?? settings.currentLimit;
  settings.enabled = supply?.enabled === true && voltage !== undefined && currentLimit !== undefined;
  return settings;
}

export function encodeWorkbench(board: Breadboard, settings: SupplySettings) {
  const contactIds = new Map(board.layout.contacts.map((contact, index) => [contact, index]));
  const parts: SavedPart[] = [];
  for (const part of board.parts) {
    const pins = partContacts(part).map(pin => contactIds.get(pin));
    if (!pins.every((pin): pin is number => pin !== undefined)) return;
    parts.push({ item: itemKey(part), pins, position: isAdjustable(part) ? board.position(part) : undefined });
  }
  const encodeLeads = ({ positive, negative }: Breadboard['leads']) => ({
    positive: positive && contactIds.get(positive), negative: negative && contactIds.get(negative),
  });
  const data: WorkbenchSave = {
    version, parts, supply: settings, environment: board.environment,
    leads: encodeLeads(board.leads),
  };
  return data;
}

export function saveWorkbench(board: Breadboard, settings: SupplySettings): boolean {
  const data = encodeWorkbench(board, settings);
  if (!data) return false;
  try {
    window.localStorage.setItem(storageKey(board.layout.id), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
