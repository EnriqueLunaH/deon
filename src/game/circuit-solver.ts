export interface CircuitElement {
  readonly from: number;
  readonly to: number;
  readonly conductance: number; // mA/V
  readonly control?: readonly [number, number];
  readonly knee?: number;
  readonly historyVoltage?: number;
  readonly law?: (potentials: Float64Array, smoothing: number) => {
    current: number;
    derivatives: readonly (readonly [node: number, slope: number])[];
  };
}

export function elementCurrent(element: CircuitElement, potentials: Float64Array): number {
  if (element.law) return element.law(potentials, 0.000001).current;
  const drop = voltageAcross(element, potentials);
  return element.conductance * (element.knee === undefined ? drop : Math.max(0, drop));
}

function voltageAcross(element: CircuitElement, potentials: Float64Array): number {
  const from = element.control?.[0] ?? element.from;
  const to = element.control?.[1] ?? element.to;
  return potentials[from] - potentials[to] - (element.knee ?? element.historyVoltage ?? 0);
}

function solveLinear(matrix: Float64Array[], rhs: Float64Array): Float64Array | undefined {
  for (let column = 0; column < rhs.length; column++) {
    let pivot = column;
    for (let row = column + 1; row < rhs.length; row++) {
      if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column])) pivot = row;
    }
    if (Math.abs(matrix[pivot][column]) < 1e-15) return;
    [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];
    [rhs[column], rhs[pivot]] = [rhs[pivot], rhs[column]];
    for (let row = column + 1; row < rhs.length; row++) {
      const factor = matrix[row][column] / matrix[column][column];
      if (factor === 0) continue;
      for (let j = column + 1; j < rhs.length; j++) matrix[row][j] -= factor * matrix[column][j];
      rhs[row] -= factor * rhs[column];
    }
  }
  for (let row = rhs.length - 1; row >= 0; row--) {
    for (let j = row + 1; j < rhs.length; j++) rhs[row] -= matrix[row][j] * rhs[j];
    rhs[row] /= matrix[row][row];
  }
  return rhs;
}

export function solveCircuit(elements: readonly CircuitElement[], nodeCount: number,
  fixed: ReadonlyMap<number, number>, initial?: Float64Array): Float64Array {
  let voltages = initial?.slice() ?? new Float64Array(nodeCount);
  for (const [node, voltage] of fixed) voltages[node] = voltage;
  const unknown = new Int32Array(nodeCount).fill(-1);
  let size = 0;
  for (let node = 0; node < nodeCount; node++) {
    if (!fixed.has(node)) unknown[node] = size++;
  }
  if (!size) return voltages;

  function evaluate(values: Float64Array, smoothing: number, jacobian?: Float64Array[]): Float64Array {
    const residual = new Float64Array(size);
    // Keep unconnected or cut-off nodes numerically grounded during iteration.
    for (let node = 0; node < nodeCount; node++) {
      const row = unknown[node];
      if (row < 0) continue;
      residual[row] = 1e-9 * values[node];
      if (jacobian) jacobian[row][row] = 1e-9;
    }
    for (const element of elements) {
      const from = unknown[element.from];
      const to = unknown[element.to];
      if (from === to) continue;
      if (element.law) {
        const { current, derivatives } = element.law(values, smoothing);
        if (from >= 0) residual[from] += current;
        if (to >= 0) residual[to] -= current;
        if (jacobian) {
          for (const [node, slope] of derivatives) {
            const column = unknown[node];
            if (column < 0) continue;
            if (from >= 0) jacobian[from][column] += slope;
            if (to >= 0) jacobian[to][column] -= slope;
          }
        }
        continue;
      }
      const drop = voltageAcross(element, values);
      const slope = element.knee === undefined ? element.conductance
        : element.conductance * (1 + drop / Math.hypot(drop, smoothing)) / 2;
      const current = element.conductance * (element.knee === undefined ? drop : (drop + Math.hypot(drop, smoothing)) / 2);
      if (from >= 0) residual[from] += current;
      if (to >= 0) residual[to] -= current;
      if (!jacobian) continue;
      const controlFrom = unknown[element.control?.[0] ?? element.from];
      const controlTo = unknown[element.control?.[1] ?? element.to];
      if (from >= 0 && controlFrom >= 0) jacobian[from][controlFrom] += slope;
      if (from >= 0 && controlTo >= 0) jacobian[from][controlTo] -= slope;
      if (to >= 0 && controlFrom >= 0) jacobian[to][controlFrom] -= slope;
      if (to >= 0 && controlTo >= 0) jacobian[to][controlTo] += slope;
    }
    return residual;
  }

  const norm = (values: Float64Array) => values.reduce((sum, value) => sum + value * value, 0);
  // Smooth the junction knees for the Newton iteration, then tighten the
  // approximation. Report currents from the piecewise model itself.
  const stages = elements.some(element => element.knee !== undefined) ? [0.02, 0.001, 0.000001] : [0.000001];
  for (const smoothing of stages) {
    for (let iteration = 0; iteration < 36; iteration++) {
      const jacobian = Array.from({ length: size }, () => new Float64Array(size));
      const residual = evaluate(voltages, smoothing, jacobian);
      const before = norm(residual);
      if (before < 1e-16) break;
      const delta = solveLinear(jacobian, residual.map(value => -value));
      if (!delta) break;
      let accepted = false;
      for (let fraction = 1; fraction >= 2 ** -24; fraction /= 2) {
        const next = voltages.map((voltage, node) => unknown[node] < 0 ? voltage : voltage + fraction * delta[unknown[node]]);
        if (norm(evaluate(next, smoothing)) >= before) continue;
        voltages = next;
        accepted = true;
        break;
      }
      if (!accepted) break;
    }
  }
  return voltages;
}
