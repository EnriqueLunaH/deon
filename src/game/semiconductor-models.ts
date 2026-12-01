import type { CircuitElement } from './circuit-solver';

interface Junction {
  saturation: number; // mA at 25 °C
  ideality: number;
  ohms: number;
  tempco: number; // forward voltage change in V/°C near the reference current
  referenceCurrent: number; // mA
}

const thermalAt25 = 0.0256926;

function diodeCurve(model: Junction, celsius: number) {
  const thermal = model.ideality * thermalAt25 * (celsius + 273.15) / 298.15;
  const reference = model.ideality * thermalAt25 * Math.log1p(model.referenceCurrent / model.saturation);
  const saturation = model.referenceCurrent / Math.expm1((reference + model.tempco * (celsius - 25)) / thermal);
  const series = model.ohms / 1000;
  const scaling = series / thermal;
  const intercept = Math.log(scaling * saturation) + scaling * saturation;
  return (voltage: number) => {
    // Solve I = Is·expm1((V - I·Rs)/nVt) in log space so a stiff junction
    // never overflows when the outer Newton iteration tries a large voltage.
    const logArgument = intercept + voltage / thermal;
    let omega = logArgument >= 1 ? logArgument - Math.log(logArgument) : Math.exp(logArgument);
    if (logArgument >= -32) {
      for (let i = 0; i < 6; i++) omega -= (omega + Math.log(omega) - logArgument) * omega / (1 + omega);
    }
    return { current: omega / scaling - saturation, slope: omega / (series * (1 + omega)) };
  };
}

export function diode(from: number, to: number, model: Junction, celsius: number): CircuitElement {
  const curve = diodeCurve(model, celsius);
  return { from, to, conductance: 0, law(volts) {
    const { current, slope } = curve(volts[from] - volts[to]);
    return { current, derivatives: [[from, slope], [to, -slope]] };
  } };
}

export const switchingDiode: Junction = { saturation: 1.2e-6, ideality: 1.75, ohms: 0.7, tempco: -0.002, referenceCurrent: 10 };
export const rectifierDiode: Junction = { saturation: 2e-6, ideality: 1.45, ohms: 0.3, tempco: -0.002, referenceCurrent: 100 };

export function ledJunction(from: number, to: number, forwardAt10mA: number, celsius: number): CircuitElement {
  const ideality = 2.6;
  const ohms = 15;
  const saturation = 10 / Math.expm1((forwardAt10mA - 0.01 * ohms) / (ideality * thermalAt25));
  return diode(from, to, { saturation, ideality, ohms, tempco: -0.0019, referenceCurrent: 10 }, celsius);
}

export function npn(emitter: number, base: number, collector: number, p2n2222a: boolean, celsius: number): CircuitElement[] {
  const junction = diodeCurve({ saturation: p2n2222a ? 2e-11 : 3e-11, ideality: 1,
    ohms: p2n2222a ? 0.2 : 0.6, tempco: -0.002, referenceCurrent: 10 }, celsius);
  const betaForward = p2n2222a ? 160 : 180;
  const betaReverse = 4;
  function transport(from: number, to: number, cathode: number, scale: number): CircuitElement {
    return { from, to, conductance: 0, law(volts) {
      const { current, slope } = junction(volts[base] - volts[cathode]);
      return { current: current * scale, derivatives: [[base, slope * scale], [cathode, -slope * scale]] };
    } };
  }
  // Reciprocal forward and reverse diffusion currents give Ebers–Moll behavior
  // and conserve terminal current in cutoff, forward-active and saturation.
  return [transport(base, emitter, emitter, 1 / betaForward), transport(base, collector, collector, 1 / betaReverse),
    transport(collector, emitter, emitter, 1), transport(emitter, collector, collector, 1)];
}
