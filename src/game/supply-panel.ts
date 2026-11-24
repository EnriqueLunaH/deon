import type { SupplyLeads, SupplyTerminal } from './breadboard';
import type { SupplyReadback, SupplySettings } from './power-supply';
import { bindVoltageKnob, voltageRange } from './voltage-knob';

export const supplyTerminals = ['positive', 'negative'] as const;

export function mountSupplyControls(dialog: HTMLDialogElement, settings: SupplySettings,
  onSettingsChange: () => void, onLeadSelected: (terminal: SupplyTerminal) => void) {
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

  for (const [input, key] of [[voltage, 'voltage'], [current, 'currentLimit']] as const) {
    input.value = String(settings[key]);
    input.addEventListener('input', () => {
      if (!Number.isFinite(input.valueAsNumber)) return;
      settings[key] = Math.max(Number(input.min), Math.min(Number(input.max), input.valueAsNumber));
      onSettingsChange();
    });
    input.addEventListener('change', () => { input.value = String(settings[key]); });
  }

  const dial = bindVoltageKnob(knob, () => settings.voltage, value => {
    const next = Math.max(voltageRange.min, Math.min(voltageRange.max, value));
    voltage.value = String(next);
    if (settings.voltage === next) return;
    settings.voltage = next;
    onSettingsChange();
  });
  panel.querySelector('#supply-voltage-down')!.addEventListener('click', () => dial.stepVoltage(-1));
  panel.querySelector('#supply-voltage-up')!.addEventListener('click', () => dial.stepVoltage(1));

  output.addEventListener('click', () => {
    settings.enabled = !settings.enabled;
    onSettingsChange();
  });
  for (const terminal of supplyTerminals) {
    leads[terminal].addEventListener('click', () => onLeadSelected(terminal));
  }

  return {
    show(active: boolean) { panel.hidden = !active; },
    focusVoltage() { knob.focus({ preventScroll: true }); },
    render(readback: SupplyReadback, connections: SupplyLeads, selected?: SupplyTerminal) {
      dial.render(settings.voltage);
      volts.textContent = `${readback.voltage.toFixed(2)} V`;
      milliamps.textContent = `${readback.current.toFixed(1)} mA`;
      mode.textContent = readback.shorted ? 'CC · Short' : readback.mode;
      mode.dataset.mode = readback.mode;
      output.setAttribute('aria-pressed', String(settings.enabled));
      output.textContent = settings.enabled ? 'Output on' : 'Output off';
      for (const terminal of supplyTerminals) {
        const sign = terminal === 'positive' ? '+' : '−';
        const label = connections[terminal]?.label;
        leads[terminal].textContent = `${sign} ${label ?? 'Connect'}`;
        leads[terminal].setAttribute('aria-label', `${terminal} lead, ${label ?? 'disconnected'}`);
        leads[terminal].setAttribute('aria-pressed', String(selected === terminal));
      }
    },
  };
}
