import { contactLabel, partContacts, type Breadboard, type Contact, type Led, type Pushbutton } from './breadboard';
import { checkCircuit, testPushbutton, type CircuitDiagnostic } from './circuit-diagnostics';
import { itemLabel } from './inventory';
import { tr } from './locale';
import type { SupplyReadback, SupplySettings } from './power-supply';

export function mountProblemsPanel(dialog: HTMLDialogElement, locate: (contacts: readonly Contact[]) => void) {
  const panel = dialog.querySelector<HTMLElement>('#problems-panel')!;
  const summary = panel.querySelector<HTMLElement>('#problems-summary')!;
  const list = panel.querySelector<HTMLElement>('#problems-list')!;
  const pages = panel.querySelector<HTMLElement>('#problems-pages')!;
  const previous = panel.querySelector<HTMLButtonElement>('#problems-previous')!;
  const next = panel.querySelector<HTMLButtonElement>('#problems-next')!;
  const page = panel.querySelector<HTMLOutputElement>('#problems-page')!;
  const test = panel.querySelector<HTMLDetailsElement>('#problems-test')!;
  const switchSelect = panel.querySelector<HTMLSelectElement>('#problems-switch')!;
  const ledSelect = panel.querySelector<HTMLSelectElement>('#problems-led')!;
  const result = panel.querySelector<HTMLElement>('#problems-test-result')!;
  const resultPanel = panel.querySelector<HTMLElement>('#problems-result-panel')!;
  const runTest = panel.querySelector<HTMLButtonElement>('#problems-run-test')!;
  let switches: Pushbutton[] = [];
  let leds: Led[] = [];
  let latest: { board: Breadboard; settings: SupplySettings; batteryOhms?: number } | undefined;
  let lastRevision = -1;
  let lastReadback: SupplyReadback | undefined;
  let cachedTest: { button: Pushbutton; led: Led; diagnostic: CircuitDiagnostic } | undefined;
  let issues: CircuitDiagnostic[] = [];
  let issueIndex = 0;

  function row(diagnostic: CircuitDiagnostic): HTMLElement {
    const element = diagnostic.contacts.length ? document.createElement('button') : document.createElement('div');
    element.className = 'diagnostic-row';
    element.dataset.severity = diagnostic.severity;
    element.dataset.code = diagnostic.code;
    const label = document.createElement('span');
    label.className = 'diagnostic-code';
    const spanishSeverity = { error: 'ERROR', warning: 'AVISO', info: 'INFO', pass: 'OK' };
    label.textContent = `${tr(diagnostic.severity.toUpperCase(), spanishSeverity[diagnostic.severity])} ${diagnostic.code}`;
    const title = document.createElement('strong');
    title.textContent = diagnostic.title;
    const detail = document.createElement('span');
    detail.textContent = diagnostic.detail;
    element.append(label, title, detail);
    if (diagnostic.explanation) {
      const why = document.createElement('span');
      why.className = 'diagnostic-why';
      why.textContent = tr(`Why: ${diagnostic.explanation.why}`, `Por qué: ${diagnostic.explanation.why}`);
      const fix = document.createElement('span');
      fix.className = 'diagnostic-fix';
      fix.textContent = tr(`Fix: ${diagnostic.explanation.fix}`, `Solución: ${diagnostic.explanation.fix}`);
      element.append(why, fix);
    }
    if (element instanceof HTMLButtonElement) {
      element.type = 'button';
      const contacts = document.createElement('span');
      contacts.className = 'diagnostic-contacts';
      const names = diagnostic.contacts.slice(0, 4).map(contactLabel);
      const more = diagnostic.contacts.length - names.length;
      contacts.textContent = names.join(' · ') + (more ? tr(` · +${more} more`, ` · +${more} más`) : '');
      element.append(contacts);
      element.addEventListener('click', () => locate(diagnostic.contacts));
    }
    return element;
  }

  function options<T extends Pushbutton | Led>(element: HTMLSelectElement, parts: T[], previous: T | undefined): void {
    element.replaceChildren(...parts.map((part, index) => {
      const [first, second] = partContacts(part);
      return new Option(`${itemLabel(part)} ${contactLabel(first)}–${contactLabel(second)}`, String(index));
    }));
    if (previous) element.selectedIndex = Math.max(0, parts.indexOf(previous));
  }

  function showIssue(): void {
    const focused = document.activeElement;
    const restoreRow = list.contains(focused);
    const issue = issues[issueIndex];
    const item = issue && row(issue);
    list.replaceChildren(...(item ? [item] : []));
    if (restoreRow && item instanceof HTMLButtonElement) item.focus({ preventScroll: true });
    pages.hidden = issues.length <= 1;
    previous.disabled = issueIndex === 0;
    next.disabled = issueIndex >= issues.length - 1;
    if (focused === previous && previous.disabled && !next.disabled) next.focus();
    if (focused === next && next.disabled && !previous.disabled) previous.focus();
    page.value = `${issueIndex + 1} / ${issues.length}`;
  }
  previous.addEventListener('click', () => {
    if (issueIndex > 0) issueIndex--;
    showIssue();
  });
  next.addEventListener('click', () => {
    if (issueIndex < issues.length - 1) issueIndex++;
    showIssue();
  });

  for (const input of [switchSelect, ledSelect]) {
    input.addEventListener('change', () => {
      result.replaceChildren();
      resultPanel.hidden = true;
      locate([]);
    });
  }
  panel.querySelector('#problems-test-back')!.addEventListener('click', () => {
    resultPanel.hidden = true;
    runTest.focus({ preventScroll: true });
  });
  runTest.addEventListener('click', () => {
    const button = switches[switchSelect.selectedIndex];
    const led = leds[ledSelect.selectedIndex];
    if (!latest || !button || !led) return;
    if (!cachedTest || cachedTest.button !== button || cachedTest.led !== led ||
        latest.board.parts.some(part => part.kind === 'capacitor' || part.kind === 'timer' ||
          part.kind === 'motor' || part.kind === 'lamp' || part.kind === 'buzzer' ||
          part.kind === 'pump' || part.kind === 'relay')) {
      cachedTest = { button, led, diagnostic: testPushbutton(latest.board, latest.settings, button, led, latest.batteryOhms) };
    }
    result.replaceChildren(row(cachedTest.diagnostic));
    resultPanel.hidden = false;
    resultPanel.querySelector('button')?.focus({ preventScroll: true });
  });

  return {
    show(visible: boolean) { panel.hidden = !visible; },
    render(board: Breadboard, settings: SupplySettings, power: SupplyReadback, revision: number, batteryOhms?: number) {
      if (lastRevision !== revision) {
        latest = { board, settings, batteryOhms };
        lastRevision = revision;
        cachedTest = undefined;
        result.replaceChildren();
        resultPanel.hidden = true;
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
      const previousIssue = issues[issueIndex];
      issues = checkCircuit(board, settings, power);
      issueIndex = Math.max(0, issues.findIndex(issue => issue.code === previousIssue?.code));
      const errors = issues.filter(issue => issue.severity === 'error').length;
      const warnings = issues.filter(issue => issue.severity === 'warning').length;
      summary.textContent = errors || warnings
        ? `${errors} ${errors === 1 ? 'error' : tr('errors', 'errores')} · ${warnings} ${warnings === 1 ? tr('warning', 'aviso') : tr('warnings', 'avisos')}`
        : tr('No wiring problems found by these checks.', 'Estas comprobaciones no detectaron problemas de conexión.');
      showIssue();
    },
  };
}
