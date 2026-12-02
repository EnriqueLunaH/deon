# Implementation Plan: Kiroween Improvements (Deon)

## Overview

This plan turns `design.md` into coding tasks for the existing Vite + Three.js + TypeScript project. Tasks are grouped by tier: Tier 1 (requirements 1, 2, 3, 10, 11, 12, 13), Tier 2 (requirements 4, 5, 6), and Tier 3 (requirements 7, 8, 9, 14).

The design proposes many new modules with their own data model (`CircuitState`, `Component`, `Connection`). The codebase already has a working breadboard model (`Breadboard`, `SupplySettings`, `readSupply`, `checkCircuit`, `workbench-save`, undo in `breadboard-panel.ts`). Tasks extend those modules and reuse their types. Where a design module duplicates existing code, the task says so. See the Notes section.

Conventions used by the tasks:

- New source files go flat in `src/game/`, like the existing modules. Stylesheets stay in `src/*.css`.
- Storage keys use the existing `deon.` prefix (for example `deon.workbench`).
- Tests go in `tests/*.test.mjs` and import TypeScript through Vite's `createServer`, as `tests/circuit.test.mjs` does. Run them with `node --test`. Task 15.1 adds the new files to the `test` script in `package.json`.
- Property-based tests (PBT) use `fast-check` as a dev dependency (approved, decision D6).
- Tasks marked `*` are optional test tasks and can be skipped for a faster MVP.

## Tasks

- [x] 1. [Tier 1] Persistence and theme foundation
  - [x] 1.1 Create storage adapter in `src/game/storage.ts`
    - Wrap `window.localStorage` behind an injectable backend with JSON encode/decode.
    - Export a key registry for `deon.theme`, `deon.tutorial`, `deon.achievements`, `deon.analytics`.
    - Return a result object on quota errors instead of throwing. Task 4.7 uses this result.
    - Done when corrupt JSON returns the fallback value and a quota error returns a failure result.
    - _Requirements: 12.3, 12.6_

  - [x] 1.2 Create theme system in `src/game/theme-system.ts`
    - Export `Theme = 'light' | 'dark' | 'high-contrast'` and the three palettes from design section 3. Use the corrected values from task 1.5.
    - `setTheme` and `getTheme` persist through task 1.1. Apply the theme as a `data-theme` attribute on `<html>`.
    - Set a 200 ms CSS transition variable for theme changes.
    - Done when `setTheme` writes `deon.theme`, and a new instance on the same storage returns the saved theme.
    - _Requirements: 3.3, 3.4_

  - [x] 1.3 Move colors to theme variables in `src/styles.css`, `src/start.css`, `src/inventory.css`, `src/repairs.css`
    - Replace hard-coded colors with CSS variables set by task 1.2.
    - Map the current look to the default theme so the default view does not change.
    - Done when no hard-coded color values remain in these files outside the palette definitions (checked with a grep).
    - _Requirements: 3.3, 3.7_

  - [x]* 1.4 Write property test for theme persistence
    - **Property 3: Theme Persistence Round-Trip**
    - Use `tests/theme.test.mjs`. For each theme: set, create a new instance on the same fake storage, and check that the theme is restored.
    - **Validates: Requirements 3.4**

  - [x]* 1.5 Write property test for WCAG contrast of palettes
    - **Property 4: WCAG AA Contrast Compliance**
    - Use `tests/contrast.test.mjs`. Check text pairs against 4.5:1 (light and dark) and 7:1 (high-contrast), and graphic pairs against 3:1.
    - The design's high-contrast palette fails on black: primary `#0000ff` is 2.44:1, accent `#ff00ff` is 6.70:1, error `#ff0000` is 5.25:1, and success `#008000` is 4.09:1. Light success `#28a745` is 3.13:1 on white, so it can only be used for graphics. Update the palette values in `src/game/theme-system.ts` until the test passes, and record the changed values in `design.md`.
    - **Validates: Requirements 3.7, 7.4, 7.5**

