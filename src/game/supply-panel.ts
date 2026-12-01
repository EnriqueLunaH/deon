import { contactLabel, type SupplyLeads, type SupplyTerminal } from './breadboard';
import { tr } from './locale';
import { currentLimitRange, type SupplyReadback, type SupplySettings } from './power-supply';
import { bindVoltageKnob, voltageRange } from './voltage-knob';

export const supplyTerminals = ['positive', 'negative'] as const;

export function leadName(terminal: SupplyTerminal): string {
  return tr(terminal, terminal === 'positive' ? 'positivo' : 'negativo');
}

export function mountSupplyControls(dialog: HTMLDialogElement, getSettings: () => SupplySettings,
  onSettingsChange: (previous: SupplySettings, key: keyof SupplySettings, edit?: object) => void,
  onLeadSelected: (terminal: SupplyTerminal) => void) {
  const panel = dialog.querySelector<HTMLElement>('#supply-panel')!;
  const voltage = panel.querySelector<HTMLInputElement>('#supply-set-voltage')!;
  const knob = panel.querySelector<HTMLElement>('#supply-voltage-knob')!;
  const current = panel.querySelector<HTMLInputElement>('#supply-set-current')!;
  const output = panel.querySelector<HTMLButtonElement>('#supply-output')!;
  const volts = panel.querySelector<HTMLElement>('#supply-volts')!;
  const milliamps = panel.querySelector<HTMLElement>('#supply-milliamps')!;
  const mode = panel.querySelector<HTMLElement>('#supply-mode')!;
  const leads = {
    positive: panel.querySelector<HTMLButtonElement>('#supply-positive')!,
    negative: panel.querySelector<HTMLButtonElement>('#supply-negative')!,
  };

  voltage.min = String(voltageRange.min);
  voltage.max = String(voltageRange.max);
  voltage.step = String(voltageRange.step);
  current.min = String(currentLimitRange.min);
  current.max = String(currentLimitRange.max);
  current.step = String(currentLimitRange.step);

  function setSetting<K extends keyof SupplySettings>(key: K, value: SupplySettings[K], edit?: object): void {
    const settings = getSettings();
    if (settings[key] === value) return;
    const previous = { ...settings };
    settings[key] = value;
    onSettingsChange(previous, key, edit);
  }

  for (const [input, key] of [[voltage, 'voltage'], [current, 'currentLimit']] as const) {
    let edit: object | undefined;
    input.value = String(getSettings()[key]);
    input.addEventListener('input', () => {
      if (!Number.isFinite(input.valueAsNumber)) return;
      edit ??= {};
      setSetting(key, Math.max(Number(input.min), Math.min(Number(input.max), input.valueAsNumber)), edit);
    });
    const finish = () => { edit = undefined; input.value = String(getSettings()[key]); };
    input.addEventListener('change', finish);
    input.addEventListener('blur', finish);
  }

  const dial = bindVoltageKnob(knob, () => getSettings().voltage, (value, edit) => {
    const next = Math.max(voltageRange.min, Math.min(voltageRange.max, value));
    voltage.value = String(next);
    setSetting('voltage', next, edit);
  });
  panel.querySelector('#supply-voltage-down')!.addEventListener('click', () => dial.stepVoltage(-1));
  panel.querySelector('#supply-voltage-up')!.addEventListener('click', () => dial.stepVoltage(1));

  output.addEventListener('click', () => {
    setSetting('enabled', !getSettings().enabled);
  });
  for (const terminal of supplyTerminals) {
    leads[terminal].addEventListener('click', () => onLeadSelected(terminal));
  }

  return {
    show(active: boolean) { panel.hidden = !active; },
    focusVoltage() { knob.focus({ preventScroll: true }); },
    syncInputs() {
      const settings = getSettings();
      voltage.value = String(settings.voltage);
      current.value = String(settings.currentLimit);
    },
    render(readback: SupplyReadback, connections: SupplyLeads, selected?: SupplyTerminal) {
      const settings = getSettings();
      dial.render(settings.voltage);
      volts.textContent = readback.converged ? `${readback.voltage.toFixed(2)} V` : '— V';
      milliamps.textContent = readback.converged ? `${readback.current.toFixed(1)} mA` : '— mA';
      mode.textContent = !readback.converged ? tr('No stable reading', 'Sin lectura estable')
        : readback.shorted ? tr('CC · Short', 'CC · Corto')
        : readback.mode === 'Off' ? tr('Off', 'Apagada')
        : readback.mode === 'EXT' ? tr('External voltage', 'Voltaje externo') : readback.mode;
      mode.dataset.mode = readback.mode;
      output.setAttribute('aria-pressed', String(settings.enabled));
      output.textContent = settings.enabled ? tr('Output on', 'Salida encendida') : tr('Output off', 'Salida apagada');
      for (const terminal of supplyTerminals) {
        const sign = terminal === 'positive' ? '+' : '−';
        const contact = connections[terminal];
        const label = contact && contactLabel(contact);
        leads[terminal].textContent = `${sign} ${label ?? tr('Connect', 'Conectar')}`;
        const location = label ?? tr('disconnected', 'desconectado');
        leads[terminal].setAttribute('aria-label', tr(`${terminal} lead, ${location}`, `Cable ${leadName(terminal)}, ${location}`));
        leads[terminal].setAttribute('aria-pressed', String(selected === terminal));
      }
    },
  };
}
