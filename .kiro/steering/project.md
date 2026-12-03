---
inclusion: always
---

# Deon

Deon is a first-person Three.js game about repairing electronics in an original
miniature city. The player starts in the downstairs workshop of a two-story
house beside the central park, at dusk on Halloween night. Repair calls lead to
service benches around the city, where the player fixes a simulated circuit on
a breadboard. The city is a 4 × 4 grid of blocks, about 356 × 356 meters, with
one meter per world unit. The game is fully bilingual: English (en-US) and
Spanish for Mexico and Latin America (es-MX).

## Project structure

- `src/game/game.ts` owns the renderer, camera, frame loop, the workbench dialog and the repair panel.
- `src/game/city.ts` builds the city, park, repair sites and collision footprints.
- `src/game/day-night.ts` drives the sky and lighting. `createDayNight` takes the starting phase of the cycle.
- `src/game/player.ts` handles first-person controls, collisions and spawn.
- `src/game/breadboard.ts`, `power-supply.ts`, `component-models.ts` and `semiconductor-models.ts` are the circuit model and solver.
- `src/game/breadboard-panel.ts` is the interactive breadboard editor.
- `src/game/repair-*.ts`, `ghost-circuit.ts`, `adaptive-difficulty.ts` and `city-response.ts` are the repair loop. See `repairs.md`.
- `src/diorama/` holds handcrafted geometry, batched with `Model` from `src/diorama/model.ts`.
- `src/game/locale.ts` holds `tr(english, spanish)` and `localizeMarkup`. See `bilingual-copy.md`.

## Development

- Run `npm ci` and `npm run dev` for local development.
- Check types with `npm exec -- tsc --noEmit`, run `npm test`, and build with `npm run build`.
- Add each new test file to the `test` script in `package.json`.
- Keep coordinates in meters and batch repeating geometry with `Model`.
- Every color in CSS comes from a theme variable in `src/theme.css`, defined for the light, dark and high-contrast themes.
- Respect `prefers-reduced-motion`: animations must have a still alternative.
- Persist state with `JsonStorage` and register its key in `storageKeys` in `src/game/storage.ts`.

## Verifying a change

Run the game and check that:

- The opening view shows the workshop table, and the first repair call (the porch lamp) appears.
- Accepting a call and pressing J opens the repair breadboard, and **Test repair** reports a specific fault.
- The player can walk out the front door and through the park, and R returns home.
