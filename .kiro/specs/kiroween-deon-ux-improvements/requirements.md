# Requirements Document: Kiroween UX Improvements

## Introduction

Deon is an educational 3D circuit simulator set in a miniature city. The previous spec (kiroween-deon-improvements) added onboarding, visual feedback, gamification, and modern UX. This specification addresses the remaining user experience gaps that make repairs feel abstract, exploration unrewarding, and progression unclear. It transforms Deon into a living world where every circuit matters.

**Vision**: Make every repair feel like fixing a real object, make the city feel alive, and create a clear path from tutorial to mastery.

---

## Problem Statement

Analysis of the current implementation reveals UX gaps that reduce engagement and Kiroween competitiveness:

1. **Abstract Repairs**: Repair jobs report 'current too low' but the world doesn't react. Fixing a lamp feels no different from building any circuit.
2. **Unrewarding Exploration**: Teleporting to the service bench (skipTravel) makes the city a backdrop, not a destination.
3. **Static City**: No NPCs, no daily variation, no sense of time or consequence.
4. **Disconnected Progression**: Challenges and repairs don't affect the city or each other.
5. **Limited Examples**: Only 5 example circuits; players run out of ideas quickly.
6. **Incomplete Onboarding**: 3-step tutorial ends at basic operations; advanced features (probes, diagnostics, troubleshooting) discovered accidentally.
7. **No Learning Path**: No guidance on what to build next or how circuits relate to repairs.
8. **Text-Only Feedback**: Repair failures show text but no visual schematic of the problem or solution.
9. **No Solution Preview**: Players who get stuck have no way to see what a correct repair looks like without giving up.
10. **Performance Invisibility**: Players don't know when the game is struggling or why.

---

## Success Metrics

### Primary Metrics (Devpost Evaluation)

| Metric | Current | Target | Validation |
|--------|---------|--------|-----------|
| Repair "Story Score" | 2/10 | 8/10 | Judge plays lamp repair and feels like fixing a real object |
| City Engagement | 0% of time outside | ≥20% of time outside | Analytics on player movement vs. bench time |
| Learning Clarity | Confused after tutorial | Clear next steps | Post-tutorial survey / feedback |
| Circuit Diversity | 5 examples | 10+ examples | Example library count |
| Player Retention | Abandon after 1st repair | Complete 3+ repairs | Completion rate of repair chain |

### Secondary Metrics (Player Experience)

| Metric | Target | Method |
|--------|--------|--------|
| "Ghost circuit" usage rate | ≤30% of repairs | Players who use solution preview |
| NPC interaction rate | ≥1 comment per repair | Robot/NPC dialogue triggers |
| Challenge→Repair connection | 3 challenges unlock repairs | Challenge completion affects repair availability |
| Time-to-first-city-move | <2 minutes | New players explore city within 2 min of tutorial |

---

## Glossary

- **Ghost Circuit**: A faded overlay showing the correct solution to a repair job, visible without completing it
- **Repair Schematic**: A visual diagram showing the fault location and required fix for each repair type
- **City Response**: Visual and audio feedback in the city when a repair succeeds (lamp turns on, NPC reacts, sound plays)
- **Adaptive Difficulty**: System that offers help based on failure count (1st fail = text hint, 2nd = schematic, 3rd = ghost circuit)
- **NPC**: Non-player character (robot residents) that comments on player progress and world state
- **Skill Tree**: Visual map showing how challenges, circuits, and repairs connect
- **Mini-quest**: Small adventure triggered during travel to make exploration rewarding

---

## Requirements

### Requirement 1: Repair Visual Feedback

**User Story:** As a player who just fixed a lamp, I want to see the actual lamp in the city turn on, so that I feel like I really repaired something in the world.

**Priority**: TIER 1 - CRITICAL

**Description**:
When a repair job is completed, the actual object in the city (lamp, fan, chime) must visually change state. The lamp turns on, the fan spins, the chime rings. Additionally, before repair, the object shows its broken state.

#### Acceptance Criteria

