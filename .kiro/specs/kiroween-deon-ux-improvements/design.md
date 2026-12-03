# Design Document: Kiroween UX Improvements

## Overview

This document outlines the design for 12 UX improvements that transform Deon from a functional simulator into a living world. The improvements focus on making repairs feel real, making the city feel alive, and creating a clear learning path.

**Design Principle**: Additive architecture. All improvements layer on top of existing systems without breaking changes. The city, breadboard, and repair systems remain intact; new systems hook into them.

---

## Architecture

### High-Level Design

`
┌─────────────────────────────────────────────────────────────┐
│                    UI LAYER (Extended)                       │
│  ┌────────────┬─────────┬──────────┬────────────────────┐  │
│  │  Ghost     │Schematic│Progression│ Performance HUD    │  │
│  │  Circuit   │Diagram  │Map       │                    │  │
│  └────────────┴─────────┴──────────┴────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│              ADAPTIVE SYSTEMS LAYER (New)                    │
│  ┌────────────┬──────────┬──────────┬────────────────────┐  │
│  │ Adaptive   │ Daily    │ Travel   │ NPC                │  │
│  │ Difficulty │Challenges│Adventures│ Manager            │  │
│  └────────────┴──────────┴──────────┴────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│           CITY RESPONSE LAYER (New/Modified)                 │
│  ┌──────────┬──────────┬──────────┬────────────────────┐    │
│  │ Repair   │ NPC      │ Weather  │ Ambient            │    │
│  │ Visuals  │ Animations│ Effects  │ Sounds             │    │
│  └──────────┴──────────┴──────────┴────────────────────┘    │
├─────────────────────────────────────────────────────────────┤
│           EXISTING SYSTEMS (Modified)                        │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  game.ts: city response hooks, NPC update loop          │  │
│  │  repair-jobs.ts: adaptive difficulty, ghost circuit   │  │
│  │  example-circuits.ts: expanded library, progression   │  │
│  │  challenges.ts: daily challenges, progression map     │  │
│  └────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
`

### Data Flow

1. **Repair Flow**:
   - Player opens repair → Schematic diagram shows fault
   - Player fails → Failure tracker increments
   - Player fails 3x → Ghost circuit auto-enables
   - Player completes → City response (visual + audio + NPC)

2. **Travel Flow**:
   - Player travels to bench → Mini-quest offered (50% chance)
   - Player completes mini-quest → Small reward
   - Player declines → No penalty, repair continues

3. **Daily Flow**:
   - Player opens game → Daily challenges generated
   - Player completes daily challenge → Double points
   - Midnight → New daily challenges generated

---

## Components and Interfaces

### 1. Repair Visual Feedback (src/game/repair-visuals.ts)

**Purpose**: Show broken and working states of repair objects in the city.

**Responsibilities**:
- Track repair object state (broken, partially repaired, working)
- Render broken state (dark lamp, stopped fan, silent chime)
- Transition to working state on completion
- Persist state across save/load

**Key Classes**:

`	ypescript
type RepairObjectState = 'broken' | 'partial' | 'working' | 'assisted';

interface RepairVisualState {
  kind: RepairKind;
  state: RepairObjectState;
  completionTime?: number;
  assisted: boolean;
}

class RepairVisualManager {
  constructor(city: City, scene: THREE.Scene);
  
  // State management
  setState(kind: RepairKind, state: RepairObjectState): void;
  getState(kind: RepairKind): RepairObjectState;
  
  // Visual rendering
  renderBrokenState(kind: RepairKind): void;
  transitionToWorking(kind: RepairKind, duration: number): void;
  
  // Persistence
  saveState(): void;
  loadState(): void;
}
`

**Integration**:
- Hooks into epair-jobs.ts completion callback
- Uses city.home.restorePorchLight() as reference for lamp
- Extends createRepairProps with state tracking

---

### 2. Ghost Circuit System (src/game/ghost-circuit.ts)

**Purpose**: Overlay correct solution on breadboard when player is stuck.

**Responsibilities**:
- Render semi-transparent correct circuit
- Toggle on/off without affecting player circuit
- Auto-enable after 3 failures
- Prevent accidental overwrites

**Key Classes**:

