import { environmentKeys, environmentRanges, type CircuitEnvironment } from './component-models';

export function mountEnvironmentControls(dialog: HTMLDialogElement, getEnvironment: () => CircuitEnvironment,
  onChange: (key: keyof CircuitEnvironment, value: number, edit: object) => void) {
  const panel = dialog.querySelector<HTMLElement>('#sensor-environment')!;
  const rows = environmentKeys.map(key => {
    const row = panel.querySelector<HTMLElement>(`[data-environment="${key}"]`)!;
    const input = row.querySelector<HTMLInputElement>('input')!;
    const output = row.querySelector<HTMLOutputElement>('output')!;
    const range = environmentRanges[key];
    input.min = String(key === 'lux' ? Math.log10(range.min) : range.min);
    input.max = String(key === 'lux' ? Math.log10(range.max) : range.max);
    let edit: object | undefined;
    input.addEventListener('input', () => {
      edit ??= {};
      const value = key === 'lux' ? 10 ** input.valueAsNumber : input.valueAsNumber;
      onChange(key, value, edit);
    });
    const finish = () => { edit = undefined; };
    input.addEventListener('change', finish);
    input.addEventListener('blur', finish);
    return { key, row, input, output };
  });
  return {
    render(visible: Readonly<Record<keyof CircuitEnvironment, boolean>>) {
      panel.hidden = !rows.some(({ key }) => visible[key]);
      const environment = getEnvironment();
      for (const { key, row, input, output } of rows) {
        row.hidden = !visible[key];
        const value = environment[key];
        input.valueAsNumber = key === 'lux' ? Math.log10(value) : value;
        const label = key === 'lux' ? `${value < 10 ? value.toFixed(1) : Math.round(value)} lx`
          : key === 'celsius' ? `${value} °C` : `${value}%`;
        if (output.value !== label) output.value = label;
        input.setAttribute('aria-valuetext', label);
      }
      return !panel.hidden;
    },
  };
}
