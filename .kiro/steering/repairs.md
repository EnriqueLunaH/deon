---
inclusion: fileMatch
fileMatchPattern: ["src/game/repair-*.ts", "src/game/ghost-circuit.ts", "src/game/adaptive-difficulty.ts", "src/game/city-response.ts", "src/diorama/repair-props.ts", "src/diorama/jack-o-lantern.ts", "tests/ghost-circuit.test.mjs"]
---

# Repair loop

A repair call takes the player from an offer, through travel and the robot's
briefing, to a service bench where they fix one deliberate fault on a
breadboard and run **Test repair**. The order is set by `repairKinds` in
`src/game/repair-circuit.ts`. Each repair adds one idea:

1. Porch lamp: close an open return path with a jumper.
2. Door chime: fix reversed polarity by moving the supply leads.
3. Desk fan: raise a current limit that keeps the supply in CC.
4. Jack-o'-lantern: give an LED the series resistor it lost (Ohm's law).

## Adding or changing a repair kind

A repair kind is complete only when every one of these agrees with the others:

- `repairDetails` copy (name, briefing, hint, goal, working, tool) in both languages.
- `createRepairCircuit` delivers exactly one fault, on every breadboard model.
- `checkRepair` returns a specific result for each wrong attempt, with a `repairFeedback` entry for it.
- `repairSolutions` in `ghost-circuit.ts` marks the contacts and applies the same fix.
  `tests/ghost-circuit.test.mjs` proves the fix passes on every board.
- `repairSchematic` and `schematicLegend` sketch that same fault and fix.
- `createRepairProps` has a device model and an `operate` state for it, and `city-response.ts` has a symbol for it.
- The tool button in `game.ts` equips the right part or opens the right control.
- The README paragraph under **Repair calls** describes it.

## Help escalation

Help grows with failed tests and resets when the repair passes:

- After 1 failure, the robot's hint opens.
- After 2 failures, the sketch appears.
- After 3 failures, the ghost toggle appears.

The ghost only outlines contacts and controls. It must never change the
circuit. A repair passed after showing the ghost is saved as `assisted` and
still counts in full.

The repair flow itself is in #[[file:src/game/repair-jobs.ts]].
