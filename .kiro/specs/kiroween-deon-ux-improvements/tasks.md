# Implementation Plan: Kiroween UX Improvements

## Overview

This plan turns design.md into coding tasks for the existing Vite + Three.js + TypeScript project. Tasks are grouped by tier: Tier 1 (requirements 1-5), Tier 2 (requirements 6-10, 13), Tier 3 (requirements 11-12).

The previous spec (kiroween-deon-improvements) completed all tasks. This spec adds UX improvements that make repairs feel real, the city feel alive, and create a clear learning path.

## Tasks

### Tier 1: Critical (Requirements 1-5)

- [x] 1. Repair Visual Feedback Foundation
  - [x] 1.1 Create repair object state manager in src/game/repair-visuals.ts
  - [x] 1.2 Add lamp broken/working state to src/diorama/starter-home.ts
  - [x] 1.3 Add fan broken/working state to src/diorama/repair-props.ts
  - [x] 1.4 Add chime broken/working state to src/diorama/repair-props.ts
  - [x] 1.5 Integrate repair visuals with repair-jobs in src/game/repair-jobs.ts
  - [x]* 1.6 Write property test for repair state consistency

- [x] 2. Ghost Circuit System
  - [x] 2.1 Create ghost circuit renderer in src/game/ghost-circuit.ts
  - [x] 2.2 Add input blocking for ghost mode in src/game/breadboard-panel.ts
  - [x] 2.3 Add ghost circuit toggle to repair panel in src/game/repair-test.ts
  - [x] 2.4 Add assisted completion marking in src/game/repair-jobs.ts
  - [x]* 2.5 Write property test for ghost circuit safety

- [x] 3. Repair Schematic Diagram
  - [x] 3.1 Create schematic diagram renderer in src/game/repair-schematic.ts
  - [x] 3.2 Add lamp schematic to src/game/repair-schematic.ts
  - [x] 3.3 Add fan schematic to src/game/repair-schematic.ts
  - [x] 3.4 Add chime schematic to src/game/repair-schematic.ts
  - [x] 3.5 Add schematic panel to repair test in src/game/repair-test.ts

- [ ] 4. City Response System
  - [x] 4.1 Create city response manager in src/game/city-response.ts
  - [x] 4.2 Add lamp completion response to src/game/city-response.ts
  - [x] 4.3 Add fan completion response to src/game/city-response.ts
  - [x] 4.4 Add chime completion response to src/game/city-response.ts
  - [ ] 4.5 Add NPC reaction to city response in src/game/city-response.ts
  - [x] 4.6 Add skippable city response in src/game/city-response.ts

- [x] 5. Adaptive Difficulty System
  - [x] 5.1 Create failure tracker in src/game/adaptive-difficulty.ts
  - [x] 5.2 Add help escalation logic to src/game/adaptive-difficulty.ts
  - [x] 5.3 Integrate adaptive difficulty with repair-jobs in src/game/repair-jobs.ts
  - [x] 5.4 Add no-penalty completion for assisted repairs in src/game/repair-jobs.ts
  - [x]* 5.5 Write property test for adaptive difficulty escalation

- [x] 6. Checkpoint - Ensure all tests pass

### Tier 2: Important (Requirements 6-10, 13)

- [ ] 7. Example Circuits Expansion
  - [ ] 7.1 Add 5 new circuits to src/game/example-circuits.ts
  - [ ] 7.2 Add difficulty ordering and filtering to src/game/example-circuits.ts
  - [ ] 7.3 Add related challenges linking to src/game/example-circuits.ts
  - [ ] 7.4 Add "Try next" suggestion to src/game/example-circuits.ts
  - [ ]* 7.5 Write property test for example circuits expansion

- [ ] 8. Travel Adventure Mode
  - [ ] 8.1 Create mini-quest system in src/game/travel-adventures.ts
  - [ ] 8.2 Add package quest to src/game/travel-adventures.ts
  - [ ] 8.3 Add component quest to src/game/travel-adventures.ts
  - [ ] 8.4 Add landmark quest to src/game/travel-adventures.ts
  - [ ] 8.5 Add quest decline and timeout to src/game/travel-adventures.ts

- [ ] 9. Daily Challenges
  - [ ] 9.1 Create daily challenge generator in src/game/daily-challenges.ts
  - [ ] 9.2 Add daily challenge constraints to src/game/daily-challenges.ts
  - [ ] 9.3 Add double points and badges to src/game/daily-challenges.ts
  - [ ] 9.4 Add daily challenge history to src/game/daily-challenges.ts
  - [ ] 9.5 Add daily challenge notification to src/game/app-ui.ts
  - [ ]* 9.6 Write property test for daily challenge reset

- [ ] 10. City NPCs
  - [ ] 10.1 Create NPC manager in src/game/npc-manager.ts
  - [ ] 10.2 Add NPC wandering to src/game/npc-manager.ts
  - [ ] 10.3 Add NPC contextual comments to src/game/npc-manager.ts
  - [ ] 10.4 Add NPC weather reactions to src/game/npc-manager.ts
  - [ ] 10.5 Add NPC celebration to src/game/npc-manager.ts
  - [ ] 10.6 Add NPC toggle to src/game/settings-panel.ts
  - [ ]* 10.7 Write property test for NPC contextual comments