1. WHEN a player accepts the lamp repair job, THE Lamp_Renderer SHALL set the porch lamp to its broken state (dark/off)
2. WHEN a player completes the lamp repair, THE Lamp_Renderer SHALL transition the lamp from broken to working state over 2 seconds with a glow animation
3. WHEN a repair job is completed, THE City_Lighting_System SHALL update the lamp's light contribution to the scene
4. THE fan repair job SHALL show the fan spinning when completed (rotation animation)
5. THE chime repair job SHALL play the chime sound when completed
6. IF a player abandons a repair job, THE City_Object SHALL remain in its broken state
7. WHEN a repair is abandoned and later re-accepted, THE City_Object SHALL return to broken state if it was partially repaired
8. THE broken state SHALL be visible from a distance of at least 20 meters (lamp is visibly dark)
9. THE working state SHALL be visible from a distance of at least 30 meters (lamp is visibly on)
10. THE state change SHALL persist across save/load (broken lamp stays broken if not repaired)

---

### Requirement 2: Repair Ghost Circuit

**User Story:** As a player stuck on a repair, I want to see what a successful circuit looks like, so that I can understand the goal without giving up.

**Priority**: TIER 1 - CRITICAL

**Description**:
Implement a "ghost circuit" mode that overlays a faded, semi-transparent version of the correct solution on the breadboard. This can be toggled on/off and doesn't require completing the repair.

#### Acceptance Criteria

1. WHEN a player opens a repair job, THE Ghost_System SHALL provide a "Show Solution" button that overlays the correct circuit
2. THE ghost circuit SHALL render as semi-transparent (30% opacity) with a dashed line style
3. WHEN ghost mode is active, THE Player_Input SHALL be disabled for placement (prevent accidental overwrites)
4. WHEN ghost mode is toggled off, THE Circuit_State SHALL restore to the player's current state
5. THE ghost circuit SHALL show component positions and connections, but not internal component details
6. IF a player attempts to place a component while ghost mode is on, THE System SHALL show a message: "Ghost mode is on. Turn off to continue building."
7. WHEN a player has failed a repair 2+ times, THE System SHALL automatically suggest ghost mode with a subtle notification
8. THE ghost overlay SHALL not affect the actual circuit state or validation
9. THE ghost circuit SHALL be accessible via keyboard shortcut (G key) and button
10. WHEN the repair is completed with ghost mode on, THE System SHALL mark it as "assisted" in the completion record

---

### Requirement 3: Repair Schematic Diagram

**User Story:** As a player, I want to see a visual schematic of what's wrong with the circuit, so that I can diagnose the problem before attempting a fix.

**Priority**: TIER 1 - CRITICAL

**Description**:
Each repair type has a visual schematic showing: the fault location (highlighted), the correct solution path, and the component states. This is displayed when opening a repair or clicking a "Diagnose" button.

#### Acceptance Criteria

1. WHEN a repair job opens, THE Schematic_Panel SHALL display a simplified schematic of the circuit with the fault highlighted
2. THE schematic SHALL show: power source, main components, fault location (red highlight), and correct solution path (green highlight)
3. FOR the lamp repair, THE schematic SHALL show the open circuit between the switch and LED
4. FOR the fan repair, THE schematic SHALL show the current-limiting resistor preventing motor startup
5. FOR the chime repair, THE schematic SHALL show the polarity reversal of the buzzer
6. WHEN a player clicks a component in the schematic, THE Tooltip_System SHALL show its role in the fault
7. THE schematic SHALL be drawn on a 2D canvas with clear labels (not a photo of the breadboard)
8. WHEN the player clicks "View Schematic" again, THE Schematic_Panel SHALL toggle closed
9. THE schematic SHALL include a "Zoom" button to see component-level detail
10. THE schematic SHALL be accessible via the "?" button on the repair panel

---

### Requirement 4: City Response to Repairs

**User Story:** As a player, I want the city to react when I complete a repair, so that I feel like I'm part of a living world.

**Priority**: TIER 1 - CRITICAL

**Description**:
When a repair is completed, the city responds with visual and audio feedback: NPCs react, sounds play, and the environment acknowledges the achievement.

#### Acceptance Criteria