`	ypescript
interface GhostCircuitState {
  active: boolean;
  kind: RepairKind;
  solution: WorkbenchSave;
  opacity: number; // 0.3
}

class GhostCircuitManager {
  constructor(breadboard: BreadboardLayout, face: HTMLCanvasElement);
  
  // Ghost rendering
  showGhost(kind: RepairKind): void;
  hideGhost(): void;
  isActive(): boolean;
  
  // Auto-enable
  checkAutoEnable(failureCount: number): boolean;
  
  // Input blocking
  blockInput(): void;
  unblockInput(): void;
}
`

**Integration**:
- Extends readboard-panel.ts with ghost layer
- Uses epair-circuit.ts solution circuits
- Hooks into epair-jobs.ts failure tracking

---

### 3. Repair Schematic Diagram (src/game/repair-schematic.ts)

**Purpose**: Visual schematic showing fault and solution for each repair type.

**Responsibilities**:
- Draw simplified circuit schematic
- Highlight fault location (red)
- Highlight solution path (green)
- Show component states
- Toggleable via "Diagnose" button

**Key Classes**:

`	ypescript
interface SchematicNode {
  type: 'power' | 'switch' | 'led' | 'resistor' | 'motor' | 'buzzer' | 'ground';
  position: { x: number; y: number };
  state: 'normal' | 'fault' | 'solution';
  label: string;
}

interface SchematicConnection {
  from: SchematicNode;
  to: SchematicNode;
  state: 'normal' | 'fault' | 'solution';
}

class RepairSchematic {
  constructor(canvas: HTMLCanvasElement);
  
  // Schematic rendering
  render(kind: RepairKind): void;
  highlightFault(faultNode: SchematicNode): void;
  highlightSolution(solutionPath: SchematicConnection[]): void;
  
  // Interaction
  onNodeClick(node: SchematicNode, callback: () => void): void;
  setZoomLevel(level: number): void;
}
`

**Integration**:
- Embedded in epair-test panel as a new tab
- Uses epair-circuit.ts fault data
- Draws on 2D canvas (not Three.js)

---

### 4. City Response System (src/game/city-response.ts)

**Purpose**: React to repair completion with visual and audio feedback.

**Responsibilities**:
- Play completion sounds
- Animate NPC reactions
- Show environmental effects (lamp glow, fan spin)
- Time response with repair completion

**Key Classes**:

`	ypescript
interface CityResponseConfig {
  npcReactionDuration: number; // 2 seconds
  soundDelay: number; // 0.5 seconds
  fadeInDuration: number; // 1 second
}

class CityResponseManager {
  constructor(city: City, audio: AudioContext, npcs: NPCManager);
  
  // Response triggers
  onRepairComplete(kind: RepairKind, location: THREE.Vector3): void;
  
  // NPC reactions
  playNPCReaction(npc: NPC, reaction: 'wave' | 'nod' | 'celebrate'): void;
  
  // Audio
  playCompletionSound(kind: RepairKind): void;
  playAmbientSound(type: 'power' | 'motor' | 'chime'): void;
}
`

**Integration**:
- Hooks into epair-jobs.ts completion
- Uses workbench-audio.ts for sounds
- Extends epair-props.ts with animations

---

### 5. Adaptive Difficulty (src/game/adaptive-difficulty.ts)

**Purpose**: Track failures and offer escalating help.

**Responsibilities**:
- Track failure count per repair type
- Offer escalating help (hint → schematic → ghost)
- Reset on completion
- Persist failure counts

**Key Classes**:

`	ypescript
interface FailureState {
  kind: RepairKind;
  count: number;
  lastAttempt: number; // timestamp
  hintsShown: string[];
}

class AdaptiveDifficultyManager {
  constructor(storage: StorageAdapter);
  
  // Failure tracking
  recordFailure(kind: RepairKind): number;
  getFailureCount(kind: RepairKind): number;
  resetFailures(kind: RepairKind): void;
  
  // Help escalation
  shouldShowHint(kind: RepairKind): boolean;
  shouldShowSchematic(kind: RepairKind): boolean;
  shouldShowGhost(kind: RepairKind): boolean;
  
  // Persistence
  saveState(): void;
  loadState(): void;
}
`

**Integration**:
- Hooks into epair-jobs.ts test failures
- Uses storage.ts for persistence
- Triggers ghost circuit (Req 2) and schematic (Req 3)

---

### 6. Example Circuits Expansion (src/game/example-circuits.ts)

**Purpose**: Expand library from 5 to 10+ circuits with difficulty ordering.

