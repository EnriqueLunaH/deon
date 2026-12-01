import { Breadboard, breadboardIds, breadboardLayouts } from './breadboard';
import { batterySpecs } from './component-models';
import { itemLabel, type InventoryItem } from './inventory';
import { tr } from './locale';
import { defaultSupplySettings, type SupplySettings } from './power-supply';
import { encodeWorkbench, legacyWorkbench, loadActiveBreadboard, restoreSupplySettings, restoreWorkbench } from './workbench-save';
import { matSize, supplySize, batterySize } from './worktable';

export type BenchItem = Extract<InventoryItem, { kind: 'breadboard' | 'supply' | 'battery' }>;
export type MatPosition = { x: number; z: number };
type Equipment<T extends BenchItem> = { id: number; item: T; position: MatPosition };
export type BenchBoard = Equipment<Extract<BenchItem, { kind: 'breadboard' }>> & { board: Breadboard; sourceId?: number };
export type BenchSource = Equipment<Exclude<BenchItem, { kind: 'breadboard' }>> & { settings: SupplySettings };
export type BenchEquipment = BenchBoard | BenchSource;

const storageKey = 'deon.bench-layout';

export function benchSize(item: BenchItem) {
  if (item.kind === 'breadboard') return breadboardLayouts[item.model].size;
  return item.kind === 'supply' ? supplySize : batterySize;
}

export function benchName({ id, item }: BenchEquipment): string {
  if (item.kind === 'breadboard') return tr(`Board ${id} · ${item.model}`, `Protoboard ${id} · ${item.model}`);
  if (item.kind === 'battery') return item.pack === '9v'
    ? tr(`Battery ${id} · NiMH`, `Batería ${id} · NiMH`) : tr(`Battery ${id} · AA`, `Pilas ${id} · AA`);
  return `${itemLabel(item)} ${id}`;
}

export function batteryOhms(source?: BenchSource): number | undefined {
  if (source?.item.kind === 'battery') return batterySpecs[source.item.pack].ohms;
}

function batterySettings(item: Extract<BenchItem, { kind: 'battery' }>): SupplySettings {
  return { ...defaultSupplySettings, enabled: true, voltage: batterySpecs[item.pack].voltage };
}

function isBenchItem(value: unknown): value is BenchItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<BenchItem>;
  return item.kind === 'supply' || (item.kind === 'breadboard' && breadboardIds.some(id => id === item.model)) ||
    (item.kind === 'battery' && (item.pack === '9v' || item.pack === '2aa'));
}

export function createBenchLayout() {
  const boards: BenchBoard[] = [];
  const sources: BenchSource[] = [];
  let activeId = 1;

  function fits(item: BenchItem, { x, z }: MatPosition, moving?: BenchEquipment): boolean {
    const { width, depth } = benchSize(item);
    if (!Number.isFinite(x) || !Number.isFinite(z) ||
        Math.abs(x) + width / 2 > matSize.width / 2 || Math.abs(z) + depth / 2 > matSize.depth / 2) return false;
    return ![...boards, ...sources].some(placed => {
      const size = benchSize(placed.item);
      return placed !== moving && Math.abs(x - placed.position.x) < (width + size.width) / 2 + 0.015 &&
        Math.abs(z - placed.position.z) < (depth + size.depth) / 2 + 0.015;
    });
  }

  function add(item: BenchItem, position: MatPosition): BenchEquipment {
    if (item.kind === 'breadboard') {
      const entry = { id: nextId(boards), item, position, board: new Breadboard(breadboardLayouts[item.model]) };
      boards.push(entry);
      return entry;
    }
    const entry = { id: nextId(sources), item, position,
      settings: item.kind === 'battery' ? batterySettings(item) : { ...defaultSupplySettings } };
    sources.push(entry);
    return entry;
  }

  function save(): boolean {
    const saved = boards.map(({ id, board, item, position, sourceId }) => ({ id, item, position, sourceId,
      circuit: encodeWorkbench(board, { ...defaultSupplySettings }) }));
    if (saved.some(entry => !entry.circuit)) return false;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, boards: saved, sources, activeId }));
      return true;
    } catch {
      return false;
    }
  }

  function nextId(entries: readonly BenchEquipment[]): number {
    return (entries[entries.length - 1]?.id ?? 0) + 1;
  }

  function validId(id: number, entries: readonly BenchEquipment[]): boolean {
    return Number.isSafeInteger(id) && id >= nextId(entries);
  }

  function restore(): boolean {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null');
      if (saved?.version !== 1 || !Array.isArray(saved.boards) || !Array.isArray(saved.sources)) return false;
      const claimed = new Set<number>();
      for (const value of saved.sources) {
        const item: unknown = value?.item;
        if (!isBenchItem(item) || item.kind === 'breadboard' || !validId(value.id, sources) || !value.position || !fits(item, value.position)) continue;
        sources.push({ id: value.id, item, position: value.position,
          settings: item.kind === 'battery' ? batterySettings(item) : restoreSupplySettings(value.settings) });
      }
      for (const value of saved.boards) {
        const item: unknown = value?.item;
        if (!isBenchItem(item) || item.kind !== 'breadboard' || !validId(value.id, boards) || !value.position || !fits(item, value.position)) continue;
        const { board } = restoreWorkbench(breadboardLayouts[item.model], value.circuit);
        const sourceId = sources.find(source => source.id === value.sourceId && !claimed.has(source.id))?.id;
        if (sourceId === undefined) {
          board.connectLead('positive');
          board.connectLead('negative');
        } else claimed.add(sourceId);
        boards.push({ id: value.id, item, position: value.position, board, sourceId });
      }
      activeId = boards.find(entry => entry.id === saved.activeId)?.id ?? boards[0]?.id ?? 1;
      return boards.length > 0;
    } catch {
      return false;
    }
  }

  if (!restore()) {
    boards.length = sources.length = 0;
    const active = loadActiveBreadboard();
    const models = [active, ...breadboardIds.filter(id => id !== active && legacyWorkbench(id))];
    for (const [index, model] of models.entries()) {
      const { board, settings } = restoreWorkbench(breadboardLayouts[model], legacyWorkbench(model));
      const x = index === 0 ? 0 : index === 1 ? -0.66 : 0.66;
      boards.push({ id: index + 1, item: { kind: 'breadboard', model }, position: { x, z: 0.23 }, board, sourceId: index + 1 });
      sources.push({ id: index + 1, item: { kind: 'supply' }, position: { x: x + 0.255, z: 0.19 }, settings });
    }
    save();
  }

  return {
    boards, sources, fits, add, save,
    get activeBoard() { return boards.find(entry => entry.id === activeId) ?? boards[0]; },
    activate(entry: BenchBoard) {
      if (activeId === entry.id) return;
      activeId = entry.id;
      save();
    },
    sourceFor(entry: BenchBoard) { return sources.find(source => source.id === entry.sourceId); },
    boardFor(source: BenchSource) { return boards.find(entry => entry.sourceId === source.id); },
    link(entry: BenchBoard, source?: BenchSource): boolean {
      if (source && boards.some(other => other !== entry && other.sourceId === source.id)) return false;
      if (entry.sourceId === source?.id) return true;
      entry.board.connectLead('positive');
      entry.board.connectLead('negative');
      entry.sourceId = source?.id;
      return true;
    },
  };
}

export type BenchLayout = ReturnType<typeof createBenchLayout>;