1. WHEN a repair is completed, THE Nearest_NPC SHALL play a reaction animation (robot waves or nods) and a reaction sound
2. WHEN a lamp repair is completed, THE City_Audio SHALL play a "power on" hum and the lamp glows
3. WHEN a fan repair is completed, THE City_Audio SHALL play a motor whir and the fan visibly spins
4. WHEN a chime repair is completed, THE City_Audio SHALL play the chime ring
5. THE response SHALL be visible from the service bench and from the player's home (if applicable)
6. WHEN a repair is completed, THE Repair_Alert SHALL disappear with a fade-out animation
7. THE city response SHALL be timed to coincide with the repair completion sound (not before, not after)
8. IF a player is inside a building when a repair completes, THE Player SHALL see the response through the window if applicable
9. THE response SHALL not interrupt other city activities (NPCs continue their routines)
10. THE city response SHALL be skippable by pressing Escape (for players who want to continue immediately)

---

### Requirement 5: Adaptive Difficulty in Repairs

**User Story:** As a player struggling with a repair, I want the game to offer more help based on how many times I've failed, so that I don't get frustrated.

**Priority**: TIER 1 - CRITICAL

**Description**:
Track repair failure attempts and offer escalating help: 1st failure = text hint, 2nd failure = schematic, 3rd failure = ghost circuit. Reset on completion.

#### Acceptance Criteria

1. WHEN a repair test fails, THE Failure_Tracker SHALL increment a counter for that repair type
2. WHEN a player fails 1 time, THE System SHALL offer the text hint from the repair details
3. WHEN a player fails 2 times, THE System SHALL offer the schematic diagram and highlight it
4. WHEN a player fails 3+ times, THE System SHALL automatically enable ghost circuit mode with a notification
5. WHEN a repair is completed, THE Failure_Tracker SHALL reset for that repair type
6. WHEN a player accepts a new repair, THE Failure_Tracker SHALL NOT reset (carries over from previous attempts)
7. THE failure count SHALL persist across save/load for each repair type
8. WHEN ghost mode is auto-enabled after 3 failures, THE System SHALL display a message: "Showing solution. Press G to hide."
9. THE adaptive difficulty SHALL not punish completion; completing after 3 failures still awards full points
10. THE adaptive difficulty SHALL be per-player (localStorage), not global

---

### Requirement 6: Example Circuits Expansion

**User Story:** As a learner, I want 10+ example circuits organized by difficulty, so that I always have something new to build.

**Priority**: TIER 2 - IMPORTANT

**Description**:
Expand the example circuit library from 5 to 10+ circuits, organized by difficulty and tagged by the challenges they help with. Add a "related challenges" link from each example.

#### Acceptance Criteria

1. THE Example_Library SHALL contain minimum 10 circuits: 4 beginner, 4 intermediate, 2 advanced
2. EACH circuit SHALL have: difficulty tag, learning objective, related challenges list, and time estimate
3. THE circuits SHALL be ordered by difficulty in the library UI (beginner first)
4. WHEN a circuit loads, THE Learning_Notes SHALL mention which challenges it helps with
5. WHEN a player completes a circuit, THE System SHALL suggest the next difficulty circuit as "Try next"
6. THE 10+ circuits SHALL cover: timers, transistors, sensors, power supplies, filters, logic gates, op-amps, oscillators, dividers, and a sandbox
7. EACH circuit SHALL have a "Related Challenges" section linking to specific challenge IDs
8. WHEN a player opens a related challenge from an example, THE Challenge_Panel SHALL show the example as a suggested starting point
9. THE library SHALL have a filter by difficulty and by tag
10. THE library SHALL have a "Random" button that loads a random circuit from the player's current difficulty level

---

### Requirement 7: Travel Adventure Mode

**User Story:** As a player traveling to a service bench, I want small adventures along the way, so that exploring the city feels rewarding.

**Priority**: TIER 2 - IMPORTANT

**Description**:
Turn travel into mini-quests: deliver a package, find a component, learn about a landmark. These are optional, short (30-60 seconds), and give small rewards.

#### Acceptance Criteria