**Responsibilities**:
- Add 5+ new circuits (filters, logic gates, op-amps, oscillators, dividers)
- Order by difficulty
- Link to related challenges
- Add "Try next" suggestions

**New Circuits**:
- **RC Filter**: Low-pass filter with capacitor and resistor
- **Logic Gate**: AND gate using two switches and LED
- **Op-Amp**: LM358 buffer amplifier (simplified)
- **Oscillator**: Astable multivibrator with 555 timer
- **Voltage Divider**: Two-resistor divider with measurement

**Key Classes**:

`	ypescript
interface CircuitTemplate {
  id: string;
  title: string;
  objective: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  schematicThumbnail: HTMLCanvasElement;
  circuitDefinition: WorkbenchSave;
  learningNotes: string;
  tags: string[];
  relatedChallenges: string[];
  estimatedTime: number; // minutes
  parametricComponents?: ParametricComponent[];
}

class ExampleCircuitsLibrary {
  constructor(breadboard: BreadboardLayout, uiContainer: HTMLElement);
  
  // Library management
  getTemplates(): CircuitTemplate[];
  getTemplatesByDifficulty(difficulty: string): CircuitTemplate[];
  getTemplatesByTag(tag: string): CircuitTemplate[];
  getRandomTemplate(difficulty?: string): CircuitTemplate;
  
  // UI
  renderLibraryUI(): HTMLElement;
  renderFilterUI(): HTMLElement;
  renderRelatedChallenges(template: CircuitTemplate): HTMLElement;
}
`

**Integration**:
- Extends existing xample-circuits.ts
- Links to challenges.ts via relatedChallenges
- Uses challenge-panel.ts for challenge suggestions

---

### 7. Travel Adventure Mode (src/game/travel-adventures.ts)

**Purpose**: Turn travel into mini-quests for exploration rewards.

**Responsibilities**:
- Offer random mini-quests during travel
- Track quest progress
- Give small rewards
- Allow decline without penalty

**Key Classes**:

`	ypescript
type MiniQuestType = 'package' | 'component' | 'landmark';

interface MiniQuest {
  id: string;
  type: MiniQuestType;
  title: string;
  description: string;
  reward: { points: number; component?: string };
  duration: number; // seconds
  targetLocation?: THREE.Vector3;
  targetItem?: string;
}

class TravelAdventureManager {
  constructor(city: City, player: Player, storage: StorageAdapter);
  
  // Quest management
  offerQuest(): MiniQuest | null;
  acceptQuest(quest: MiniQuest): void;
  completeQuest(quest: MiniQuest): void;
  cancelQuest(): void;
  
  // Quest types
  createPackageQuest(): MiniQuest;
  createComponentQuest(): MiniQuest;
  createLandmarkQuest(): MiniQuest;
  
  // Tracking
  isQuestActive(): boolean;
  getActiveQuest(): MiniQuest | null;
  update(deltaTime: number): void;
}
`

**Integration**:
- Hooks into epair-jobs.ts travel phase
- Uses city.ts landmarks and shops
- Uses inventory.ts for component rewards

---

### 8. Daily Challenges (src/game/daily-challenges.ts)

**Purpose**: Generate 3 fresh challenges each day.

**Responsibilities**:
- Generate 3 daily challenges at midnight
- Higher point values (50-100)
- Unique constraints
- Double points
- History tracking

**Key Classes**:

`	ypescript
interface DailyChallenge extends Challenge {
  constraint: string;
  bonusPoints: number;
  expiresAt: number; // timestamp
}

interface DailyChallengeHistory {
  date: string; // YYYY-MM-DD
  challenges: DailyChallenge[];
  completed: string[]; // challenge IDs
}

class DailyChallengeManager {
  constructor(storage: StorageAdapter, challengeSystem: ChallengeSystem);
  
  // Daily generation
  generateDailyChallenges(): DailyChallenge[];
  getDailyChallenges(): DailyChallenge[];
  isNewDay(): boolean;
  
  // Completion
  completeDailyChallenge(id: string, points: number): void;
  getDailyProgress(): { completed: number; total: number };
  
  // History
  getHistory(days: number): DailyChallengeHistory[];
  getCurrentStreak(): number;
}
`

**Integration**:
- Extends challenges.ts with daily pool
- Uses storage.ts for date tracking
- Uses chievement-system.ts for double points

---

### 9. City NPCs (src/game/npc-manager.ts)

**Purpose**: Robot residents that react to player and world state.

