---
inclusion: fileMatch
fileMatchPattern: ["src/game/breadboard.ts", "src/game/power-supply.ts", "src/game/component-models.ts", "src/game/semiconductor-models.ts", "src/game/circuit-diagnostics.ts", "src/game/repair-circuit.ts", "tests/circuit.test.mjs"]
---

# Circuit models

Deon teaches electronics, so a reading in the game must match what a real
build would show within the documented model limits. Treat model changes like
changes to a physics engine.

## Rules

- Every parameter comes from a datasheet or a cited measurement. Link the
  source in the README next to the part, the way the existing entries do.
- Keep currents in milliamps and voltages in volts at the UI boundary.
  `SupplyReadback.branchCurrents` and `pinCurrents` are already in mA.
- The solver must keep satisfying Kirchhoff's current law. Do not hide a
  non-converged result: report `converged: false` and let the UI say so.
- Do not claim more than the model does. The README lists what is omitted:
  battery aging and state of charge, parasitic breadboard contacts, and
  component damage. Update that list when a change alters it.
- Each new part or behavior needs a test in `tests/circuit.test.mjs` with a
  hand-checked expected value and tolerance, using the `near()` helper.

## Reference circuits

These values come from the README walkthrough and the repairs. Tests in
`tests/circuit.test.mjs` cover them, and they must not drift:

- 5 V with a 10 mA limit, leads at B1 and B3, 330 Ω from A1 to A2 and a red
  LED from C2 to C3: the LED conducts about 9.4 mA and the supply stays in CV.
- Swap the LED for 1 kΩ: the midpoint at B2 reads 3.759 V against B3.
- The jack-o'-lantern repair: a plain wire trips the 60 mA current limit,
  1 kΩ and 10 kΩ are too dim, and 220 Ω and 330 Ω pass (5–20 mA).

The model sources live in #[[file:src/game/component-models.ts]] and
#[[file:src/game/semiconductor-models.ts]].