1. WHEN a player travels to a service bench, THE Travel_System SHALL offer an optional mini-quest with 50% probability
2. MINI-QUESTS SHALL be: (a) Deliver a package to the robot, (b) Find a component dropped near a landmark, (c) Learn about a city landmark
3. THE package quest SHALL require picking up a package from a shop and carrying it to the service bench
4. THE component quest SHALL require finding a hidden component near a city landmark (highlighted on the map)
5. THE landmark quest SHALL require walking to a landmark and reading a short description (3-5 sentences)
6. WHEN a mini-quest is completed, THE Player SHALL receive a small reward: 5 points or a component
7. WHEN a mini-quest is offered, THE Player SHALL be able to decline with no penalty
8. THE mini-quest SHALL be skippable by pressing Escape
9. THE mini-quest SHALL have a time limit of 2 minutes; if exceeded, it cancels without penalty
10. THE mini-quest SHALL not interrupt the repair job; the repair job continues in parallel

---

### Requirement 8: Daily Challenges

**User Story:** As a returning player, I want 3 fresh challenges each day, so that I have new content to engage with.

**Priority**: TIER 2 - IMPORTANT

**Description**:
Implement 3 daily challenges that reset at midnight local time. Daily challenges offer higher points (50-100) and unique constraints.

#### Acceptance Criteria

1. THE Daily_Challenge_System SHALL generate 3 new challenges each day at midnight local time
2. EACH daily challenge SHALL have: higher point value (50-100), unique constraint, and special badge
3. DAILY CHALLENGES SHALL have constraints like: "Build a circuit using only 3 components", "Build without using resistors", "Build a circuit that uses all 4 power rails"
4. WHEN a daily challenge is completed, THE Player SHALL receive double the points of a regular challenge
5. WHEN a new day starts, THE previous daily challenges SHALL be archived but viewable in a history panel
6. THE daily challenge SHALL be accessible from a separate tab in the challenge panel
7. WHEN a player opens the game on a new day, THE System SHALL show a notification: "3 new daily challenges available"
8. THE daily challenge SHALL not count toward the 11 main challenge completion (separate tracking)
9. THE daily challenge SHALL have a 24-hour countdown visible in the UI
10. WHEN a player completes all 3 daily challenges, THE System SHALL award a "Daily Master" badge

---

### Requirement 9: City NPCs with Context

**User Story:** As a player, I want robot residents in the city who react to my progress and the time of day, so that the city feels alive.

**Priority**: TIER 2 - IMPORTANT

**Description**:
Add 3-5 robot NPCs that wander the city, comment on player progress, react to weather/time, and give contextual hints.

#### Acceptance Criteria

1. The city SHALL have minimum 8 robot NPCs that wander between landmarks on a schedule
2. EACH NPC SHALL have a personality trait: (a) Helpful (gives hints), (b) Cheerful (comments on progress), (c) Curious (asks about circuits)
3. WHEN an NPC is within 5 meters of the player, THE NPC SHALL occasionally make a comment based on player progress
4. NPC COMMENTS SHALL be contextual: after first repair "You fixed the lamp! Great job!", during challenge "That looks tricky. Try a 330 ohm resistor."
5. WHEN it rains or snows, THE NPCs SHALL seek shelter or comment on the weather
6. WHEN it's nighttime, THE NPCs SHALL comment on the dark or go to "sleep" positions
7. THE NPCs SHALL have simple animations: walking, idle, waving, reacting
8. WHEN a player completes a repair near an NPC, THE NPC SHALL play a celebration animation
9. THE NPCs SHALL not block player movement or interfere with gameplay
10. THE NPCs SHALL have an "off" setting in the options menu for players who find them distracting

---

### Requirement 10: Progression Map

**User Story:** As a player, I want to see how challenges, circuits, and repairs connect, so that I understand the learning path.

**Priority**: TIER 2 - IMPORTANT

**Description**:
Implement a visual skill tree/map showing the relationship between challenges, example circuits, and repair jobs. Completed nodes glow; available nodes pulse; locked nodes are dimmed.

#### Acceptance Criteria