**Responsibilities**:
- 8 NPCs with personalities
- Contextual comments based on progress
- Weather/time reactions
- Celebration animations
- Toggleable in settings

**Key Classes**:

`	ypescript
type NPCPersonality = 'helpful' | 'cheerful' | 'curious';

interface NPC {
  id: string;
  name: string;
  personality: NPCPersonality;
  position: THREE.Vector3;
  targetPosition: THREE.Vector3;
  speed: number;
  commentCooldown: number;
  lastComment: number;
  animations: {
    walk: THREE.AnimationClip;
    idle: THREE.AnimationClip;
    wave: THREE.AnimationClip;
    celebrate: THREE.AnimationClip;
  };
}

class NPCManager {
  constructor(scene: THREE.Scene, city: City, player: Player);
  
  // NPC management
  addNPC(npc: NPC): void;
  removeNPC(id: string): void;
  getNPCs(): NPC[];
  
  // Contextual comments
  generateComment(npc: NPC, context: GameContext): string;
  shouldComment(npc: NPC, player: Player): boolean;
  
  // Weather reactions
  onWeatherChange(weather: Weather): void;
  onTimeChange(time: TimeOfDay): void;
  
  // Animations
  playAnimation(npc: NPC, animation: string): void;
  updateNPCs(deltaTime: number): void;
}
`

**Integration**:
- Hooks into game.ts update loop
- Uses city.ts landmarks
- Uses storage.ts for NPC state

---

### 10. Progression Map (src/game/progression-map.ts)

**Purpose**: Visual skill tree showing learning path.

**Responsibilities**:
- 4-column circuit layout where nodes are electronic components connected by copper traces
- Node states (completed, available, locked)
- Connections between nodes
- Filter by type and difficulty
- Click to navigate

**Key Classes**:

`	ypescript
type NodeType = 'challenge' | 'example' | 'repair';
type NodeState = 'completed' | 'available' | 'locked';

interface ProgressionNode {
  id: string;
  type: NodeType;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  points: number;
  state: NodeState;
  prerequisites: string[];
  unlocks: string[];
  icon: HTMLCanvasElement;
}

class ProgressionMap {
  constructor(container: HTMLElement, challengeSystem: ChallengeSystem, exampleLibrary: ExampleCircuitsLibrary, repairJobs: RepairJobManager);
  
  // Map rendering
  renderMap(): void;
  renderNode(node: ProgressionNode): HTMLElement;
  renderConnections(): void;
  
  // State management
  updateNodeStates(): void;
  onNodeClick(node: ProgressionNode): void;
  
  // Filtering
  setFilter(type: NodeType | null, difficulty: string | null): void;
  clearFilter(): void;
}
`

**Integration**:
- Uses challenges.ts, xample-circuits.ts, epair-circuit.ts for node data
- Uses chievement-system.ts for completion state
- Uses main-menu.ts for access

---

### 11. Advanced Tutorial Modules (src/game/advanced-tutorials.ts)

**Purpose**: 5 follow-up tutorials on advanced features.

**Responsibilities**:
- 5 modules: Voltage, Troubleshooting, Component Selection, Continuity, Schematic Reading
- 3-5 minutes each
- Interactive steps and practice
- Completion badges

**Key Classes**:

`	ypescript
interface TutorialModule {
  id: string;
  title: string;
  description: string;
  estimatedTime: number; // minutes
  steps: TutorialStep[];
  badge: Badge;
}

class AdvancedTutorialSystem {
  constructor(uiContainer: HTMLElement, helpSystem: HelpSystem);
  
  // Module management
  getModules(): TutorialModule[];
  startModule(id: string): void;
  completeModule(id: string): void;
  
  // Progress tracking
  isModuleCompleted(id: string): boolean;
  getModuleProgress(id: string): number; // 0-100
  getOverallProgress(): number;
}
`

**Integration**:
- Extends 	utorial-system.ts with module pool
- Uses help-system.ts for access
- Uses chievement-system.ts for badges

---

### 12. Performance HUD (src/game/performance-hud.ts)

**Purpose**: Show FPS, memory, and component count.

**Responsibilities**:
- Compact corner display
- FPS, memory, component count
- Expandable for details
- Toggleable in settings

**Key Classes**:

