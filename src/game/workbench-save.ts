import { Breadboard, contactRows, partContacts, type BoardPart, type Contact } from './breadboard';
import { inventoryItems, itemKey, type PartInventory, type StockItem } from './inventory';
import { currentLimitRange, defaultSupplySettings, type SupplySettings } from './power-supply';
import { voltageRange } from './voltage-knob';

const storageKey = 'deon.workbench';
const version = 1;

// Version 1 addresses contacts by their index in this breadboard layout.
const contacts = contactRows.flat();
const contactIds = new Map(contacts.map((contact, index) => [contact, index]));
const itemsByKey = new Map(inventoryItems.filter(item => item.kind !== 'supply').map(item => [itemKey(item), item]));

interface SavedPart {
  item: string;
  first: number;
  second: number;
}

interface WorkbenchSave {
  version: typeof version;
  parts: SavedPart[];
  leads: { positive?: number; negative?: number };
  supply: SupplySettings;
}

function record(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
}

function contactAt(id: unknown): Contact | undefined {
  if (typeof id === 'number' && Number.isInteger(id)) return contacts[id];
}

function restorePart(value: unknown): BoardPart | undefined {
  const saved = record(value);
  if (!saved || typeof saved.item !== 'string') return;
  const item: StockItem | undefined = itemsByKey.get(saved.item);
  const first = contactAt(saved.first);
  const second = contactAt(saved.second);
  if (!item || !first || !second) return;
  return item.kind === 'led' ? { ...item, anode: first, cathode: second } : { ...item, from: first, to: second };
}

function validSetting(value: unknown, min: number, max: number): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) return value;
}

export function loadWorkbench(inventory: PartInventory): { board: Breadboard; settings: SupplySettings } {
  const board = new Breadboard();
  const settings = { ...defaultSupplySettings };
  let saved: Record<string, unknown> | undefined;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw !== null) saved = record(JSON.parse(raw));
  } catch {
    return { board, settings };
  }
  if (saved?.version !== version) return { board, settings };

  if (Array.isArray(saved.parts)) {
    for (const value of saved.parts) {
      const part = restorePart(value);
      if (part && inventory.count(part) && board.insertPart(part)) inventory.take(part);
    }
  }
  const leads = record(saved.leads);
  board.connectLead('positive', contactAt(leads?.positive));
  board.connectLead('negative', contactAt(leads?.negative));

  const supply = record(saved.supply);
  const voltage = validSetting(supply?.voltage, voltageRange.min, voltageRange.max);
  const currentLimit = validSetting(supply?.currentLimit, currentLimitRange.min, currentLimitRange.max);
  settings.voltage = voltage ?? settings.voltage;
  settings.currentLimit = currentLimit ?? settings.currentLimit;
  settings.enabled = supply?.enabled === true && voltage !== undefined && currentLimit !== undefined;
  return { board, settings };
}

export function saveWorkbench(board: Breadboard, settings: SupplySettings): boolean {
  const parts: SavedPart[] = [];
  for (const part of board.parts) {
    const [a, b] = partContacts(part);
    const first = contactIds.get(a);
    const second = contactIds.get(b);
    if (first === undefined || second === undefined) return false;
    parts.push({ item: itemKey(part), first, second });
  }
  const { positive, negative } = board.leads;
  const data: WorkbenchSave = {
    version, parts, supply: settings,
    leads: {
      positive: positive && contactIds.get(positive),
      negative: negative && contactIds.get(negative),
    },
  };
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