1. THE Progression_Map SHALL be accessible from the main menu as a separate panel, rendered as a circuit schematic where nodes are electronic components connected by wires
2. THE map SHALL show 4 columns: Beginner (resistors, LEDs, switches), Intermediate (capacitors, transistors, sensors), Advanced (timers, op-amps, logic), and Master (complex circuits, repairs)
3. EACH node SHALL represent a challenge, example circuit, or repair job rendered as an electronic component (resistor, LED, transistor, etc.) with the node title below
4. WHEN a node is completed, THE Node SHALL glow green and show a checkmark
5. WHEN a node is available, THE Node SHALL pulse with a subtle animation
6. WHEN a node is locked (prerequisite not met), THE Node SHALL be dimmed with a lock icon
7. WHEN a node is hovered, THE Tooltip SHALL show: title, description, difficulty, points, and prerequisites
8. WHEN a node is clicked, THE Player SHALL be taken to that challenge, circuit, or repair job
9. THE map SHALL show connections as copper traces (wires) between components, with completed traces illuminated in green and available traces pulsing
10. THE map SHALL be filterable by type (challenges, examples, repairs) and difficulty

---

### Requirement 11: Advanced Tutorial Modules

**User Story:** As a player who finished the basic tutorial, I want 5 follow-up tutorials on advanced features, so that I can master all the tools.

**Priority**: TIER 3 - POLISH

**Description**:
Create 5 advanced tutorial modules covering: voltage measurement, troubleshooting, component selection, continuity checking, and schematic reading. These are optional and accessible from the help menu.

#### Acceptance Criteria

1. THE Advanced_Tutorial_System SHALL provide 5 modules: (a) Voltage Measurement, (b) Troubleshooting, (c) Component Selection, (d) Continuity Checking, (e) Schematic Reading
2. EACH module SHALL be 3-5 minutes long and cover one advanced feature
3. WHEN a module is completed, THE System SHALL award a small badge (e.g., "Voltage Expert")
4. THE modules SHALL be accessible from Help → Advanced Tutorials
5. EACH module SHALL have: introduction, interactive steps, practice task, and completion check
6. WHEN a player struggles with a module, THE System SHALL offer a "Skip to Answer" button
7. THE modules SHALL be repeatable without penalty
8. THE modules SHALL track completion in the achievement system
9. WHEN all 5 modules are completed, THE System SHALL award a "Master Electrician" badge
10. THE modules SHALL be designed for players who have completed at least 3 repairs

---

### Requirement 12: Performance HUD

**User Story:** As a player, I want to see the game's performance metrics, so that I can understand why it's running slowly.

**Priority**: TIER 3 - POLISH

**Description**:
Add a subtle performance HUD showing FPS, memory usage, and active components in a corner. Expandable on click for detailed metrics.

#### Acceptance Criteria

1. THE Performance_HUD SHALL display in a small corner (top-right or bottom-right) with low opacity
2. THE HUD SHALL show: FPS (current), Memory usage (MB), and Active components count
3. WHEN FPS drops below 30, THE FPS_Display SHALL turn red
4. WHEN memory usage exceeds 150MB, THE Memory_Display SHALL turn yellow
5. WHEN clicked, THE HUD SHALL expand to show detailed metrics: frame time, draw calls, textures, geometries
6. WHEN double-clicked, THE HUD SHALL minimize back to the compact view
7. THE HUD SHALL be toggleable in settings (on/off)
8. THE HUD SHALL not interfere with gameplay (click-through on non-interactive areas)
9. THE HUD SHALL update at 1Hz (once per second) to avoid performance overhead
10. THE HUD SHALL respect the reduced motion setting (no animations, static display)

---

## Cross-Cutting Requirements

### Requirement 13: City Atmosphere

**User Story:** As a player, I want the city to have a living atmosphere with weather, time, and ambient sounds, so that it feels like a real place.

**Priority**: TIER 2 - IMPORTANT

#### Acceptance Criteria

1. THE City SHALL have a day/night cycle with 20-minute periods (10 min day, 10 min night)
2. THE City SHALL have weather effects: clear, cloudy, rain, snow (random or seasonal)
3. WHEN it rains, THE City SHALL play rain sounds and show rain particles
4. WHEN it snows, THE City SHALL play wind sounds and show snow particles
5. THE weather SHALL affect NPC behavior (seek shelter, comment on weather)
6. THE weather SHALL not affect circuit simulation (purely atmospheric)
7. THE city SHALL have ambient sounds: birds in day, crickets at night, distant traffic
8. THE atmosphere SHALL be optional (toggleable in settings)

---

## Dependencies & Blockers

### Internal Dependencies