- [ ] 11. Progression Map
  - [ ] 11.1 Create progression node model in src/game/progression-map.ts
  - [ ] 11.2 Add 3-column layout to src/game/progression-map.ts
  - [ ] 11.3 Add node states and interactions to src/game/progression-map.ts
  - [ ] 11.4 Add click navigation to src/game/progression-map.ts
  - [ ] 11.5 Add filtering to src/game/progression-map.ts
  - [ ]* 11.6 Write property test for progression map accuracy

- [ ] 12. City Atmosphere
  - [ ] 12.1 Create day/night cycle in src/game/city-atmosphere.ts
  - [ ] 12.2 Add weather effects to src/game/city-atmosphere.ts
  - [ ] 12.3 Add weather effects on NPCs to src/game/city-atmosphere.ts
  - [ ] 12.4 Add ambient sounds to src/game/city-atmosphere.ts
  - [ ] 12.5 Add atmosphere toggle to src/game/settings-panel.ts
  - [ ]* 12.6 Write property test for city atmosphere

- [ ] 13. Checkpoint - Ensure all tests pass

### Tier 3: Polish (Requirements 11-12)

- [ ] 14. Advanced Tutorial Modules
  - [ ] 14.1 Create tutorial module framework in src/game/advanced-tutorials.ts
  - [ ] 14.2 Add module content to src/game/advanced-tutorials.ts
  - [ ] 14.3 Add module access to src/game/help-panel.ts
  - [ ] 14.4 Add module completion tracking to src/game/achievement-system.ts

- [ ] 15. Performance HUD
  - [ ] 15.1 Create performance HUD in src/game/performance-hud.ts
  - [ ] 15.2 Add FPS color coding to src/game/performance-hud.ts
  - [ ] 15.3 Add HUD toggle to src/game/settings-panel.ts
  - [ ] 15.4 Add HUD click-through to src/game/performance-hud.ts
  - [ ] 15.5 Add reduced motion support to src/game/performance-hud.ts
  - [ ]* 15.6 Write property test for performance HUD accuracy

- [ ] 16. Final Integration
  - [ ] 16.1 Wire all new systems into src/game/game.ts
  - [ ] 16.2 Add all new panels to index.html
  - [ ] 16.3 Add all new CSS to src/ui.css
  - [ ] 16.4 Add all new icons to src/game/icon-library.ts
  - [ ] 16.5 Add all new storage keys to src/game/storage.ts
  - [ ] 16.6 Add all new tests to package.json
  - [ ] 16.7 Final integration test

- [ ] 17. Checkpoint - Ensure all tests pass

## Notes

### Implementation status (Tier 1)

- Tier 1 is done except 4.5 (NPC reaction): only the repair robot hops when a test passes. Wandering NPCs move to task 10.
- Tasks 1.3 and 1.4 use the service bench device (lamp, chime, fan) in `src/diorama/repair-props.ts` rather than separate broken/working props. The porch lamp at home lights up through `restorePorchLight`.
- The ghost (tasks 2.x) outlines the fix on the live board contacts (`GhostCircuit` in `src/game/ghost-circuit.ts`) instead of drawing on a second canvas. It never edits the circuit, so no input blocking is needed. `repairSolutions` holds the same fix as data, and `tests/ghost-circuit.test.mjs` proves each one passes `checkRepair` on every breadboard model.
- The repair panel lives in `index.html` and `src/game/game.ts`. There is no separate `repair-test.ts` file.
- The sketch (tasks 3.x) is an accessible inline SVG plus a text legend. Each sketch matches the fault that `createRepairCircuit` actually delivers.
- Assisted repairs count in full and are marked `assisted` in `deon.repair-visuals`. This replaces the half-points idea in D2.

### Resolved decisions

- **D1. Repair object state persistence**: RESOLVED - Broken state persists across save/load (realistic)
- **D2. Ghost circuit abuse**: RESOLVED - Award half points for assisted completions
- **D3. Daily challenge time manipulation**: RESOLVED - Use max(storedDate, Date.now()) to prevent clock manipulation
- **D4. NPC count**: RESOLVED - 8 NPCs
- **D5. Progression map complexity**: RESOLVED - Circuit schematic metaphor with 4 columns

### Implementation notes

- **Repair visuals**: Lamp uses city.home.restorePorchLight() as reference. Add city.home.breakPorchLight() for broken state.
- **Ghost circuit**: Render as second canvas layer with 30% opacity and dashed lines.
- **Adaptive difficulty**: Store failure counts in localStorage with key deon.failures.{repairKind}.
- **Daily challenges**: Use Date.now() for day boundary calculation. Store in localStorage with key deon.daily.{YYYY-MM-DD}.
- **NPCs**: Use simple robot models with walk/idle/wave/celebrate animations.
- **Progression map**: Use SVG or canvas for rendering. Node positions calculated from difficulty and type.












