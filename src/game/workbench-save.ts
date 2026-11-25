import { Breadboard, breadboardIds, createPart, defaultBreadboardId, isAdjustable, partContacts, type BoardPart, type BreadboardId, type BreadboardLayout, type Contact } from './breadboard';
import { environmentRanges, type CircuitEnvironment } from './component-models';
import { inventoryItems, itemKey, type PartInventory, type StockItem } from './inventory';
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

export function saveActiveBreadboard(id: BreadboardId): boolean {
  try {
    window.localStorage.setItem(activeBoardKey, id);
    return true;
  } catch {
    return false;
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
  const item: StockItem | undefined = itemsByKey.get(saved.item);
  const ids = Array.isArray(saved.pins) ? saved.pins
    : saved.third === undefined ? [saved.first, saved.second] : [saved.first, saved.second, saved.third];
  const pins = Array.from(ids, id => contactAt(contacts, id));
  if (!item || !pins.every((pin): pin is Contact => pin !== undefined)) return;
  return createPart(item, pins);
}

function validSetting(value: unknown, min: number, max: number): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) return value;
}

export function loadWorkbench(inventory: PartInventory, layout: BreadboardLayout): { board: Breadboard; settings: SupplySettings } {
  const board = new Breadboard(layout);
  const settings = { ...defaultSupplySettings };
  let saved: Record<string, unknown> | undefined;
  try {
    const raw = window.localStorage.getItem(storageKey(layout.id));
    if (raw !== null) saved = record(JSON.parse(raw));
  } catch {
    return { board, settings };
  }
  if (saved?.version !== version) return { board, settings };

  if (Array.isArray(saved.parts)) {
    for (const value of saved.parts) {
      const part = restorePart(layout.contacts, value);
      if (!part || !inventory.count(part) || !board.insertPart(part)) continue;
      inventory.take(part);
      const position = record(value)?.position;
      if (part.kind === 'switch' && (position === 0 || position === 1)) board.setPosition(part, position);
      if (part.kind === 'potentiometer') board.setPosition(part, validSetting(position, 0, 1) ?? board.position(part));
    }
  }
  const leads = record(saved.leads);
  board.connectLead('positive', contactAt(layout.contacts, leads?.positive));
  board.connectLead('negative', contactAt(layout.contacts, leads?.negative));

  const supply = record(saved.supply);
  const voltage = validSetting(supply?.voltage, voltageRange.min, voltageRange.max);
  const currentLimit = validSetting(supply?.currentLimit, currentLimitRange.min, currentLimitRange.max);
  settings.voltage = voltage ?? settings.voltage;
  settings.currentLimit = currentLimit ?? settings.currentLimit;
  settings.enabled = supply?.enabled === true && voltage !== undefined && currentLimit !== undefined;
  const environment = record(saved.environment);
  for (const key of ['lux', 'celsius'] as const) {
    const range = environmentRanges[key];
    board.environment[key] = validSetting(environment?.[key], range.min, range.max) ?? range.initial;
  }
  return { board, settings };
}

export function saveWorkbench(board: Breadboard, settings: SupplySettings): boolean {
  const contactIds = new Map(board.layout.contacts.map((contact, index) => [contact, index]));
  const parts: SavedPart[] = [];
  for (const part of board.parts) {
    const pins = partContacts(part).map(pin => contactIds.get(pin));
    if (!pins.every((pin): pin is number => pin !== undefined)) return false;
    parts.push({ item: itemKey(part), pins, position: isAdjustable(part) ? board.position(part) : undefined });
  }
  const { positive, negative } = board.leads;
  const data: WorkbenchSave = {
    version, parts, supply: settings, environment: board.environment,
    leads: {
      positive: positive && contactIds.get(positive),
      negative: negative && contactIds.get(negative),
    },
  };
  try {
    window.localStorage.setItem(storageKey(board.layout.id), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