- [x] 2. [Tier 1] Icons, settings panel, responsive layout and main menu
  - [x] 2.1 Create icon library in `src/game/icon-library.ts`
    - Provide the 25 inline SVG icons from design section 3: 8 UI, 5 circuit, 5 status, 3 mode, 4 social/export.
    - `getIcon(name, label?)` returns SVG markup. Icons without a label are `aria-hidden`. Icons with a label get `role="img"` and `aria-label`.
    - Done when all 25 names resolve and an unknown name throws.
    - _Requirements: 3.1, 7.8_

  - [x] 2.2 Create settings panel in `src/game/settings-panel.ts` and dialog markup in `index.html`
    - Add a theme selector (light, dark, high-contrast) using the icons from task 2.1, with a label for each control.
    - Persist the choice through task 1.2.
    - Done when changing the selector updates `data-theme` and `deon.theme`.
    - _Requirements: 3.3, 7.1_

  - [x] 2.3 Add responsive layout, hover states and animation timing to `src/styles.css`, `src/start.css`, `src/inventory.css`
    - Use three breakpoints: below 576 px (mobile), 576 to 992 px (tablet), above 992 px (desktop).
    - Mobile stacks panels vertically and shows a collapsible menu toggle. Landscape keeps panels proportional.
    - Give icon hover transitions 200 ms. Give panel and menu animations 300 to 500 ms.
    - Set a minimum touch target of 48 by 48 px for `(pointer: coarse)`.
    - Keep the demo circuit usable at 375 px width.
    - Done when the three breakpoints and the 48 px rule exist in CSS, and `npm exec -- tsc --noEmit` and `npm run build` pass.
    - _Requirements: 2.8, 3.2, 3.5, 3.6, 3.8, 11.1, 11.2, 11.3, 11.5_

  - [x] 2.5 Add pinch zoom on the breadboard in `src/game/board-zoom.ts` and `src/game/breadboard-panel.ts`
    - Two touch pointers on `.breadboard-viewport` scale the contact grid between 1× and 3×, centered on the pinch midpoint. One pointer keeps the existing tap and terminal drag behavior.
    - Export the pure helper `pinchScale(startDistance, distance, startScale)` clamped to [1, 3].
    - Done when the helper clamps to [1, 3] and two-pointer moves change the grid scale (decision D10).
    - _Requirements: 2.8, 11.4_

  - [x] 2.4 Create main menu in `src/game/main-menu.ts` and markup in `index.html`
    - Export `mountMainMenu(handlers)` with five entries: New, Load, Settings, Help, Examples.
    - Examples stays disabled until task 8.5 mounts the library. Help is wired in task 5.2.
    - Done when the menu renders five labeled buttons and each button calls its handler.
    - _Requirements: 3.9_

