import { breadboardIds, breadboardLayouts, type Breadboard, type BreadboardId } from './breadboard';
import { tr } from './locale';
import type { SupplySettings } from './power-supply';
import { encodeWorkbench, restoreWorkbench } from './workbench-save';

export const exportFormat = 'deon-circuit';
export const exportVersion = 1;
export const shareHashKey = 'circuit';

export interface CircuitExport {
  format: typeof exportFormat;
  version: typeof exportVersion;
  name: string;
  notes: string;
  created: string;
  modified: string;
  layout: BreadboardId;
  circuit: NonNullable<ReturnType<typeof encodeWorkbench>>;
}

export type ImportResult =
  | { ok: true; board: Breadboard; settings: SupplySettings; name: string; notes: string; problems: string[] }
  | { ok: false; code: 'LOAD001' | 'LOAD002'; problems: string[] };

export function exportCircuit(board: Breadboard, settings: SupplySettings, meta: { name?: string; notes?: string; created?: string } = {},
  now = new Date()): CircuitExport | undefined {
  const circuit = encodeWorkbench(board, settings);
  if (!circuit) return;
  const stamp = now.toISOString();
  return {
    format: exportFormat, version: exportVersion,
    name: meta.name?.trim() || tr('Untitled circuit', 'Circuito sin nombre'),
    notes: meta.notes?.trim() ?? '',
    created: meta.created ?? stamp, modified: stamp,
    layout: board.layout.id, circuit,
  };
}

export function importCircuit(value: unknown, expectedLayout?: BreadboardId): ImportResult {
  let data = value;
  if (typeof value === 'string') {
    try {
      data = JSON.parse(value);
    } catch {
      return { ok: false, code: 'LOAD001', problems: ['not JSON'] };
    }
  }
  const record = data && typeof data === 'object' ? data as Partial<CircuitExport> : undefined;
  if (record?.format !== exportFormat || record.version !== exportVersion || !record.circuit) {
    return { ok: false, code: 'LOAD001', problems: ['missing Deon circuit data'] };
  }
  const layoutId = breadboardIds.find(id => id === record.layout);
  if (!layoutId) return { ok: false, code: 'LOAD001', problems: [`unknown board ${String(record.layout)}`] };
  if (expectedLayout && layoutId !== expectedLayout) return { ok: false, code: 'LOAD002', problems: [`board ${layoutId}, expected ${expectedLayout}`] };
  const { board, settings, report } = restoreWorkbench(breadboardLayouts[layoutId], record.circuit);
  if (record.circuit.parts?.length && board.parts.length === 0) return { ok: false, code: 'LOAD001', problems: report.problems };
  return {
    ok: true, board, settings, problems: report.problems,
    name: typeof record.name === 'string' ? record.name : '', notes: typeof record.notes === 'string' ? record.notes : '',
  };
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
}

// Links carry the whole circuit in the URL hash, so they need no server and do not expire.
export function shareUrl(data: CircuitExport, base: string): string {
  const url = new URL(base);
  url.hash = `${shareHashKey}=${toBase64Url(JSON.stringify(data))}`;
  return url.toString();
}

export function parseShareHash(hash: string): ImportResult | undefined {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const encoded = params.get(shareHashKey);
  if (!encoded) return;
  try {
    return importCircuit(fromBase64Url(encoded));
  } catch {
    return { ok: false, code: 'LOAD001', problems: ['damaged link'] };
  }
}

export function socialShareLinks(url: string, name: string) {
  const message = tr(`I built “${name}” on a breadboard in Deon. Open it here:`, `Armé «${name}» en una protoboard en Deon. Ábrelo aquí:`);
  return [
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}` },
    { id: 'x', label: 'X (Twitter)', href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${encodeURIComponent(url)}` },
    // Discord has no share URL; the message is copied for pasting.
    { id: 'discord', label: 'Discord', text: `${message} ${url}` },
  ];
}

export function downloadText(filename: string, text: string, type = 'application/json'): void {
  downloadBlob(filename, new Blob([text], { type }));
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fileSafeName(name: string): string {
  return (name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'circuit').slice(0, 48);
}
