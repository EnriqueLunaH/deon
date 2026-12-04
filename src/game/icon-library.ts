// 24 × 24 stroke icons drawn with currentColor so they follow the theme.
const paths = {
  // UI
  new: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v6M9 14h6"/>',
  load: '<path d="M3 7h6l2 2h10v10H3z"/><path d="M12 17v-5M9.5 14.5 12 12l2.5 2.5"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  delete: '<path d="M4 7h16M10 7V4h4v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  // Circuit
  'component-select': '<path d="M5 3l12 9-5 1-2 5z"/>',
  place: '<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  'delete-connection': '<path d="M3 12h5M16 12h5M9 8l6 8M15 8l-6 8"/>',
  // Workbench tools
  'place-part': '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5M14 11.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3 15.5a1.6 1.6 0 0 1 2.6-1.8L8 16"/>',
  'move-part': '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  continuity: '<path d="M3 12h4M17 12h4"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><path d="M5 7c2.5-3 11.5-3 14 0"/>',
  voltmeter: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8v4H8zM9 15h.01M15 15h.01M12 15v3"/>',
  'read-point': '<path d="M5 19 13 11"/><path d="m13 11 3-6 3 3-6 3z"/><circle cx="5" cy="19" r="1.5"/>',
  'current-flow': '<path d="M3 8h13M12 4l4 4-4 4M21 16H8M12 12l-4 4 4 4"/>',
  'node-voltage': '<path d="M13 3 6 13h5l-1 8 7-10h-5z"/>',
  power: '<path d="M12 3v8"/><path d="M6.3 7.3a8 8 0 1 0 11.4 0"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  // Status
  success: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  warning: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  loading: '<path d="M12 3a9 9 0 1 0 9 9"/>',
  // Mode
  'dark-mode': '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  'light-mode': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  'high-contrast': '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
  // Social and export
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  export: '<path d="M12 15V3M8 7l4-4 4 4M4 15v6h16v-6"/>',
  import: '<path d="M12 3v12M8 11l4 4 4-4M4 15v6h16v-6"/>',
  print: '<path d="M6 9V3h12v6M6 18H4v-8h16v8h-2M7 14h10v7H7z"/>',
} as const;

export type IconName = keyof typeof paths;
export const iconNames = Object.keys(paths) as IconName[];

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

export function getIcon(name: IconName, label?: string): string {
  const body = paths[name];
  if (!body) throw new Error(`Unknown icon: ${String(name)}`);
  const a11y = label ? `role="img" aria-label="${escapeAttribute(label)}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="deon-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
}

export function iconElement(name: IconName, label?: string): Element {
  const template = document.createElement('template');
  template.innerHTML = getIcon(name, label);
  return template.content.firstElementChild!;
}
