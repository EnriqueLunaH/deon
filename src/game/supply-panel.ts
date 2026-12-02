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
  const toggle = panel.querySelector<HTMLButtonElement>('#supply-toggle')!;
  const controls = dialog.querySelector<HTMLElement>('#supply-settings')!;
  const voltage = controls.querySelector<HTMLInputElement>('#supply-set-voltage')!;
  const knob = controls.querySelector<HTMLElement>('#supply-voltage-knob')!;
  const current = controls.querySelector<HTMLInputElement>('#supply-set-current')!;
  const adjustments = controls.querySelector<HTMLElement>('.supply-controls')!;
  const voltageHelp = controls.querySelector<HTMLElement>('#supply-voltage-help')!;
  const leadControls = controls.querySelector<HTMLElement>('.supply-leads')!;
  const output = panel.querySelector<HTMLButtonElement>('#supply-output')!;
  const volts = panel.querySelector<HTMLElement>('#supply-volts')!;
  const milliamps = panel.querySelector<HTMLElement>('#supply-milliamps')!;
  const mode = panel.querySelector<HTMLElement>('#supply-mode')!;
  const connectionCount = panel.querySelector<HTMLElement>('#supply-connections')!;
  const leads = {
    positive: controls.querySelector<HTMLButtonElement>('#supply-positive')!,
    negative: controls.querySelector<HTMLButtonElement>('#supply-negative')!,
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

  // Inline range messages, linked to each field with aria-describedby.
  function rangeMessage(input: HTMLInputElement, key: 'voltage' | 'currentLimit'): HTMLElement {
    const message = document.createElement('p');
    message.id = `${input.id}-error`;
    message.className = 'field-error';
    message.hidden = true;
    input.closest('label, .supply-voltage-entry')?.after(message);
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), message.id].filter(Boolean).join(' '));
    const text = key === 'voltage'
      ? tr(`Enter a voltage from ${voltageRange.min} to ${voltageRange.max} V.`, `Escribe un voltaje de ${voltageRange.min} a ${voltageRange.max} V.`)
      : tr(`Enter a current limit from ${currentLimitRange.min} to ${currentLimitRange.max} mA.`, `Escribe un límite de ${currentLimitRange.min} a ${currentLimitRange.max} mA.`);
    message.dataset.text = text;
    return message;
  }

  function validate(input: HTMLInputElement, message: HTMLElement): boolean {
    const value = input.valueAsNumber;
    const valid = input.value.trim() === '' || (Number.isFinite(value) && value >= Number(input.min) && value <= Number(input.max));
    message.hidden = valid;
    message.textContent = valid ? '' : message.dataset.text ?? '';
    input.setAttribute('aria-invalid', String(!valid));
    return valid;
  }

  for (const [input, key] of [[voltage, 'voltage'], [current, 'currentLimit']] as const) {
    let edit: object | undefined;
    const message = rangeMessage(input, key);
    input.value = String(getSettings()[key]);
    input.addEventListener('input', () => {
      validate(input, message);
      if (!Number.isFinite(input.valueAsNumber)) return;
      edit ??= {};
      setSetting(key, Math.max(Number(input.min), Math.min(Number(input.max), input.valueAsNumber)), edit);
    });
    const finish = () => {
      edit = undefined;
      input.value = String(getSettings()[key]);
      validate(input, message);
    };
    input.addEventListener('change', finish);
    input.addEventListener('blur', finish);
  }

  const dial = bindVoltageKnob(knob, () => getSettings().voltage, (value, edit) => {
    const next = Math.max(voltageRange.min, Math.min(voltageRange.max, value));
    voltage.value = String(next);
    setSetting('voltage', next, edit);
  });
  controls.querySelector('#supply-voltage-down')!.addEventListener('click', () => dial.stepVoltage(-1));
  controls.querySelector('#supply-voltage-up')!.addEventListener('click', () => dial.stepVoltage(1));

  output.addEventListener('click', () => {
    setSetting('enabled', !getSettings().enabled);
  });

  for (const terminal of supplyTerminals) {
    leads[terminal].addEventListener('click', () => onLeadSelected(terminal));
  }

  return {
    showSettings(expanded: boolean) {
      controls.hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
    },
    focusVoltage() { if (dialog.open) knob.focus({ preventScroll: true }); },
    syncInputs() {
      const settings = getSettings();
      voltage.value = String(settings.voltage);
      current.value = String(settings.currentLimit);
    },
    render(readback: SupplyReadback, connections: SupplyLeads, selected: SupplyTerminal | undefined,
      hasSource: boolean, battery: boolean) {
      const settings = getSettings();
      output.hidden = adjustments.hidden = voltageHelp.hidden = !hasSource || battery;
      leadControls.hidden = !hasSource;
      toggle.disabled = !hasSource;
      dial.render(settings.voltage);
      volts.textContent = readback.converged ? `${readback.voltage.toFixed(2)} V` : '— V';
      milliamps.textContent = readback.converged ? `${readback.current.toFixed(1)} mA` : '— mA';
      const status = !readback.converged ? tr('No stable reading', 'Sin lectura estable')
        : readback.shorted ? (battery ? tr('Short circuit', 'Cortocircuito') : tr('CC · Short', 'CC · Corto'))
        : readback.mode === 'Off' ? tr('Off', 'Apagada')
        : readback.mode === 'EXT' ? tr('External voltage', 'Voltaje externo') : readback.mode;
      if (mode.textContent !== status) mode.textContent = status;
      mode.dataset.mode = readback.mode;
      output.toggleAttribute('data-enabled', settings.enabled);
      const action = settings.enabled ? tr('Turn off', 'Apagar') : tr('Turn on', 'Encender');
      if (output.textContent !== action) output.textContent = action;
      const connected = Number(!!connections.positive) + Number(!!connections.negative);
      const countLabel = tr(`${connected}/2 leads`, `${connected}/2 cables`);
      if (connectionCount.textContent !== countLabel) connectionCount.textContent = countLabel;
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