`	ypescript
interface PerformanceMetrics {
  fps: number;
  frameTime: number;
  memory: number; // MB
  components: number;
  drawCalls: number;
  textures: number;
  geometries: number;
}

class PerformanceHUD {
  constructor(container: HTMLElement, renderer: THREE.WebGLRenderer);
  
  // HUD management
  show(): void;
  hide(): void;
  toggle(): void;
  isVisible(): boolean;
  
  // Metrics
  update(metrics: PerformanceMetrics): void;
  expand(): void;
  collapse(): void;
  
  // Settings
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
}
`

**Integration**:
- Hooks into game.ts render loop
- Uses performance-monitor.ts for metrics
- Uses settings-panel.ts for toggle

---

## Data Models

### RepairVisualState
`	ypescript
interface RepairVisualState {
  kind: RepairKind;
  state: 'broken' | 'partial' | 'working' | 'assisted';
  completionTime?: number;
  assisted: boolean;
  failureCount: number;
  hintsShown: string[];
}
`

### DailyChallenge
`	ypescript
interface DailyChallenge extends Challenge {
  constraint: string;
  bonusPoints: number;
  expiresAt: number;
  isCompleted: boolean;
}
`

### NPC
`	ypescript
interface NPC {
  id: string;
  name: string;
  personality: 'helpful' | 'cheerful' | 'curious';
  position: THREE.Vector3;
  targetPosition: THREE.Vector3;
  speed: number;
  commentCooldown: number;
  lastComment: number;
  state: 'walking' | 'idle' | 'sheltering' | 'celebrating';
  animations: Map<string, THREE.AnimationClip>;
}
`

### ProgressionNode
`	ypescript
interface ProgressionNode {
  id: string;
  type: 'challenge' | 'example' | 'repair';
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  points: number;
  state: 'completed' | 'available' | 'locked';
  prerequisites: string[];
  unlocks: string[];
  icon: HTMLCanvasElement;
  position: { x: number; y: number };
}
`

---

## Correctness Properties

### Property 1: Repair State Consistency
- WHEN a repair is completed, THE City_Object SHALL transition to working state
- WHEN a repair is abandoned, THE City_Object SHALL remain in broken state
- WHEN a repair is re-accepted after abandonment, THE City_Object SHALL return to broken state

### Property 2: Ghost Circuit Safety
- WHEN ghost mode is active, THE Player_Input SHALL be disabled for placement
- WHEN ghost mode is toggled off, THE Circuit_State SHALL restore to player's state
- WHEN a repair is completed with ghost mode, THE Completion SHALL be marked as assisted

### Property 3: Adaptive Difficulty Escalation
- WHEN failure count is 1, THE System SHALL offer text hint
- WHEN failure count is 2, THE System SHALL offer schematic
- WHEN failure count is 3+, THE System SHALL auto-enable ghost mode
- WHEN repair is completed, THE Failure_Tracker SHALL reset

### Property 4: Daily Challenge Reset
- WHEN a new day starts, THE Daily_Challenges SHALL be regenerated
- WHEN a player opens the game on a new day, THE System SHALL show notification
- WHEN a daily challenge expires, THE System SHALL archive it

### Property 5: NPC Contextual Comments
- WHEN NPC is within 5 meters of player, THE NPC SHALL occasionally comment
- WHEN weather changes, THE NPCs SHALL react appropriately
- WHEN repair is completed near NPC, THE NPC SHALL celebrate

### Property 6: Progression Map Accuracy
- WHEN a node is completed, THE Node SHALL show completed state
- WHEN prerequisites are met, THE Node SHALL show available state
- WHEN prerequisites are not met, THE Node SHALL show locked state

### Property 7: Performance HUD Accuracy
- WHEN FPS drops below 30, THE FPS_Display SHALL turn red
- WHEN memory exceeds 150MB, THE Memory_Display SHALL turn yellow
- WHEN HUD is expanded, THE Detailed_Metrics SHALL be visible

### Property 8: City Atmosphere Persistence
- WHEN weather changes, THE City SHALL update atmosphere
- WHEN time changes, THE City SHALL update lighting
- WHEN atmosphere is toggled off, THE City SHALL use default atmosphere

---

## File Structure

### New Files (12)
`
src/game/
├── repair-visuals.ts          // Repair object state rendering
├── ghost-circuit.ts           // Solution overlay system
├── repair-schematic.ts        // Fault and solution diagrams
├── city-response.ts           // City reaction to repairs
├── adaptive-difficulty.ts     // Failure tracking and help escalation
├── travel-adventures.ts       // Mini-quests during travel
├── daily-challenges.ts        // Daily challenge generation
├── npc-manager.ts             // Robot NPC management
├── progression-map.ts         // Visual skill tree
├── advanced-tutorials.ts      // Follow-up tutorial modules
├── performance-hud.ts         // Performance metrics display
└── city-atmosphere.ts         // Weather and time effects
`