| Dependent | Dependency | Critical | Notes |
|-----------|-----------|----------|-------|
| Req 1 (Visual Feedback) | Req 4 (City Response) | High | City response needs visual feedback to show |
| Req 2 (Ghost Circuit) | Req 5 (Adaptive Difficulty) | High | Ghost circuit triggered by failure count |
| Req 5 (Adaptive Difficulty) | Req 2, 3 | High | Escalating help needs ghost and schematic |
| Req 7 (Travel Adventures) | Req 9 (NPCs) | Medium | NPCs provide quest context |
| Req 10 (Progression Map) | Req 6, 8 | Medium | Map needs expanded examples and challenges |

### External Dependencies

| Item | Status | Mitigation |
|------|--------|-----------|
| Three.js performance with more NPCs | Test | Limit NPC count to 5, use LOD |
| localStorage for daily challenges | Standard | Reset timer in localStorage |
| Browser time for daily reset | Reliable | Use UTC for consistency |
| Audio for city response | Web Audio | Preload sounds, fallback to visual |

### Known Blockers

1. **Performance with NPCs + Weather**: More objects = slower rendering. Mitigation: LOD, culling, limit NPC count
2. **Daily challenge server time**: Use max(storedDate, localDate) for daily challenge generation to prevent clock manipulation. Mitigation: Use server time if available, else document client-side limitation
3. **Progression map complexity**: Large maps can be confusing. Mitigation: Start with simple 3-column layout, expand based on feedback

---

## Constraints

### Technical Constraints

| Constraint | Implication | Workaround |
|-----------|-------------|-----------|
| No backend initially | Daily challenges, leaderboard are local only | Document limitation, plan for future server |
| WebGL performance | More NPCs = more draw calls | Limit to 8 NPCs, use instancing |
| localStorage size | Daily challenge history, NPC state | Limit history to 30 days, compress NPC state |
| Mobile GPU | Weather effects, NPCs may lag | Quality settings, reduce effects on mobile |

### Design Constraints

| Constraint | Implication | Workaround |
|-----------|-------------|-----------|
| Educational focus | Features must teach, not distract | Progressive disclosure, contextual help |
| Small team | Prioritize high-impact features | Tier prioritization, MVP mindset |
| Must maintain existing functionality | No breaking changes | Feature flags, additive architecture |
| Kiroween theme | Must fit "spooky" or "halloween" theme | Use autumn/winter weather, darker city |

---

## Document Version & Review

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Spec Agent | Initial UX improvement requirements |

---

## Appendix A: Repair Schematic Examples

### Lamp Repair Schematic
`
[Power] --- [Switch] --- [LED] --- [Resistor] --- [Ground]
                |
            FAULT: Open circuit
            SOLUTION: Connect switch to LED with jumper
`

### Fan Repair Schematic
`
[Power] --- [Resistor 25Ω] --- [Motor] --- [Ground]
                |
            FAULT: Too much resistance
            SOLUTION: Replace with 10Ω or raise current limit
`

### Chime Repair Schematic
`
[Power] --- [Buzzer] --- [Ground]
                |
            FAULT: Polarity reversed
            SOLUTION: Swap power leads
`

---

## Appendix B: Daily Challenge Examples

### Day 1: Minimalist
- **Constraint**: Build a circuit using only 3 components
- **Points**: 50
- **Badge**: Minimalist

### Day 2: No Resistors
- **Constraint**: Build a circuit without using resistors
- **Points**: 75
- **Badge**: Risky Business

### Day 3: Full House
- **Constraint**: Use all 4 power rails in a single circuit
- **Points**: 100
- **Badge**: Power User

---

## Appendix C: NPC Personalities

### Helper Bot (Green)
- **Location**: Near service bench
- **Comments**: Hints, tips, encouragement
- **Example**: "Try a 330 ohm resistor for that LED!"

### Cheer Bot (Yellow)
- **Location**: Near player home
- **Comments**: Progress praise, weather reactions
- **Example**: "You fixed the lamp! The neighborhood is brighter!"

### Curious Bot (Blue)
- **Location**: Random wandering
- **Comments**: Questions about circuits, learning curiosity
- **Example**: "What does that capacitor do?"




