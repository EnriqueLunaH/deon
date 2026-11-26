import { tr } from './locale';

export const voltageRange = { min: 0, max: 12, step: 0.1 };

export function voltageKnobDegrees(voltage: number): number {
  return (voltage / voltageRange.max - 0.5) * 270;
}

export function bindVoltageKnob(knob: HTMLElement, readVoltage: () => number, setVoltage: (value: number, edit?: object) => void) {
  const pixelsPerStep = 4;
  let drag: { pointer: number; y: number; remainder: number } | undefined;
  let heldKey: { key: string } | undefined;

  function stepVoltage(steps: number, edit?: object): void {
    setVoltage(Number((readVoltage() + steps * voltageRange.step).toFixed(10)), edit);
  }

  knob.addEventListener('keydown', event => {
    if (!event.repeat || heldKey?.key !== event.key) heldKey = { key: event.key };
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowRight': stepVoltage(1, heldKey); break;
      case 'ArrowDown':
      case 'ArrowLeft': stepVoltage(-1, heldKey); break;
      case 'PageUp': stepVoltage(10, heldKey); break;
      case 'PageDown': stepVoltage(-10, heldKey); break;
      case 'Home': setVoltage(voltageRange.min); break;
      case 'End': setVoltage(voltageRange.max); break;
      default: return;
    }
    event.preventDefault();
  });

  knob.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    knob.focus({ preventScroll: true });
    knob.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, y: event.clientY, remainder: 0 };
  });
  knob.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    drag.remainder += drag.y - event.clientY;
    drag.y = event.clientY;
    const steps = Math.trunc(drag.remainder / pixelsPerStep);
    if (!steps) return;
    drag.remainder -= steps * pixelsPerStep;
    stepVoltage(steps, drag);
  });
  const endDrag = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) drag = undefined;
  };
  knob.addEventListener('pointerup', endDrag);
  knob.addEventListener('pointercancel', endDrag);
  knob.addEventListener('lostpointercapture', endDrag);

  knob.setAttribute('aria-valuemin', String(voltageRange.min));
  knob.setAttribute('aria-valuemax', String(voltageRange.max));
  return {
    stepVoltage,
    render(voltage: number) {
      knob.style.setProperty('--knob-angle', `${voltageKnobDegrees(voltage)}deg`);
      knob.setAttribute('aria-valuenow', String(voltage));
      knob.setAttribute('aria-valuetext', tr(`${voltage} volts`, `${voltage} voltios`));
    },
  };
}
