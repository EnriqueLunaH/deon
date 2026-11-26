import { partContacts, type Breadboard, type Contact, type Led, type Pushbutton } from './breadboard';
import { checkCircuit, testPushbutton, type CircuitDiagnostic } from './circuit-diagnostics';
import { itemLabel } from './inventory';
import type { SupplyReadback, SupplySettings } from './power-supply';

export function mountProblemsPanel(dialog: HTMLDialogElement, locate: (contacts: readonly Contact[]) => void) {
  const panel = dialog.querySelector<HTMLElement>('#problems-panel')!;
  const summary = panel.querySelector<HTMLElement>('#problems-summary')!;
  const list = panel.querySelector<HTMLElement>('#problems-list')!;
  const test = panel.querySelector<HTMLDetailsElement>('#problems-test')!;
  const switchSelect = panel.querySelector<HTMLSelectElement>('#problems-switch')!;
  const ledSelect = panel.querySelector<HTMLSelectElement>('#problems-led')!;
  const result = panel.querySelector<HTMLElement>('#problems-test-result')!;
  let switches: Pushbutton[] = [];
  let leds: Led[] = [];
  let latest: { board: Breadboard; settings: SupplySettings } | undefined;
  let lastRevision = -1;
  let lastReadback: SupplyReadback | undefined;
  let cachedTest: { button: Pushbutton; led: Led; diagnostic: CircuitDiagnostic } | undefined;

  function row(diagnostic: CircuitDiagnostic): HTMLElement {
    const element = diagnostic.contacts.length ? document.createElement('button') : document.createElement('div');
    element.className = 'diagnostic-row';
    element.dataset.severity = diagnostic.severity;
    element.dataset.code = diagnostic.code;
    const label = document.createElement('span');
    label.className = 'diagnostic-code';
    label.textContent = `${diagnostic.severity.toUpperCase()} ${diagnostic.code}`;
    const title = document.createElement('strong');
    title.textContent = diagnostic.title;
    const detail = document.createElement('span');
    detail.textContent = diagnostic.detail;
    element.append(label, title, detail);
    if (element instanceof HTMLButtonElement) {
      element.type = 'button';
      const contacts = document.createElement('span');
      contacts.className = 'diagnostic-contacts';
      const names = diagnostic.contacts.slice(0, 4).map(contact => contact.label);
      const more = diagnostic.contacts.length - names.length;
      contacts.textContent = names.join(' · ') + (more ? ` · +${more} more` : '');
      element.append(contacts);
      element.addEventListener('click', () => locate(diagnostic.contacts));
    }
    return element;
  }

  function options<T extends Pushbutton | Led>(element: HTMLSelectElement, parts: T[], previous: T | undefined): void {
    element.replaceChildren(...parts.map((part, index) => {
      const [first, second] = partContacts(part);
      return new Option(`${itemLabel(part)} ${first.label}–${second.label}`, String(index));
    }));
    if (previous) element.selectedIndex = Math.max(0, parts.indexOf(previous));
  }

  for (const input of [switchSelect, ledSelect]) {
    input.addEventListener('change', () => {
      result.replaceChildren();
      locate([]);
    });
  }
  panel.querySelector('#problems-run-test')!.addEventListener('click', () => {
    const button = switches[switchSelect.selectedIndex];
    const led = leds[ledSelect.selectedIndex];
    if (!latest || !button || !led) return;
    if (!cachedTest || cachedTest.button !== button || cachedTest.led !== led ||
        latest.board.parts.some(part => part.kind === 'capacitor' || part.kind === 'timer' ||
          part.kind === 'motor' || part.kind === 'lamp' || part.kind === 'buzzer' ||
          part.kind === 'pump' || part.kind === 'relay')) {
      cachedTest = { button, led, diagnostic: testPushbutton(latest.board, latest.settings, button, led) };
    }
    result.replaceChildren(row(cachedTest.diagnostic));
  });

  return {
    show(visible: boolean) { panel.hidden = !visible; },
    render(board: Breadboard, settings: SupplySettings, power: SupplyReadback, revision: number) {
      if (lastRevision !== revision) {
        latest = { board, settings };
        lastRevision = revision;
        cachedTest = undefined;
        result.replaceChildren();
        const previousSwitch = switches[switchSelect.selectedIndex];
        const previousLed = leds[ledSelect.selectedIndex];
        switches = board.parts.filter(part => part.kind === 'pushbutton');
        leds = board.parts.filter(part => part.kind === 'led');
        options(switchSelect, switches, previousSwitch);
        options(ledSelect, leds, previousLed);
        test.hidden = !switches.length || !leds.length;
      }
      if (lastReadback === power) return;
      lastReadback = power;
      const issues = checkCircuit(board, settings, power);
      const errors = issues.filter(issue => issue.severity === 'error').length;
      const warnings = issues.filter(issue => issue.severity === 'warning').length;
      summary.textContent = errors || warnings
        ? `${errors} ${errors === 1 ? 'error' : 'errors'} · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'}`
        : 'No wiring problems found by these checks.';
      list.replaceChildren(...issues.map(row));
    },
  };
}