- [x] 3. [Tier 1] Interactive onboarding tutorial
  - [x] 3.1 Create tutorial state machine in `src/game/tutorial-system.ts`
    - Export the `TutorialStep` type (`step1-select`, `step2-place`, `step3-power`, `complete`, `skipped`).
    - Export a pure function `advanceTutorial(state, event)`. Events that do not match the current step return the state unchanged.
    - Export `skipTutorial`, `resetTutorial`, and `completeTutorial`.
    - Persist the state under `deon.tutorial` through task 1.1, so completion survives reloads and the tutorial does not reappear.
    - Done when out-of-order events leave the state unchanged and a reload keeps the completed state.
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.7_

  - [x] 3.2 Create tutorial overlay in `src/game/tutorial-panel.ts` and markup in `index.html`
    - The overlay is non-blocking: only the card captures pointer events, so the canvas stays interactive and player movement is not locked (requirement 1.1 wins over the design's integration table).
    - Highlight the target element with a CSS class. Show a step text and Next and Skip buttons.
    - Keyboard: arrow keys move focus between buttons, Enter activates, Escape skips.
    - On completion, show Repeat and Dismiss buttons.
    - Done when the overlay root has `pointer-events: none` and only the card has pointer events.
    - _Requirements: 1.1, 1.2, 1.5, 1.6, 1.9_

  - [x] 3.3 Connect tutorial to bench events in `src/game/inventory-panel.ts`, `src/game/breadboard-panel.ts`, `src/game/supply-panel.ts`
    - Add optional callbacks: item selection (step 1), part placement on the board (step 2), supply enabled (step 3).
    - Dispatch these events to `advanceTutorial` from task 3.1.
    - Done when completing the three actions in order moves the state to `complete`.
    - _Requirements: 1.3, 1.4, 1.5_

  - [x]* 3.4 Write property test for tutorial transitions
    - **Property 1: Tutorial State Machine Transitions**
    - Use `tests/tutorial.test.mjs`. Generate random event sequences. Each transition must go to the expected next step or be a no-op.
    - **Validates: Requirements 1.3, 1.4, 1.5**

- [x] 4. [Tier 1] Demo circuit, autosave and undo
  - [x] 4.1 Create demo circuit in `src/game/demo-circuit.ts`
    - Export `createDemoBoard(layout)`. It builds a `Breadboard` with an LED, a 330 Ω resistor, and the latching SPDT `switch`. Power comes from the supply at 5 V (decision D2).
    - Done when the returned board contains exactly one LED, one resistor, one switch, and the 5 V supply settings.
    - _Requirements: 2.2_

  - [x] 4.2 Load the demo on first visit and from the menu
    - When no `deon.workbench*` key exists, load the demo instead of an empty board.
    - Add "Load Demo" to the main menu (task 2.4) and to the settings panel (task 2.2).
    - Play the ready sound from `src/game/workbench-audio.ts` when the demo loads. Add the cue if it does not exist.
    - Done when a clean storage opens with the demo parts on the board.
    - _Requirements: 2.1, 2.7, 2.9_

  - [x] 4.3 Check LED on/off drawing in `src/game/breadboard-face.ts`
    - Confirm the LED branch of `drawBreadboardParts` draws a different state for powered and unpowered readback. Fix the drawing if it does not.
    - Solve on every change so the LED state updates on the next input event.
    - Done when the LED draw state differs between a powered and an unpowered readback (checked in task 4.4).
    - _Requirements: 2.3, 2.5, 2.6_

  - [x]* 4.4 Write property test for demo electrical correctness
    - **Property 2: Demo Circuit Electrical Correctness**
    - Use `tests/demo-circuit.test.mjs`. With the switch closed, LED current must match (5 V − Vf) / 330 Ω within the tolerance of the Vf in `ledJunction` (`src/game/semiconductor-models.ts`). The design's 2 V is an approximation. With the switch open, current must be 0.
    - Measure that one solve after a switch change takes under 50 ms.
    - **Validates: Requirements 2.2, 2.4, 2.5, 2.6**

  - [x] 4.5 Add autosave every 30 seconds in `src/game/workbench-save.ts`
    - Mark the workbench dirty on change. A 30 s timer saves when dirty. Also save on `pagehide` and `visibilitychange`, so orientation changes keep the state.
    - Save records include a timestamp. Add it if the current format does not have one.
    - Done when a clean workbench does not save on the timer.
    - _Requirements: 11.6, 12.1, 12.4_

  - [x]* 4.6 Write property test for autosave interval
    - **Property 8: State Persistence Auto-Save Interval**
    - Use `tests/autosave.test.mjs` with fake timers. Dirty state saves once per 30 s. Clean state does not save. The saved record includes the timestamp and board data.
    - **Validates: Requirements 12.1, 12.4**

  - [x] 4.7 Add New Circuit with save prompt and quota prompt
    - Add "New Circuit" to the main menu (task 2.4). If the board has parts, ask to save first. Clearing the board requires confirmation.
    - When the storage result from task 1.1 reports a quota failure, show a prompt with options to delete an old board. The export option is added in task 15.1.
    - Done when New Circuit never clears parts without confirmation.
    - _Requirements: 2.7, 12.3, 12.5_

  - [x] 4.8 Validate restored state in `src/game/workbench-save.ts`
    - `restoreWorkbench` returns a report (valid, or a list of problems such as unknown item keys or invalid parts). It does not throw.
    - On load, if a valid saved workbench exists, offer Restore or New.
    - Done when a corrupted record returns a report and the app opens the demo or an empty board.
    - _Requirements: 12.2, 12.6_

  - [x] 4.9 Create undo history in `src/game/undo-history.ts` and wire it into `src/game/breadboard-panel.ts`
    - Export a stack class with `push`, `undo`, `redo`, `canUndo`, `canRedo`, and a cap of 20 entries. A new push clears the redo stack.
    - Replace the `history` arrays in `breadboard-panel.ts` with this class. Add redo with Ctrl+Y and Ctrl+Shift+Z.
    - Done when Ctrl+Z, Ctrl+Y, and Ctrl+Shift+Z work in the bench, and the stack keeps at most 20 entries.
    - _Requirements: 12.8_

  - [x]* 4.10 Write property test for undo depth
    - **Property 9: Undo/Redo History Depth**
    - Use `tests/undo-history.test.mjs`. For random action sequences, at least 20 prior states can be undone and then redone in order.
    - **Validates: Requirements 12.8**

- [x] 5. [Tier 1] Help, tooltips and error feedback
  - [x] 5.1 Create help content and search in `src/game/help-system.ts`
    - Include at least the 10 topics from the design: getting started, components guide, circuit basics, troubleshooting, keyboard shortcuts, challenges, export and share, accessibility, performance tips, and FAQ.
    - Include at least 15 FAQ entries. Each entry has a question, an answer, a category, and keywords.
    - `searchTopics` and `searchFAQ` return matches with highlight ranges.
    - All strings go through `tr()` from `src/game/locale.ts` in English and Spanish. Portuguese is not included (decision D8).
    - Done when searching "LED" returns the troubleshooting entry with highlight ranges.
    - _Requirements: 10.3, 10.5, 10.7, 10.8_

  - [x] 5.2 Create help panel in `src/game/help-panel.ts` and markup in `index.html`
    - Add a dialog with a search field, the topic list, and the FAQ. Use text of at least 14 px.
    - Wire the Help entry in the main menu (task 2.4). Add a "View Tutorial" button that resets the tutorial (task 3.1) and opens the overlay (task 3.2).
    - Done when "View Tutorial" reopens the overlay after the tutorial is complete.
    - _Requirements: 1.8, 10.1, 10.9_

  - [x] 5.3 Add component tooltips in `src/game/contact-tooltip.ts`
    - Show the component name, function, typical uses, and the item art from `createInventoryArt` in `src/game/inventory-art.ts`.
    - Use the topic text from `src/game/help-system.ts`.
    - Done when hovering a placed part shows its name and function.
    - _Requirements: 10.2_

  - [x] 5.4 Give diagnostics what, why and fix fields in `src/game/error-messages.ts` and `src/game/circuit-diagnostics.ts`
    - Create `src/game/error-messages.ts` with a code and three plain-language fields (what, why, fix) per error, in English and Spanish.
    - Keep the existing checks in `circuit-diagnostics.ts`. Add codes for open circuit, overload, and short circuit. Each diagnostic returns a code and a reference to the affected contacts, so the board can highlight them.
    - Done when every diagnostic returns all three fields in plain text.
    - _Requirements: 10.4, 13.1, 13.2_

  - [x] 5.5 Add Retry and Recover actions for recoverable errors
    - A failed save shows Retry (runs the save from task 4.5 again). A failed undo shows Recover (restores the last saved workbench).
    - Non-recoverable errors offer New Circuit (task 4.7).
    - Done when a failed save shows a Retry button that calls the save function.
    - _Requirements: 13.3, 13.4_

  - [x]* 5.6 Write property test for error message completeness
    - **Property 12: Error Message Completeness**
    - Use `tests/error-messages.test.mjs`. For every error code, the what, why, and fix fields are non-empty plain text with no HTML tags.
    - **Validates: Requirements 13.2, 13.7**

- [x] 6. Checkpoint - Ensure all tests pass, ask the user if questions arise.

- [x] 7. [Tier 2] Visual feedback
  - [x] 7.1 Create LED brightness model in `src/game/led-glow.ts`
    - Export `ledBrightness(mA, ratedMa)`, which returns a value in [0, 1]. It is 0 at 0 mA, 1 at rated current, and clamped above that.
    - Export a standby style for powered circuits with no current.
    - Done when the function is exported and is monotonic over the test range.
    - _Requirements: 4.3, 4.9_

  - [x]* 7.2 Write property test for LED glow proportionality
    - **Property 14: LED Glow Intensity Proportionality**
    - Use `tests/led-glow.test.mjs`. For random increasing current pairs, brightness does not decrease. Zero current gives zero brightness.
    - **Validates: Requirements 4.3, 4.9**

  - [x] 7.3 Draw animated current flow in `src/game/breadboard-face.ts` and `src/game/current-flow.ts`
    - Use `readConductorCurrents` results. Animate a dash pattern along each conductor. Speed scales with current, and direction follows the sign of current.
    - Draw on the existing 2D face canvas. The design's Three.js shader does not apply because the board is a canvas texture.
    - Skip conductors below `visibleCurrent`. Redraw only when readback or animation phase changes.
    - Done when the drawing function draws no flow when current is zero.
    - _Requirements: 4.1, 4.2_

  - [x] 7.4 Color conductors by continuity in `src/game/breadboard-face.ts` and `src/game/current-flow.ts`
    - Continuous conductors are green, broken ones red, and warnings yellow. A powered circuit with no current uses muted colors and shows a status text.
    - Done when the color mapping returns green, red, and yellow for the matching inputs.
    - _Requirements: 4.5, 4.6, 4.9_

  - [x] 7.5 Show node voltage labels in `src/game/breadboard-face.ts` and `src/game/power-supply.ts`
    - Expose the node potentials from the solver result that `readSupply` uses. Add a getter if they are not exposed.
    - Draw numeric labels on occupied contacts when a "Show voltages" toggle is on.
    - Done when each label matches `measureVoltage` for the same probe.
    - _Requirements: 4.4_

  - [x] 7.6 Show overload warnings in `src/game/breadboard-face.ts` and `src/game/workbench-audio.ts`
    - An overload diagnostic from task 5.4 draws a warning overlay on the affected part and highlights its contacts.
    - Add an alert cue to `workbench-audio.ts` and play it on overload.
    - Done when an overload diagnostic produces an overlay state and the alert cue.
    - _Requirements: 4.7, 13.6_

  - [x] 7.7 Update the voltage readout while dragging in `src/game/voltage-knob.ts`
    - Update the readout on `pointermove`, not only on release.
    - Done when the bound value label changes during a drag.
    - _Requirements: 4.8_

  - [x] 7.8 Create performance monitor in `src/game/performance-monitor.ts`
    - Feature-detect `performance.memory` and `navigator.getBattery`. These APIs are not standard in every browser.
    - Warn when memory exceeds 150 MB. Enable performance mode when memory is high, the battery is low, or `prefers-reduced-motion` is set. Performance mode lowers the animation frame rate, turns off the current flow animation from task 7.3, and reduces visual effects.
    - Log frame time and memory while performance is degraded.
    - Done when `isPerformanceMode()` is exported and returns true when `prefers-reduced-motion` is set.
    - _Requirements: 4.10, 6.9, 6.10, 11.7, 14.5_

  - [x]* 7.9 Write property test for visual consistency
    - **Property 5: Visual Feedback Electrical Consistency**
    - Use `tests/visual-consistency.test.mjs`. For random boards, the LED brightness input, flow direction, voltage labels, and continuity colors all come from the same solver output.
    - **Validates: Requirements 4.1, 4.3, 4.4, 4.5**

- [x] 8. [Tier 2] Example circuits library
  - [x] 8.1 Create template framework and templates 2, 3 and 5 in `src/game/example-circuits.ts`
    - Define `CircuitTemplate` with `id`, `title`, `objective`, `difficulty`, `tags`, `learningNotes`, and `parametricComponents`.
    - Write builders that follow `createRepairCircuit` in `src/game/repair-circuit.ts`.
    - Templates: transistor amplifier (NPN from `semiconductor-models.ts`, DC bias, LED load), light sensor with LED (`component-models.ts`), and the tinkerer's playground (basic parts).
    - The speaker and signal source are not modeled, so the amplifier uses DC bias (decision D5).
    - Done when each builder returns a board for which `checkCircuit` reports no error-level diagnostics.
    - _Requirements: 5.2, 5.4, 5.5, 5.6_

  - [x] 8.2 Add the power supply demo template in `src/game/example-circuits.ts`
    - Diode rectifier with a capacitor filter on the DC supply. The transformer is omitted (decision D4).
    - Done when the template builder passes the check from task 8.7.
    - _Requirements: 5.4, 5.5_

  - [x] 8.3 Add the LED blinker template in `src/game/example-circuits.ts`
    - Astable NE555 (`timer` item) driving an LED through a resistor (decision D3).
    - Done when the template builder passes the check from task 8.7.
    - _Requirements: 5.4, 5.5_

  - [x] 8.4 Load templates into a new bench board in `src/game/bench-layout.ts`
    - `loadTemplate(id)` adds a new bench board tagged with the template id. The user's current board is not replaced, which keeps "Save As" as the default.
    - Done when loading a template adds one board and the template builder runs within 1 second.
    - _Requirements: 5.3, 5.7_

  - [x] 8.5 Create library grid in `src/game/example-library-panel.ts` and markup in `index.html`
    - Show exactly five cards. Each card has a thumbnail rendered with `drawBreadboardFace` at a small size, a title, a difficulty label, and learning notes shown when the template loads.
    - Hovering a card highlights the circuit and shows usage instructions.
    - Mount the panel from the Examples entry in the main menu (task 2.4).
    - Done when five cards render and Examples opens the library.
    - _Requirements: 3.9, 5.1, 5.2, 5.6, 5.8, 5.9_

  - [x] 8.6 Add parametric sliders in `src/game/example-library-panel.ts`
    - For templates with `parametricComponents`, show a slider bound to the adjustable part (`isAdjustable` in `src/game/breadboard.ts`). The slider updates the circuit in real time.
    - Done when moving the slider changes the solved readback for the bound part.
    - _Requirements: 5.10_

  - [x]* 8.7 Write property test for template completeness
    - **Property 6: Example Circuit Template Completeness**
    - Use `tests/example-circuits.test.mjs`. Each registered template has every metadata field, and its builder returns a board with no error-level diagnostic. Templates blocked by D3 or D4 are checked once they exist.
    - **Validates: Requirements 5.2, 5.4, 5.5, 5.6**

- [x] 9. [Tier 2] Performance and lazy loading
  - [x] 9.1 Lazy-load example circuits and help content in `src/main.ts` and `src/game/main-menu.ts`
    - Load `example-circuits.ts` and `help-system.ts` with dynamic `import()` on first open, so they are not in the entry chunk.
    - Done when `npm run build` emits them as separate chunks.
    - _Requirements: 6.3, 6.4, 6.6, 11.8_

  - [x]* 9.2 Write bundle size check
    - Use `tests/bundle-size.test.mjs`. After a build, gzip the entry chunk in `dist` and assert it is under 400 KB. Skip the check if `dist` does not exist.
    - _Requirements: 6.5_

- [x] 10. Checkpoint - Ensure all tests pass, ask the user if questions arise.

- [x] 11. [Tier 3] Challenges and achievements
  - [x] 11.1 Create challenge library in `src/game/challenges.ts`
    - Define at least 10 challenges across beginner, intermediate, and advanced levels.
    - Each challenge has a description, a target board, `points` in the 10 to 100 range, a `successCriteria(board, power)` predicate built on `checkCircuit`, and three hints.
    - Done when every challenge has points in range and exactly three hints.
    - _Requirements: 8.1, 8.2, 8.4, 10.10_

  - [x] 11.2 Create achievements and leaderboard in `src/game/achievement-system.ts`
    - Track points, badges, completed challenge ids, and streak. Persist under `deon.achievements` through task 1.1.
    - The leaderboard keeps entries with rank, player name, points, challenges completed, and timestamp. The name is stored only in local storage.
    - Done when completing a challenge awards points, unlocks its badge, and adds a leaderboard entry.
    - _Requirements: 8.3, 8.5, 8.6_

  - [x]* 11.3 Write property test for challenge completion
    - **Property 7: Challenge Completion and Point Allocation**
    - Use `tests/achievements.test.mjs`. For random completions, points are in range, the badge is unlocked, and the leaderboard entry exists with a timestamp.
    - **Validates: Requirements 8.3, 8.5, 8.6**

  - [x] 11.4 Create challenge panel in `src/game/challenge-panel.ts` and markup in `index.html`
    - Show the current objective, progress, and remaining steps.
    - Hints reveal one level per request, from level 1 to level 3.
    - Done when each hint request reveals only the next level.
    - _Requirements: 8.4, 10.10_

  - [x] 11.5 Add milestones, gallery and leaderboard view in `src/game/challenge-panel.ts`
    - Show a congratulations message at 50 points and at 5 challenges.
    - Show a gallery of earned and locked badges with descriptions.
    - Show a leaderboard with at least five rows. Empty rows are allowed.
    - Done when the 50-point message appears once when the threshold is crossed.
    - _Requirements: 8.6, 8.7, 8.8_

- [x] 12. [Tier 3] Export, share and print
  - [x] 12.1 Create JSON export and import in `src/game/export-share.ts`
    - Export the bench boards and supply settings with `encodeWorkbench`, plus metadata (name, created, modified, version).
    - Import validates the file with `restoreWorkbench` (task 4.8). This format replaces the design's `components` and `connections` schema, because the existing model is the source of truth (decision D9).
    - Done when export followed by import restores the same boards and settings.
    - _Requirements: 9.1, 9.2, 12.7_

  - [x]* 12.2 Write property test for export round-trip
    - **Property 11: Export/Import Circuit Round-Trip**
    - Use `tests/export-roundtrip.test.mjs`. For random boards, export then import gives an equivalent board and settings.
    - **Validates: Requirements 9.1, 9.2**

  - [x] 12.3 Create PNG export in `src/game/image-export.ts`
    - Render the board face to an offscreen canvas at 1200 by 800 px. Draw the title, notes, component labels, and power indicators. Return `canvas.toBlob('image/png')`.
    - Done when the function returns a PNG blob from a canvas that is 1200 by 800 px.
    - _Requirements: 9.3, 9.4_

  - [x] 12.4 Add share links and social messages in `src/game/export-share.ts` and `src/main.ts`
    - Encode the export from task 12.1 in the URL hash. On startup, a valid hash loads the circuit through the validator from task 12.1.
    - Build share messages for WhatsApp, Twitter/X, and Discord that include the link.
    - Links do not expire. Requirement 9.7 asks for a 90-day minimum (decision D1).
    - Done when a link round-trips through hash parsing.
    - _Requirements: 9.5, 9.6, 9.7, 9.9, 9.10_

  - [x] 12.5 Create print document in `src/game/print-schematic.ts`
    - Build a print document with the schematic image from task 12.3, a component legend, and the notes. `print()` opens it with `window.print`. The module injects its own print CSS.
    - Done when the document has one legend entry for each placed part.
    - _Requirements: 9.8_

- [x] 13. [Tier 3] Accessibility
  - [x] 13.1 Create screen reader announcer in `src/game/accessibility.ts` and markup in `index.html`
    - Add `#accessibility-announcer` with polite and assertive live regions. Export `announce(text, priority)`.
    - Announce tutorial steps and errors. Errors use the assertive region.
    - Done when `announce` writes to the matching live region.
    - _Requirements: 7.3, 13.7_

  - [x] 13.2 Add keyboard navigation and focus indicators in `src/game/accessibility.ts` and `src/styles.css`
    - Tab moves through the menu, panels, tutorial, and library. Escape closes dialogs. Enter activates the focused control.
    - Use a 2 px outline on `:focus-visible`.
    - Done when every button in `index.html` is reachable by Tab, which is checked by reading the markup.
    - _Requirements: 7.2_

  - [x] 13.3 Add text scaling in `src/game/settings-panel.ts` and `src/styles.css`
    - Offer a text size control from 75% to 150% in 25% steps. Apply it as the root font size, and use relative units in layout.
    - Persist the choice.
    - Done when setting 125% changes the root font size to 125% and the value is saved.
    - _Requirements: 7.6, 7.7_

  - [x] 13.4 Add high-contrast bold text and labels in `src/styles.css` and the panel modules
    - High-contrast theme uses bold font weight.
    - Every icon-only button has an `aria-label`. Every form control has a label. Every image has alt text.
    - Done when a grep over `index.html` and `src/game/*-panel.ts` finds no button without text or an `aria-label`.
    - _Requirements: 7.1, 7.5, 7.8_

  - [x] 13.5 Add form validation messages in `src/game/supply-panel.ts`
    - When the current limit or voltage is out of range (`currentLimitRange`, `voltageRange`), show an inline message linked to the input with `aria-describedby`. The message suggests a valid range.
    - Done when an out-of-range value shows the message and a valid value clears it.
    - _Requirements: 7.9, 13.5_

  - [x]* 13.6 Write property test for keyboard coverage
    - **Property 10: Keyboard Navigation Coverage**
    - Uses `jsdom` (decision D6).
    - Use `tests/keyboard-coverage.test.mjs`. Every interactive element is focusable and has a visible focus style.
    - **Validates: Requirements 1.9, 7.2**

  - [ ]* 13.7 Write property test for layout reflow
    - **Property 13: Responsive Layout Reflow**
    - **OPEN: needs a headless browser with a layout engine (decision D6). jsdom does not compute layout.**
    - Use `tests/layout-reflow.test.mjs`. At each text scale from 75% to 150%, there is no horizontal scroll at 1280 px width.
    - **Validates: Requirements 7.6, 7.7, 11.1**

- [ ] 14. [Tier 3] Analytics
  - [x] 14.1 Create local analytics in `src/game/analytics.ts` and the toggle in `src/game/settings-panel.ts`
    - Add an opt-in toggle, off by default, stored under `deon.analytics`.
    - When enabled, record anonymized events: feature usage, error codes from task 5.4, page load time from performance entries, and session duration. Do not record identifiers or IP data.
    - When disabled, record nothing.
    - Done when no events are recorded while the toggle is off.
    - _Requirements: 14.1, 14.2, 14.3, 14.4_

  - [ ] 14.2 Batch and send analytics at session end
    - **BLOCKED until decision D7 is resolved.** The design has no endpoint, and the design rules out a backend.
    - Send only when the user has opted in.
    - Done when the send path is skipped while analytics is off.
    - _Requirements: 14.6_

- [x] 15. [Tier 3] Final integration
  - [x] 15.1 Wire Tier 3 entries and verify the build in `src/game/main-menu.ts`, `src/game/help-system.ts`, `src/main.ts`, `package.json`
    - Add Challenges, Export, Share, Print, and Analytics. Keep the five primary menu actions from task 2.4 (requirement 3.9). Put the other entries under Help or a Tools submenu.
    - Add the export option to the quota prompt from task 4.7.
    - Add the new test files to the `test` script in `package.json`.
    - Run `npm exec -- tsc --noEmit`, `npm run build`, and `npm test`. Fix failures.
    - Done when all three commands exit with code 0.
    - _Requirements: 3.9, 9.1, 10.1_

- [x] 16. Final checkpoint - Ensure all tests pass, ask the user if questions arise.

## Notes

### Implementation notes

- Task 2.3: the new responsive rules, hover timing and 48 px targets live in `src/ui.css`. Task 1.3 moved every color in the four existing stylesheets to `--ui-*` variables generated in `src/theme.css`.
- Task 4.3 and 7.7 needed no new drawing code: LEDs already glowed with current and the knob already updated during a drag. Task 4.3 adds a faint standby glow for powered boards with no LED current.
- Task 7.3 extends the existing Spectrum view (speed now scales with current, colors follow continuity) instead of adding a second animation.
- Task 8.4 loads a template into the active board as one undoable step after a confirmation, instead of adding a new bench board. The mat often has no free space for another board.
- Task 8.3: the NE555 blinker sinks the LED current (VCC → LED → OUT). With the LED sourced from OUT, the solver shrinks its step to 1 ns and stalls. That is an existing solver issue, not fixed here.
- `advanceSupply` (`power-supply.ts`) ignored a floating-point leftover below the minimum step that could falsely end a transient and freeze oscillators. Fixed; all 29 original circuit tests still pass.
- Task 14.1 stores events only in the browser. 14.2 stays blocked (D7).
- Task 13.7 stays open (D6).

### Resolved decisions

- **D1. Share link expiry (task 12.4).** Links do not expire. Requirement 9.7 is not met, by decision.
- **D2. Switch type (tasks 4.1, 4.4).** Use a latching switch. The existing `switch` item is an SPDT slide switch that holds its position, so the demo reuses it instead of adding a duplicate model.
- **D3. LED blinker (task 8.3).** The NE555 is already modeled as the `timer` item (`component-models.ts`). The blinker reuses it. Unblocked.
- **D4. Power supply demo (task 8.2).** Confirmed: DC supply with rectifier diode and capacitor filter, no transformer. Unblocked.
- **D5. Amplifier (task 8.1).** Confirmed: DC bias with an LED load.
- **D6. Test dependencies.** Approved: `fast-check` and `jsdom` as dev dependencies. Property 13 (layout reflow) needs a real layout engine; jsdom has none, so task 13.7 stays open until a headless browser is added.
- **D7. Analytics endpoint (task 14.2).** Stays blocked.
- **D8. Languages.** English and Spanish only.
- **D9. Export format (task 12.1).** Use the existing `encodeWorkbench` format plus metadata.
- **D10. Touch input.** Included in Tier 1 (task 2.5). The game already supports a left-half move stick, drag to look, tap to open hardware, terminal drag, and press-and-hold pushbuttons. Task 2.5 adds pinch zoom on the breadboard and 48 px touch targets.

### Design and requirements conflicts and gaps

- **Contrast palette (requirements 3.7, 7.5).** The design's high-contrast palette fails the 7:1 rule for several text pairs. Task 1.5 enforces the rule and the design must be updated.
- **Tutorial movement (requirement 1.1).** The design's integration table disables player movement during the tutorial. Requirement 1.1 says the tutorial must not block canvas interaction. The plan follows the requirement.
- **Existing code overlap.** The design proposes new modules that already exist in some form: current flow (`current-flow.ts`), diagnostics (`circuit-diagnostics.ts`), persistence (`workbench-save.ts`), locale (`locale.ts`), undo (`breadboard-panel.ts`), and repair-style circuit builders (`repair-circuit.ts`). The plan extends these modules.
- **File layout.** The design uses `src/game/types/`, `src/game/ui/`, `src/styles/`, and `deon::` storage keys. The codebase uses a flat `src/game/`, `src/*.css`, and `deon.` keys. The plan follows the codebase.
- **Current flow rendering.** The design uses a Three.js shader. The board is a 2D canvas texture, so task 7.3 animates on the canvas.
- **Offline and network requirements (8.10, 13.8).** The design has no network component. These requirements are not covered. They apply only if a backend is added.
- **Custom challenges (8.9).** The design defers this to v3. Not covered.
- **External documentation link (10.6).** No URL is known. Not covered.
- **Video captions (7.10).** Deon has no video content. Not applicable.
- **Asset compression and WebP (6.1, 6.2).** The design gives no tool. Only `src/assets/start-diorama.jpg` exists. Not covered (decision needed).
- **Frustum culling, LOD and instancing (6.7).** The design gives no concrete targets. Not covered.
- **Measured targets (3.10, 6.8, 2.4 latency on real hardware, 7.7).** Paint times, Lighthouse scores, and frame rates need a browser and measurement. Task 4.4 checks solver latency only.
- **Workspace rule.** The project rule asks for a manual check of the opening view, table, movement, and reset. Automated tasks cannot replace it. Run it manually after task 15.1.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "4.1", "4.5", "4.9", "5.1"] },
    { "id": 1, "tasks": ["1.2", "3.1", "4.3", "4.4", "4.6", "4.8", "4.10", "5.3", "5.4"] },
    { "id": 2, "tasks": ["1.3", "1.4", "1.5", "2.2", "3.4", "5.6"] },
    { "id": 3, "tasks": ["2.3", "2.4", "2.5"] },
    { "id": 4, "tasks": ["3.2", "4.2"] },
    { "id": 5, "tasks": ["3.3", "4.7", "5.2"] },
    { "id": 6, "tasks": ["5.5"] },
    { "id": 7, "tasks": ["6"] },
    { "id": 8, "tasks": ["7.1", "7.7", "8.1"] },
    { "id": 9, "tasks": ["7.2", "8.2", "8.4"] },
    { "id": 10, "tasks": ["7.3", "8.3"] },
    { "id": 11, "tasks": ["7.4", "7.8", "8.7"] },
    { "id": 12, "tasks": ["7.5"] },
    { "id": 13, "tasks": ["7.6", "7.9"] },
    { "id": 14, "tasks": ["8.5"] },
    { "id": 15, "tasks": ["8.6", "9.1"] },
    { "id": 16, "tasks": ["9.2"] },
    { "id": 17, "tasks": ["10"] },
    { "id": 18, "tasks": ["11.1", "12.1", "12.3", "13.1"] },
    { "id": 19, "tasks": ["11.2", "12.2", "12.4", "12.5", "13.2", "13.5"] },
    { "id": 20, "tasks": ["11.3", "11.4", "13.3", "13.6"] },
    { "id": 21, "tasks": ["11.5", "13.7", "14.1"] },
    { "id": 22, "tasks": ["13.4", "14.2"] },
    { "id": 23, "tasks": ["15.1"] },
    { "id": 24, "tasks": ["16"] }
  ]
}
```