### Modified Files (8)
`
src/game/
├── game.ts                    // City response hooks, NPC update
├── repair-jobs.ts             // Adaptive difficulty, ghost circuit
├── example-circuits.ts        // Expanded library, progression links
├── challenges.ts              // Daily challenges, progression map
├── breadboard-panel.ts        // Ghost circuit layer
├── repair-test.ts             // Schematic diagram tab
├── main-menu.ts               // Progression map access
└── settings-panel.ts          // Performance HUD toggle
`

---

## Testing Strategy

### Unit Tests (8 properties)
1. **Repair State Consistency**: Test broken→working transition, abandonment, re-acceptance
2. **Ghost Circuit Safety**: Test input blocking, state restoration, assisted completion
3. **Adaptive Difficulty**: Test escalation at 1/2/3 failures, reset on completion
4. **Daily Challenge Reset**: Test midnight generation, notification, archiving
5. **NPC Contextual Comments**: Test proximity trigger, weather reaction, celebration
6. **Progression Map Accuracy**: Test state changes based on prerequisites
7. **Performance HUD Accuracy**: Test color changes at thresholds
8. **City Atmosphere**: Test weather/time updates, persistence

### Integration Tests (5)
1. **Repair Flow**: Open repair → fail 3x → ghost → complete → city response
2. **Travel Flow**: Travel → mini-quest → complete → reward → repair continues
3. **Daily Flow**: New day → challenges → complete → double points → archive
4. **Progression Flow**: Complete challenge → unlock repair → complete repair → city response
5. **NPC Flow**: Approach NPC → comment → weather change → shelter → celebration

---

## Implementation Notes

### Repair Visual Feedback
- Lamp: Use city.home.restorePorchLight() as reference. Add city.home.breakPorchLight() for broken state.
- Fan: Add rotation animation to fan object in epair-props.ts.
- Chime: Play sound through workbench-audio.ts and show visual pulse.

### Ghost Circuit
- Render as second canvas layer with 30% opacity and dashed lines.
- Block input by setting pointer-events: none on ghost layer.
- Store ghost state separately from player circuit state.

### Adaptive Difficulty
- Store failure counts in localStorage with key deon.failures.{repairKind}.
- Escalation: 1 fail = show hint button, 2 fails = show schematic button, 3 fails = auto-enable ghost.
- Reset on completion with storage.removeItem().

### Daily Challenges
- Use Date.now() for day boundary calculation.
- Generate 3 challenges from a pool with constraints.
- Store in localStorage with key deon.daily.{YYYY-MM-DD}.

### NPCs
- Use simple robot models with walk/idle/wave/celebrate animations.
- Wander between landmarks using waypoint system.
- Comment system: check proximity and cooldown, generate contextual text.

### Progression Map
- Use SVG or canvas for rendering.
- Node positions calculated from difficulty and type.
- Connections drawn as lines between nodes.

---

## Risk Mitigation

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| Performance with NPCs + weather | High | Medium | Limit NPCs to 5, use LOD, culling |
| Daily challenge time manipulation | Medium | Low | Document limitation, use server time if available |
| Progression map complexity | Medium | Medium | Start simple, iterate based on feedback |
| Ghost circuit abuse | Low | Low | Mark assisted completions, no point penalty |
| NPC distraction | Medium | Low | Toggleable in settings, non-blocking |

---

## Success Criteria

✅ **Tier 1 Completion**:
- Lamp visibly turns on when repaired
- Ghost circuit shows solution without affecting player circuit
- Schematic shows fault and solution clearly
- City responds with visual and audio feedback
- Adaptive difficulty escalates help correctly

✅ **Tier 2 Completion**:
- 10+ example circuits organized by difficulty
- Travel adventures offer rewarding mini-quests
- Daily challenges generate and reset correctly
- NPCs comment contextually and react to weather
- Progression map shows clear learning path

✅ **Tier 3 Completion**:
- 5 advanced tutorial modules complete
- Performance HUD shows accurate metrics
- City atmosphere (weather, time) works correctly

---

## Document Version & Review

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Spec Agent | Initial UX improvement design |





