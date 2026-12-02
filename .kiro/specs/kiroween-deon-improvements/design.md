# Design Document: Kiroween Improvements - Deon Circuit Simulator

## Overview

This document outlines the comprehensive design for adding interactive onboarding, visual feedback, gamification, and modern UX to Deon—an educational 3D circuit simulator. The design integrates 14 requirements across three tiers (critical, important, polish) while maintaining compatibility with the existing Vite + Three.js + TypeScript stack.

**Design Principle**: Transform Deon from a functional prototype into an engaging, polished educational platform by layering new systems atop the existing architecture without breaking changes. Each improvement integrates seamlessly into the render loop, state management, and input handling.

**Source of truth**: Where the generic models in this document conflict with existing code, the existing code wins. The breadboard model (`Breadboard`, `BoardPart`, `PlaceableItem` in `src/game/breadboard.ts` and `src/game/inventory.ts`), the solver path (`readSupply` in `src/game/power-supply.ts`, `stampPart` in `src/game/component-models.ts`), and the save format (`encodeWorkbench` / `restoreWorkbench` in `src/game/workbench-save.ts`) replace the earlier circuit graph schema (decision D9). Every decision (D1–D10) and its resolution is listed in the "Decisions resolved" section.

---

## Architecture

### High-Level Design

```
┌─────────────────────────────────────────────────────────────┐
│                    UI LAYER (New)                            │
│  ┌────────────┬─────────┬──────────┬────────────────────┐  │
│  │  Tutorial  │ Demo    │ Themes   │ Help/Accessibility │  │
│  │  System    │ Manager │ Manager  │ System             │  │
│  └────────────┴─────────┴──────────┴────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│              STATE MANAGEMENT LAYER (New)                    │
│  ┌────────────┬──────────┬──────────┬────────────────────┐  │
│  │ Tutorial   │ Persist  │ Undo/    │ Challenge/         │  │
│  │ State      │ Manager  │ Redo     │ Achievement        │  │
│  │            │          │ History  │ System             │  │
│  └────────────┴──────────┴──────────┴────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│          VISUAL FEEDBACK LAYER (New/Modified)                │
│  ┌──────────┬──────────┬──────────┬────────────────────┐    │
│  │ Current  │ Voltage  │ LED      │ Continuity         │    │
│  │ Flow     │ Display  │ Glow     │ Indicators         │    │
│  └──────────┴──────────┴──────────┴────────────────────┘    │
├─────────────────────────────────────────────────────────────┤
│           GAME LOOP (Existing) + MODIFICATIONS               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  game.ts: render loop updates tutorial, visual         │  │
│  │  feedback, state persistence, analytics               │  │
│  └────────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│        THREE.JS SCENE & CIRCUIT SIMULATION (Existing)        │
│  ┌───────────────────────────────────────────────────────┐   │
│  │ Player, Worktable, City, Breadboard, Circuit Logic   │   │
│  └───────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Initialization**: 
   - App loads, check localStorage for prior session
   - Restore circuit or display welcome screen with tutorial/demo
   - Initialize all system managers (tutorial, theme, persistence)

2. **User Interaction**:
   - Input → Player or UI system (tutorial, buttons, sliders)
   - State change (circuit modified, challenge progressed, etc.)
   - Persist state every 30 seconds

3. **Render Loop** (each frame):
   - Update tutorial UI if active
   - Update visual feedback (current flow, LED glow, voltages)
   - Update performance metrics
   - Render scene

4. **State Restoration**:
   - Circuit state → validator → restore if valid
   - Load tutorial state from localStorage
   - Apply saved theme preference

### Integration Points with Existing Code

| Existing Module | New Integration | Type |
|-----------------|-----------------|------|
| `game.ts` | Render loop passes deltaTime to new systems, calls `update()` on all managers | Loop hook |
| `player.ts` | Player controls disabled during tutorial steps | Control state |
| `worktable.ts` | Demo circuit instantiated here; worktable layout used for UI | Instance creation |
| `breadboard.ts` | Demo/example circuits loaded onto breadboard | Circuit loading |
| `pointer-lock.ts` | Pointer lock disabled during tutorial overlays | Control state |
| `inventory.ts` | Example circuits integrated into inventory library UI | UI integration |
| `main.ts` | App entry point loads tutorial manager and theme system | Initialization |

---

## Components and Interfaces

### 1. Tutorial System (`src/game/tutorial-system.ts`)

**Purpose**: Manage 3-step interactive onboarding experience.

**Responsibilities**:
- Display 3 tutorial steps without blocking canvas
- Highlight relevant UI elements per step
- Advance steps on user completion
- Skip functionality
- Persist completion status to localStorage
- Keyboard navigation support

**Key Classes**:

```typescript
// Tutorial state machine
type TutorialStep = 'step1-select' | 'step2-place' | 'step3-power' | 'complete' | 'skipped';

interface TutorialState {
  currentStep: TutorialStep;
  completed: boolean;
  skipped: boolean;
  startTime: number;
  stepStartTime: number;
}

interface TutorialHighlight {
  elementSelector: string;
  position: 'top' | 'bottom' | 'left' | 'right';
  offset: { x: number; y: number };
}

class TutorialManager {
  constructor(canvas: HTMLCanvasElement, player: Player);
  
  // Public API
  isActive(): boolean;
  getCurrentStep(): TutorialStep;
  skip(): void;
  reset(): void;
  completeStep(): void;
  
  // Internal
  private updateUI(): void;
  private highlightElement(selector: string): void;
  private registerStepListeners(): void;
  private persistCompletion(): void;
  private createOverlay(): HTMLElement;
}
```

**Integration with existing code**:
- Hooks into `player.setControlsEnabled()` to disable movement during tutorial
- Monitors breadboard for placement (step 2 completion)
- Watches power supply state (step 3 completion)

---

### 2. Demo Circuit Manager (`src/game/demo-circuit.ts`)

**Purpose**: Load and manage the pre-configured LED demonstration circuit.

**Responsibilities**:
- Create demo circuit on first visit
- Render components (battery, LED, switch, resistor, wiring)
- Handle switch interaction
- Update LED visual state (glow when powered, dim when not)
- Provide "Load Demo" button for reset scenarios

**Implementation note**: `createDemoBoard(layout)` in `src/game/demo-circuit.ts` returns a `Breadboard` (see Data Models). The class below lists responsibilities. Its methods are not a separate class in the codebase.

**Key Classes**:

```typescript
interface DemoCircuitConfig {
  supply: { voltage: 5; enabled: true };                              // bench supply, defaultSupplySettings (requirement 2.2 "battery 5 V")
  led: { color: 'red' };                                              // PartColor
  latchingSwitch: { item: 'latching-switch'; initialState: 'open' };  // D2, see section 11.1
  resistor: { ohms: 330 };
}

interface CircuitVisualsState {
  ledGlowing: boolean;
  ledBrightness: number;
  currentFlowActive: boolean;
  voltageMeasurements: Map<string, number>;
}

class DemoCircuitManager {
  constructor(scene: THREE.Scene, breadboard: BreadboardLayout);
  
  // Public API
  loadDemo(): void;
  unload(): void;
  isLoaded(): boolean;
  
  // State
  update(deltaTime: number): void;
  getWorkbenchSave(): WorkbenchSave;
  
  // Events
  onSwitchToggled(state: boolean): void;
  
  // Visuals
  private updateLEDGlow(): void;
  private updateCurrentFlow(): void;
}
```

**Electrical Model**:
- Battery: 5V source
- Resistor: 330Ω (protects LED, limits current to ~15mA @ full brightness)
- LED: Red, forward voltage ~2V
- Switch: latching SPST (`latching-switch`, D2). Closed is a 0.1 Ω contact. Open stamps no element.
- Current calculation: I = (V_battery - V_led) / R

---

### 3. Theme Manager (`src/game/theme-system.ts`)

**Purpose**: Support dark/light mode with modern styling and icon sets.

**Responsibilities**:
- Apply dark/light theme globally
- Persist theme choice
- Provide smooth transitions (200ms)
- Support WCAG AA contrast ratios
- Icon set management (SVG, 20+ icons)

**Key Classes**:

```typescript
type Theme = 'light' | 'dark' | 'high-contrast';
type ColorScheme = Record<string, string>; // CSS color values

interface ThemeConfig {
  theme: Theme;
  colors: ColorScheme;
  contrastRatio: number; // 4.5 for AA text, 3 for graphics
  accentColor: string;
  transitionDuration: number; // 200ms
}

class ThemeManager {
  constructor(container: HTMLElement);
  
  // Public API
  setTheme(theme: Theme): void;
  getTheme(): Theme;
  getColor(key: string): string;
  
  // Persistence
  private saveToPersistence(): void;
  private loadFromPersistence(): void;
  
  // Styling
  private applyGlobalStyles(): void;
  private createThemeStylesheet(): CSSStyleSheet;
}

class IconLibrary {
  static getIcon(name: string): SVGElement;
  static getIconURL(name: string): string;
  static preloadAllIcons(): Promise<void>;
}
```

**Icon Set** (minimum 20 SVG icons):
- UI: `new`, `load`, `save`, `delete`, `settings`, `help`, `close`, `menu`
- Circuit: `component-select`, `place`, `delete-connection`, `undo`, `redo`
- Status: `success`, `error`, `warning`, `info`, `loading`
- Mode: `dark-mode`, `light-mode`, `high-contrast`
- Social: `share`, `export`, `import`, `print`

**Color Palettes**:

```typescript
// Light mode (WCAG AA compliant)
const lightPalette = {
  background: '#ffffff',
  surface: '#f5f5f5',
  text: '#1a1a1a', // 11.5:1 contrast
  primary: '#0066cc',
  success: '#28a745',
  error: '#dc3545',
  warning: '#ffc107',
  accent: '#ff6b6b'
};

// Dark mode (WCAG AA compliant)
const darkPalette = {
  background: '#0d0d0d',
  surface: '#1a1a1a',
  text: '#e8e8e8', // 11.5:1 contrast
  primary: '#4da6ff',
  success: '#51cf66',
  error: '#ff6b6b',
  warning: '#ffd43b',
  accent: '#ff8c8c'
};

// High contrast mode (7:1 minimum)
const highContrastPalette = {
  background: '#000000',
  surface: '#ffffff',
  text: '#000000', // 21:1 contrast
  primary: '#0000ff',
  success: '#008000',
  error: '#ff0000',
  warning: '#ffaa00',
  accent: '#ff00ff'
};
```

---

### 4. Visual Feedback System (`src/game/visual-feedback.ts`)

**Purpose**: Display real-time circuit behavior: current flow, LED glow, voltages, continuity.

**Responsibilities**:
- Render animated current flow on wires
- Calculate and display voltages at nodes
- Render LED glow proportional to current
- Color code wires by continuity status
- Show component fault warnings

**Key Classes**:

```typescript
interface VisualFeedbackConfig {
  currentFlowOpacity: number;
  currentFlowSpeed: number; // pixels/sec
  ledGlowIntensity: number;
  voltageDisplayFontSize: number;
  continuityLineWidth: number;
}

interface NodeVoltage {
  nodeId: string;
  voltage: number;
  position: THREE.Vector3;
}

class CurrentFlowRenderer {
  constructor(scene: THREE.Scene);
  
  // Update current paths and animation
  updatePaths(circuitState: WorkbenchSave): void;
  renderCurrentFlow(deltaTime: number): void;
  
  // Animated line material with custom shader
  private createFlowMaterial(): THREE.ShaderMaterial;
}

class VoltageDisplayRenderer {
  constructor(scene: THREE.Scene, canvas: HTMLCanvasElement);
  
  // Calculate voltages using circuit solver
  updateVoltages(circuitState: WorkbenchSave): Map<string, number>;
  renderVoltageLabels(deltaTime: number): void;
  
  // Uses existing circuit-solver.ts
  private solveVoltages(circuit: Circuit): Map<string, number>;
}

class LEDGlowRenderer {
  constructor(scene: THREE.Scene);
  
  // Update LED emission intensity based on current
  updateLEDStates(circuitState: WorkbenchSave): void;
  
  // Nonlinear brightness: I(mA) → intensity [0, 1]
  private calculateBrightness(current: number): number;
}

class ContinuityIndicator {
  constructor(scene: THREE.Scene);
  
  // Color code wires and components by continuity
  updateContinuity(circuitState: WorkbenchSave): void;
  
  // Returns Map<componentId, 'continuous' | 'broken' | 'warning'>
  private calculateContinuity(circuit: Circuit): Map<string, string>;
}

class VisualFeedbackManager {
  constructor(scene: THREE.Scene, canvas: HTMLCanvasElement);
  
  // Main update called from game loop
  update(deltaTime: number, circuitState: WorkbenchSave): void;
  
  private currentFlow: CurrentFlowRenderer;
  private voltages: VoltageDisplayRenderer;
  private led: LEDGlowRenderer;
  private continuity: ContinuityIndicator;
}
```

**Shader for Current Flow** (pseudo-code):
```glsl
// vertex: animate along line using time + speed
// fragment: render gradient + opacity fade

vec3 flowColor = mix(vec3(1.0, 0.5, 0.0), vec3(0.0, 1.0, 0.5), direction);
float alpha = sin(uTime * flowSpeed + distanceAlongPath) * 0.7 + 0.3;
gl_FragColor = vec4(flowColor, alpha);
```

---

### 5. Example Circuits Library (`src/game/example-circuits.ts`)

**Purpose**: Manage 5 pre-configured learning circuits accessible from main menu.

**Responsibilities**:
- Define 5 circuit templates with metadata
- Load templates onto breadboard
- Display learning notes
- Handle parametric component adjustments
- Prevent accidental overwrites (offer "Save As")

**Template scope (D3, D4, D5)**: All five templates can be built from parts that exist or are added in section 11. Nothing is blocked.
- LED blinker: uses the existing `timer` part (NE555 model, pins 1 GND to 8 VCC), two timing resistors, and a timing capacitor. No new part is needed (section 11.2).
- Power supply demo: DC bench supply, rectifier diode (`NTE116` model), and filter capacitor. No transformer is modeled. The supply is DC, so the diode does not rectify. The template teaches the forward drop and capacitor hold-up. Its learning notes must say this.
- Amplifier: NPN transistor (`P2N2222A`) with DC bias and an LED load. No signal source or speaker is modeled. The template shows bias and switching, not signal gain. Rename the title from "Transistor Amplifier" to a bias title such as "NPN transistor bias" so the title does not overclaim.
- Sensor+LED and Tinkerer's Playground: use existing sensor and basic parts.

**Key Classes**:

```typescript
interface CircuitTemplate {
  id: string;
  title: string;
  objective: string; // Learning goal
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  schematicThumbnail: HTMLCanvasElement | ImageBitmap;
  circuitDefinition: WorkbenchSave;
  learningNotes: string;
  tags: string[]; // 'timers', 'transistors', 'sensors', etc.
  parametricComponents?: {
    componentId: string;
    paramName: string;
    min: number;
    max: number;
    step: number;
  }[];
}

const CIRCUIT_TEMPLATES: Record<string, CircuitTemplate> = {
  'led-blinker': {
    id: 'led-blinker',
    title: '555 Timer LED Blinker',
    objective: 'Learn about oscillators and timing circuits',
    difficulty: 'beginner',
    circuitDefinition: { /* 555 timer + LED + resistors + caps */ },
    learningNotes: 'The 555 timer IC generates pulses...',
    // ...
  },
  'amplifier': {
    id: 'amplifier',
    title: 'Transistor Amplifier',
    objective: 'Understand signal amplification and gain',
    difficulty: 'intermediate',
    // ...
  },
  'sensor-led': {
    id: 'sensor-led',
    title: 'Light Sensor + LED Response',
    objective: 'Build light-sensitive circuits',
    difficulty: 'beginner',
    // ...
  },
  'power-supply': {
    id: 'power-supply',
    title: 'Power Supply Basics',
    objective: 'Learn AC to DC conversion and filtering',
    difficulty: 'intermediate',
    // ...
  },
  'tinkerer': {
    id: 'tinkerer',
    title: "Tinkerer's Playground",
    objective: 'Experiment freely with basic components',
    difficulty: 'beginner',
    // ...
  }
};

class ExampleCircuitsLibrary {
  constructor(breadboard: BreadboardLayout, uiContainer: HTMLElement);
  
  // Public API
  getTemplates(): CircuitTemplate[];
  getTemplate(id: string): CircuitTemplate | undefined;
  loadTemplate(id: string): Promise<void>;
  
  // UI
  renderLibraryUI(): HTMLElement;
  renderTemplatePreview(template: CircuitTemplate): HTMLElement;
  
  // State tracking
  isModifiedFromTemplate(): boolean;
  promptSaveAs(): Promise<string | null>;
}
```

---

### 6. Achievement & Challenge System (`src/game/achievement-system.ts`)

**Purpose**: Gamify learning with 10+ challenges, achievements, and local leaderboard.

**Responsibilities**:
- Define challenge library
- Track challenge progress
- Award points and badges
- Maintain leaderboard
- Display notifications on milestones

**Key Classes**:

```typescript
interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  targetCircuit: WorkbenchSave; // What they need to build
  successCriteria: (circuit: WorkbenchSave) => boolean;
  points: number; // 10-100
  badge?: Badge;
  hints?: string[]; // Progressive hints
}

interface Badge {
  id: string;
  name: string;
  icon: HTMLCanvasElement | ImageBitmap;
  description: string;
  unlockedAt?: number; // timestamp
}

interface Achievement {
  challenged: boolean;
  points: number;
  badges: Badge[];
  completedChallenges: string[];
  currentStreak: number;
}

interface LeaderboardEntry {
  rank: number;
  playerName: string; // Local only, no backend
  points: number;
  challengesCompleted: number;
  timestamp: number;
}

class ChallengeSystem {
  constructor(uiContainer: HTMLElement);
  
  // Challenge management
  getChallenges(): Challenge[];
  getChallenge(id: string): Challenge | undefined;
  getCurrentChallenge(): Challenge | null;
  setCurrentChallenge(id: string): void;
  
  // Progress tracking
  checkProgress(circuit: WorkbenchSave): void;
  completeChallenge(id: string, points: number): void;
  
  // Notifications
  private notifyMilestone(milestone: 'points' | 'badges' | 'streak'): void;
  private showCongratulations(message: string): void;
}

class AchievementManager {
  constructor();
  
  // Achievement tracking
  getAchievements(): Achievement;
  unlockBadge(badge: Badge): void;
  addPoints(amount: number): void;
  
  // Leaderboard
  getLeaderboard(): LeaderboardEntry[];
  addLeaderboardEntry(name: string, points: number, completed: number): void;
  
  // Persistence
  private saveToPersistence(): void;
  private loadFromPersistence(): void;
}

// 10+ challenges example:
const CHALLENGE_LIBRARY: Challenge[] = [
  {
    id: 'ch-01-simple-led',
    title: 'Light Me Up',
    description: 'Build a simple circuit to illuminate an LED',
    difficulty: 'beginner',
    points: 10,
    // ...
  },
  {
    id: 'ch-02-series-leds',
    title: 'Double Trouble',
    description: 'Wire two LEDs in series',
    difficulty: 'beginner',
    points: 15,
    // ...
  },
  // ... 8+ more challenges
];
```

---

### 7. Persistence & State Management (`src/game/state-manager.ts`)

**Purpose**: Auto-save and restore application state via localStorage.

**Responsibilities**:
- Persist circuits every 30 seconds
- Save tutorial, theme, achievement state
- Manage undo/redo history (20+ steps)
- Validate restored state
- Handle localStorage quota exceeded

**Key Classes**:

```typescript
interface ApplicationState {
  currentCircuit: WorkbenchSave;
  tutorialState: TutorialState;
  themePreference: Theme;
  achievements: Achievement;
  timestamp: number;
  version: number; // For migrations
}

interface UndoRedoState {
  past: WorkbenchSave[];
  present: WorkbenchSave;
  future: WorkbenchSave[];
}

class StateManager {
  constructor(canvas: HTMLCanvasElement);
  
  // Auto-persistence
  startAutoSave(interval: number = 30000): void;
  stopAutoSave(): void;
  
  // Manual save/load
  save(state: ApplicationState): void;
  load(): ApplicationState | null;
  clear(): void;
  
  // State restoration on app load
  restoreOnInit(): {
    hasRestorableState: boolean;
    state?: ApplicationState;
    error?: string;
  };
  
  // Undo/Redo
  pushToHistory(state: WorkbenchSave): void;
  undo(): WorkbenchSave | null;
  redo(): WorkbenchSave | null;
  getHistoryDepth(): { past: number; future: number };
  
  // Validation
  private validateState(state: unknown): state is ApplicationState;
  
  // Error handling
  private handleQuotaExceeded(): void;
  
  // Events
  onStateChanged: (state: ApplicationState) => void;
}

class LocalStorageAdapter {
  static set(key: string, value: unknown): void;
  static get(key: string): unknown | null;
  static remove(key: string): void;
  
  // Compression for large states
  static setCompressed(key: string, value: unknown): void;
  static getDecompressed(key: string): unknown | null;
}
```

**localStorage Schema** (D9: the keys and values are the ones used by `src/game/workbench-save.ts`, and the prefix is `deon.`, not `deon::`):
```
deon.active-breadboard      // Active board id: '830' | '400' | '840'
deon.workbench              // WorkbenchSave for board '830' (default board)
deon.workbench.400          // WorkbenchSave for board '400'
deon.workbench.840          // WorkbenchSave for board '840'
deon.tutorial               // Tutorial state (task 3.1)
deon.theme                  // Theme preference (task 1.2)
deon.text-scale             // Text size, 75 to 150 (task 13.3)
deon.achievements           // Points, badges, leaderboard (task 11.2)
```
The undo history is kept in memory only, capped at 20 entries (task 4.9). It is not written to localStorage, so the old `deon::undo-redo-history` key is removed. Each `WorkbenchSave` carries its own `version` field. Analytics keys are not listed because analytics is blocked (D7, section 13).

---

### 8. Accessibility System (`src/game/accessibility-system.ts`)

**Purpose**: WCAG AA compliance including screen readers, keyboard navigation, high contrast mode, text sizing.

**Responsibilities**:
- Semantic HTML structure
- ARIA labels and regions
- Screen reader announcements
- Keyboard navigation handlers
- High contrast mode support
- Text size adjustments

**Key Classes**:

```typescript
interface AccessibilityConfig {
  enableScreenReader: boolean;
  enableHighContrast: boolean;
  textScale: number; // 0.75 to 1.5
  keyboardNavigationEnabled: boolean;
}

class AccessibilityManager {
  constructor(root: HTMLElement);
  
  // Screen reader support
  announceState(message: string, priority: 'polite' | 'assertive'): void;
  announceTutorialStep(step: TutorialStep): void;
  announceError(error: string): void;
  
  // Keyboard navigation
  enableKeyboardNav(): void;
  registerKeyHandler(key: string, handler: () => void): void;
  updateFocusOrder(): void;
  
  // Visual adjustments
  setHighContrast(enabled: boolean): void;
  setTextScale(scale: number): void; // in 0.25 increments
  
  // Testing & verification
  auditContrast(): Map<string, number>; // element -> contrast ratio
  auditSemanticHTML(): {issues: string[]};
  auditARIA(): {issues: string[]};
}

class ScreenReaderBridge {
  private announcer: HTMLDivElement; // Live region
  private assertiveRegion: HTMLDivElement;
  
  announce(text: string, priority: 'polite' | 'assertive'): void;
  clear(): void;
}

class KeyboardNavigationHandler {
  private focusOrder: HTMLElement[] = [];
  private currentFocusIndex: number = 0;
  
  registerElement(el: HTMLElement, label: string): void;
  handleTabKey(shiftKey: boolean): void;
  handleArrowKeys(direction: 'up' | 'down' | 'left' | 'right'): void;
  handleEnter(): void;
}
```

**WCAG AA Requirements Checklist**:
- [ ] Semantic HTML5 elements used
- [ ] All form inputs have labels
- [ ] All images have alt text
- [ ] Color contrast ≥4.5:1 for text, ≥3:1 for graphics
- [ ] Keyboard navigation functional for all interactive elements
- [ ] Focus indicators visible (outline 2px+)
- [ ] No auto-playing audio/video without user consent
- [ ] Captions for video if used
- [ ] Text can be resized 200% without loss of functionality
- [ ] Touch targets ≥48×48px

---

### 9. Export & Share System (`src/game/export-share.ts`)

**Purpose**: Enable export to JSON/PNG and sharing via URL or social media.

**Share link policy (D1)**: Share links never expire. Requirement 9.7 asks for at least 90 days. This design does not meet that requirement. It is an explicit exception, recorded in "Requirement conflicts and exceptions". Links only encode data, so no server can enforce an expiry date.

**Responsibilities**:
- Export circuit as JSON
- Export schematic as PNG
- Generate share URLs
- Load shared circuits
- Print functionality
- Social media integration

**Key Classes**:

```typescript
interface ExportOptions {
  format: 'json' | 'png' | 'svg';
  includeMetadata: boolean;
  resolution?: { width: number; height: number };
}

interface ShareLink {
  url: string;          // Encodes a WorkbenchExport in the URL hash (D1: no expiry field)
  createdAt: number;
  contentHash: string;  // Hash of the encoded payload, used for integrity only
}

class ExportManager {
  constructor(circuit: WorkbenchSave);
  
  // Export operations
  exportAsJSON(): {data: string; filename: string};
  exportAsImage(format: 'png' | 'svg'): Promise<Blob>;
  
  // Image generation
  private renderSchematicImage(resolution: {w: number; h: number}): HTMLCanvasElement;
  private addComponentLabels(canvas: HTMLCanvasElement): void;
  private addPowerIndicators(canvas: HTMLCanvasElement): void;
  private addLegend(canvas: HTMLCanvasElement): void;
}

class ShareManager {
  constructor(storageAdapter: LocalStorageAdapter);
  
  // Share link generation
  generateShareLink(circuit: WorkbenchSave): ShareLink;
  
  // Share link loading
  loadFromShareLink(url: string): WorkbenchSave | null;
  
  // Social media sharing
  generateShareMessage(circuit: WorkbenchSave, platform: 'twitter' | 'whatsapp' | 'discord'): string;
  getSocialShareURL(platform: string, link: string, message: string): string;
  
  // Validation
  isShareLinkValid(link: ShareLink): boolean;   // Checks payload version and integrity only. No expiry check (D1).
}

class PrintManager {
  constructor(circuit: WorkbenchSave);
  
  // Print schematic
  generatePrintDocument(): HTMLElement;
  print(): void;
  
  // Document content
  private createSchematicSection(): HTMLElement;
  private createComponentLegend(): HTMLElement;
  private createNotesSection(): HTMLElement;
}
```

**Export JSON Format** (D9, round-trip compatible):

The export is the `WorkbenchSave` object from `encodeWorkbench(board, settings)`, wrapped with a board id and metadata. The earlier `components` / `connections` schema is removed. Connections are implicit: two parts are connected when their pins share a strip on the layout.

```json
{
  "format": "deon-workbench",
  "exportVersion": 1,
  "board": "830",
  "metadata": { "name": "My Circuit", "created": 1234567890, "modified": 1234567890, "description": "..." },
  "workbench": {
    "version": 1,
    "parts": [
      { "item": "<itemKey of the LED>", "pins": [12, 13] },
      { "item": "<itemKey of the latching switch>", "pins": [40, 44], "position": 1 }
    ],
    "leads": { "positive": 3, "negative": 47 },
    "supply": { "enabled": true, "voltage": 5, "currentLimit": 10 },
    "environment": { "...": "CircuitEnvironment values from component-models.ts" }
  }
}
```

Import rules:
- Check `format`, `exportVersion`, and `board` before anything else. `restoreWorkbench` returns an empty board for any version it does not know, without an error. So the import must check the version itself and show a report (task 4.8).
- Contact indices in `pins` depend on the board layout, so an export only loads onto the same `board` id. Loading a file for a different board id is an error with a clear message.
- `position` appears only on adjustable parts (`switch`, `potentiometer`, `latching-switch`).
- The format is readable JSON, but the pins are numeric indices. It is not self-describing for a person, which is a limit of requirement 9.2.

---

### 10. Help & Documentation System (`src/game/help-system.ts`)

**Purpose**: Provide comprehensive in-app help, tooltips, FAQ, and error messages.

**Responsibilities**:
- Component tooltips with rich info
- Help topic library
- FAQ section
- Error message database
- Progressive hints system
- Multi-language support

**Key Classes**:

```typescript
interface HelpTopic {
  id: string;
  title: string;
  content: string; // HTML or markdown
  keywords: string[];
  relatedTopics: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

interface ComponentTooltip {
  componentType: string;
  name: string;
  function: string;
  typicalUses: string;
  schematicSymbol: HTMLCanvasElement | ImageBitmap;
}

interface FAQ {
  question: string;
  answer: string;
  category: string; // 'getting-started', 'troubleshooting', etc.
  keywords: string[];
}

interface ProgressiveHint {
  level: 1 | 2 | 3;
  text: string;
}

class HelpSystem {
  constructor(uiContainer: HTMLElement);
  
  // Help topics
  getTopics(): HelpTopic[];
  getTopic(id: string): HelpTopic | undefined;
  searchTopics(query: string): HelpTopic[];
  renderTopicContent(id: string): HTMLElement;
  
  // FAQ
  getFAQItems(): FAQ[];
  searchFAQ(query: string): FAQ[];
  
  // Component tooltips
  getComponentTooltip(type: string): ComponentTooltip | undefined;
  showComponentTooltip(type: string, position: {x: number; y: number}): void;
  
  // Error messages
  getErrorMessage(errorCode: string): string;
  renderErrorUI(errorCode: string, details?: string): HTMLElement;
  
  // Progressive hints
  getHints(challengeId: string): ProgressiveHint[];
  revealHint(challengeId: string, level: 1 | 2 | 3): string;
  
  // Localization
  setLanguage(lang: 'en' | 'es'): void;   // D8: English and Spanish only
  getAvailableLanguages(): string[];
}

class ErrorMessageDatabase {
  static readonly MESSAGES = {
    'CIRCUIT_INVALID': 'Circuit has open connections. Close all paths.',
    'COMPONENT_OVERLOAD': 'Component exceeded maximum rating.',
    'INVALID_INPUT': 'Input value out of valid range.',
    'SAVE_FAILED': 'Could not save circuit. Storage may be full.',
    // ... 20+ error codes
  };
}
```

**Help Topics Structure** (minimum topics):
1. Getting Started
2. Components Guide (resistor, LED, battery, etc.)
3. Circuit Basics (Ohm's law, series/parallel)
4. Troubleshooting (Why isn't my LED glowing?)
5. Keyboard Shortcuts
6. Challenges & Achievements
7. Exporting & Sharing
8. Accessibility Features
9. Performance Tips
10. FAQ (15+ items)

---

## 11. Electrical Components

This section defines the two components added or confirmed for the Tier 1 demo and the blinker template. Each part is linked to the solver through `stampPart` in `src/game/component-models.ts`, the connectivity rules in `Breadboard` and `circuit-diagnostics.ts`, and the drawing in `breadboard-face.ts`.

### 11.1 Latching Switch (`latching-switch`, D2)

**Purpose**: A maintained contact the player sets open or closed without holding it. The `pushbutton` is momentary, so it cannot hold a state. The demo needs a switch that stays on.

**Form**: SPST with two terminals.
- Terminal labels: `contact 1` / `contacto 1`, `contact 2` / `contacto 2`.
- Two positions: `0` = open, `1` = closed. The same encoding as `switch` and `potentiometer`.
- Placement: `pushbuttonFits` (two contacts 2 to 6 pitches apart).

**Why SPST and not the existing SPDT `switch`**: The existing `switch` is a maintained SPDT with three terminals. Its unused throw leaves a floating pin, and the demo needs only open and closed. SPST keeps the demo wiring to two pins. The two items are separate inventory entries and both stay in the game. If you prefer to reuse `switch` with one throw, change D2 and drop this item. The cost is a third pin the demo does not use.

**Electrical model**:

| State | Stamp in `stampPart` | Solver effect |
|-------|----------------------|---------------|
| Closed (`position === 1`) | `[branch(a, b, 0.1)]` | 0.1 Ω contact, the same as the `switch` contact in the current code |
| Open (`position === 0`) | `[]` | No element. The two nodes stay separate. |

No dynamic state is needed. Only the position is stored, so `dynamicState` returns nothing for this part.

**Solver and connectivity integration**:
1. `src/game/inventory.ts`: add `{ kind: 'latching-switch' }` to `PlaceableItem`, next to `pushbutton` and `switch`.
2. `src/game/breadboard.ts`: add `LatchingSwitch` (`kind`, `pins: [Contact, Contact]`) to `CircuitBranch`, so `ModeledPart` covers it. Update `terminalRoles`, `createPart`, and `placementFits`.
3. `src/game/breadboard.ts` (net building, around the `includeSwitches` block): when closed, link the two strips, as `switch` and `relay` already do. When open, add no link.
4. `src/game/circuit-diagnostics.ts` (graph building, around the `includeSwitches` block): add an edge only when closed.
5. Loose-end check in `circuit-diagnostics.ts`: no terminal is excluded. Both contacts always connect to something, so an unconnected terminal is a real open.
6. `src/game/breadboard.ts` `isAdjustable`: add `latching-switch` to `AdjustablePart`. `encodeWorkbench` then writes `position` with no schema change. The swap button in `breadboard-panel.ts` (the `swap` handler) only handles `switch` today, so extend it to this part.
7. `src/game/workbench-save.ts` `restoreWorkbench`: restore `position` for `latching-switch` as well as `switch`.
8. `src/game/breadboard-face.ts`: draw a lever in the on or off position, like `drawPushbutton`. Label `ON` / `OFF` (bilingual through `tr()`).

**Verification**: Closed gives the LED current from the demo formula (Property 2). Open gives zero current. A save and restore keeps `position` (round trip).

### 11.2 555 Timer (`timer`, D3): Existing Model

**Purpose**: The LED blinker template (section 5) needs an NE555 timer. The codebase already has one, so no new part is added. D3 is met by the existing `timer` and the checks below. The `timer` item is listed in `PlaceableItem` with DIP-8 placement (`isDip8`, `dip8Pins`).

**Pin mapping** (`terminalRoles`, and `stampPart` destructuring in `component-models.ts`):

| Pin | Name | Model variable in `stampPart` |
|-----|------|-------------------------------|
| 1 | GND | `a` (`pins[0]`) |
| 2 | TRIG | `b` |
| 3 | OUT | `c` |
| 4 | RESET | `d` |
| 5 | CONT | `control` |
| 6 | THRES | `pins[5]` |
| 7 | DISCH | `discharge` |
| 8 | VCC | `supply` |

**Logic** (`timerLatch`): Output state is `0` (off) while VCC is below 4.5 V. It is `-1` (low) on reset below 0.7 V or when threshold rises above control. It is `1` (high) when trigger falls below half of control. Otherwise it keeps its previous value. The control node comes from an internal 5 kΩ / 10 kΩ divider, so it sits at about two thirds of VCC.

**Output model** (`stampPart`, case `timer`):
- High: `passElement(supply, a, c, Infinity, 1.2, 5, 200)`. This is a 1.2 V dropout, 5 Ω output resistance, and 200 mA limit. The output voltage falls under load, as required by the note in requirement 5.5.
- Low: 20 Ω from OUT to GND. Discharge (pin 7) sees 18.75 Ω to GND while low.

**Supply current**: The divider draws VCC / 15 kΩ. A junction term is larger in the high state (1.5 against 0.5 in the model's units). So current draw differs between high and low, as the note requires.

**Solver integration**: No solver change. The state is kept in `DynamicState.value` and updated each step through `timerLatch`. Timing uses the same time stepping as the capacitor.

**Verification**:
- Example test (not PBT, because each run is a full time-stepped simulation): with R1, R2, and C in three values, the measured frequency is within 10% of `1.44 / ((R1 + 2·R2)·C)`.
- Output voltage under a load is lower than the unloaded value.
- Supply current differs between high and low states.

**Open item**: The numbers above are the existing model's values. They are not checked against the NE555 datasheet in this design. Check them before the blinker is used in teaching material.

## Data Models

### Workbench State Model (D9)

The circuit is not stored as a separate component and connection graph. The model is the existing breadboard: a list of placed parts, each bound to contact indices of a fixed layout (`src/game/breadboard.ts`). Connections come from shared strips. The save format is `WorkbenchSave` in `src/game/workbench-save.ts`. It is not exported today. Export it in task 12.1 if other modules need the type.

```typescript
// Matches WorkbenchSave (version 1) in src/game/workbench-save.ts
interface WorkbenchSave {
  version: 1;
  parts: SavedPart[];                                  // one entry per placed BoardPart
  leads: { positive?: number; negative?: number };     // contact indices of the supply leads
  supply: SupplySettings;                              // enabled, voltage, currentLimit (power-supply.ts)
  environment: CircuitEnvironment;                     // component-models.ts
}

interface SavedPart {
  item: string;        // itemKey(PlaceableItem), resolved with inventoryItems on restore
  pins: number[];      // contact indices, one per terminal, in terminalRoles order
  position?: number;   // present only for adjustable parts: 0 or 1
}

// Export wrapper (task 12.1, file and share link payload)
interface WorkbenchExport {
  format: 'deon-workbench';
  exportVersion: 1;
  board: '830' | '400' | '840';                        // breadboardIds; contact indices depend on it
  metadata: { name: string; created: number; modified: number; description?: string };
  workbench: WorkbenchSave;
}
```

**Solver readback** (replaces the earlier `CircuitSolution` map): The solver output is the `SupplyReadback` returned by `readSupply` in `src/game/power-supply.ts`. Diagnostics, visuals, and voltage probes read from it. The fields used by the design are `mode`, `voltage`, `current`, `nodeVoltages` (potential by strip), `branchCurrents` (current by part), and `converged`. Values are only used when `converged` is true. `measureVoltage` returns no value otherwise.

### Visual State Model

```typescript
interface LEDVisualState {
  id: string;
  current: number; // mA
  brightness: number; // [0, 1] - nonlinear
  emissionIntensity: THREE.ColorRepresentation;
  glowRadius: number; // Three.js PointLight radius
}

interface CurrentFlowState {
  paths: Array<{
    componentIds: string[];
    animationPhase: number; // [0, 1]
    direction: 'forward' | 'reverse';
    color: THREE.ColorRepresentation;
    intensity: number;
  }>;
}

interface VoltageDisplayState {
  nodeVoltages: Map<string, number>;
  labelPositions: Map<string, THREE.Vector3>;
  displayScale: number; // Font size scaling
}

interface ContinuityVisualsState {
  segments: Map<string, 'continuous' | 'broken' | 'warning'>;
  colorMap: Map<'continuous' | 'broken' | 'warning', THREE.ColorRepresentation>;
  lineWidthMap: Map<'continuous' | 'broken' | 'warning', number>;
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Tutorial State Machine Transitions

For any active tutorial, advancing to the next step should only occur after the current step's condition is met. Invalid transitions should not occur.

**Validates: Requirements 1.3, 1.4, 1.5**

**Test Strategy**: For each tutorial step completion, verify that the system transitions to the correct next step or completion state, and that no invalid transitions occur.

---

### Property 2: Demo Circuit Electrical Correctness

For the demo circuit with LED, 5 V supply, resistor (330Ω), and latching switch (`latching-switch`, D2): when the switch is closed, the calculated current must be (5V - 2V) / 330Ω ≈ 9mA, and the LED must display appropriate glow. When the switch is open, current must be 0 and LED must be dark.

**Validates: Requirements 2.2, 2.5, 2.6**

**Test Strategy**: For the demo circuit, verify electrical calculations match physical law and LED visuals correspond to current state.

---

### Property 3: Theme Persistence Round-Trip

For any theme selection (light, dark, high-contrast), the selection must persist to localStorage and be restored on application reload, maintaining consistency across sessions.

**Validates: Requirements 3.4**

**Test Strategy**: For each theme, set theme → persist → reload → verify theme restored.

---

### Property 4: WCAG AA Contrast Compliance

For any text color and background color pair in the UI, the contrast ratio must be ≥4.5:1 in light/dark themes and ≥7:1 in high-contrast mode. Graphics must maintain ≥3:1 contrast.

**Validates: Requirements 3.7, 7.4, 7.5**

**Test Strategy**: For all color combinations, calculate WCAG contrast and verify minimum ratio compliance.

---

### Property 5: Visual Feedback Electrical Consistency

For any circuit state, visual feedback (current flow, LED glow, voltage displays, continuity colors) must correspond to the actual circuit solution. If a node has voltage V, it must be displayed; if current flows through a wire, animation must follow that path.

**Validates: Requirements 4.1, 4.3, 4.4, 4.5**

**Test Strategy**: For all circuit topologies, verify visual feedback matches calculated circuit solution.

---

### Property 6: Example Circuit Template Completeness

For each of the 5 example circuits, the template must contain all required metadata fields: title, objective, difficulty, schematic thumbnail, learning notes, and a valid functional circuit definition.

**Validates: Requirements 5.2, 5.4, 5.5, 5.6**

**Test Strategy**: For each template, verify all required fields exist and circuit is valid.

---

### Property 7: Challenge Completion and Point Allocation

For any challenge completion, points must be awarded according to challenge specification (10-100 range), badge must be unlocked, and leaderboard entry must be recorded with timestamp to localStorage.

**Validates: Requirements 8.3, 8.5, 8.6**

**Test Strategy**: For completed challenges, verify points awarded, badge unlocked, and leaderboard entry exists.

---

### Property 8: State Persistence Auto-Save Interval

For any active circuit, state must be automatically persisted to localStorage at approximately 30-second intervals without user action, ensuring no loss of work during session.

**Validates: Requirements 12.1, 12.4**

**Test Strategy**: For active circuit, verify persistence occurs every ~30 seconds with all required fields.

---

### Property 9: Undo/Redo History Depth

For any sequence of user actions, the system must maintain a history enabling undo/redo of at least 20 prior circuit states, allowing users to revert modifications without losing work.

**Validates: Requirements 12.8**

**Test Strategy**: For action sequences, verify 20+ states can be undone/redone correctly.

---

### Property 10: Keyboard Navigation Coverage

For all interactive elements in tutorial, UI, and game, keyboard navigation using Tab, Arrow keys, Enter, and Escape must work correctly with visible focus indicators, ensuring accessibility for keyboard-only users.

**Validates: Requirements 1.9, 7.2**

**Test Strategy**: For each interactive element, verify keyboard navigation and focus indicator functionality.

---

### Property 11: Export/Import Circuit Round-Trip

For any circuit, exporting to JSON and reimporting must restore the circuit to an equivalent state with all components, connections, and properties preserved.

**Validates: Requirements 9.1, 9.2**

**Test Strategy**: For circuits, export → import → verify equivalent state (round-trip identity).

---

### Property 12: Error Message Completeness

For any error condition, the error message must contain three components: what went wrong, why it happened, and suggested resolution steps, presented in plain language accessible to screen readers.

**Validates: Requirements 13.2, 13.7**

**Test Strategy**: For error conditions, verify message contains all three components and is accessible.

---

### Property 13: Responsive Layout Reflow

For any text size adjustment (75% to 150% in 25% increments), the layout must reflow correctly without horizontal scrolling on viewports ≥1280px wide, maintaining readability and functionality.

**Validates: Requirements 7.6, 7.7, 11.1**

**Test Strategy**: For each text size increment, verify layout reflows without horizontal scroll.

---

### Property 14: LED Glow Intensity Proportionality

For any LED receiving varying current levels, the glow intensity must increase monotonically and smoothly with current, reaching maximum at rated current and minimum (darkness) at zero current, without discontinuities.

**Validates: Requirements 4.3, 4.9**

**Test Strategy**: For LED current ranges, verify brightness scales monotonically without discontinuities.

---

## 12. Touch and Pointer Input (Tier 1, D10)

**Purpose**: Meet requirements 11.4 (tap, long-press, pinch-zoom, swipe) and 2.8 (the demo works the same on mobile) in Tier 1. Touch was previously deferred to v2. That deferral is withdrawn (see "Decisions resolved").

**Input model**: Pointer Events for all pointer types. Touch arrives as `pointerType === 'touch'` on the same events the mouse uses. Keyboard handlers do not change.

**Existing behavior that touch builds on** (checked in the code):
- 3D view (`src/game/player.ts`): a drag starting in the left half of the canvas walks (scaled by 44 px). A drag in the right half looks around.
- 3D bench (`src/game/game.ts`, canvas `pointerdown` / `pointerup`): a tap that moves 8 px or less opens the aimed target. On touch, a draft part is placed when the tap lands on the mat (`pointsAtMat`).
- Breadboard (`src/game/breadboard-panel.ts`): contacts are DOM buttons. A click selects. Arrow keys navigate.
- Terminal drag (`src/game/terminal-drag.ts`): drags one terminal and snaps to the nearest contact within 11 face-pixels.
- Pushbuttons (`src/game/pushbutton-controls.ts`): pointer capture, held to press. This already works for touch.
- Pointer lock is requested only for mouse (`player.ts`). Touch never requests it.

**Gesture table**:

| Gesture | Where | Behavior | Implementation |
|---------|-------|----------|----------------|
| Tap | 3D bench target | Opens the board, or places a draft part | Existing `game.ts` rule (movement 8 px or less) |
| Tap | Breadboard contact | Selects the contact or applies the active tool | Existing `click` on contact buttons |
| Drag terminal | Breadboard | Moves a terminal to the nearest contact | Existing `terminal-drag.ts`. On coarse pointers the snap radius is at least 24 px. |
| Drag, left half | 3D view | Walks | Existing `player.ts` |
| Drag, right half | 3D view | Looks | Existing `player.ts` |
| Long press (500 ms, movement 8 px or less) | Part on bench or breadboard | Shows the contact tooltip (task 5.3) | New. Reuses `contact-tooltip.ts`. Cancelled by `pointercancel`. |
| Pinch | Breadboard dialog | Zooms the face from 1× to 3× | New, in `src/game/touch-gestures.ts` |
| Pinch | 3D view | Changes the field of view between 45° and 70° | New. Zooms the camera, not the world. |
| Swipe left or right | Inventory page | Next or previous page | Reuses the page buttons in `inventory-panel.ts` |

**New module** `src/game/touch-gestures.ts`: pure functions, so they can be property tested.
- `longPressFrom(start, now, current)`: returns true when at least 500 ms passed and movement is 8 px or less.
- `pinchScale(startDistance, currentDistance, startScale)`: returns the new scale, clamped to the zoom range for its target.
- `swipeDirection(start, end, minimumDistance)`: returns `'left' | 'right' | undefined`.

**Hit targets**:
- Controls (buttons, tabs, menu items, toggles): at least 48 × 48 CSS px on `(pointer: coarse)`. Use an enlarged hit area (padding or a pseudo-element). The drawn size stays the same.
- Breadboard contacts: the board pitch is fixed, and a 48 px target for every contact does not fit a phone-width board. So contacts use nearest-contact hit testing, as terminal drag does. Pinch zoom then brings the pitch up. At 3× zoom the pitch may still be under 48 px on dense boards. Measure this in the implementation. If a contact still measures under 48 px at 3×, record it as an exception to requirement 11.5 in "Requirement conflicts and exceptions".

**Integration with keyboard and pointer**:
- `touch-action`: the 3D canvas uses `none`, because the player owns its gestures. The breadboard scroll container uses `pan-x pan-y`. Pinch is handled in script by tracking two pointers. Contact buttons use `manipulation`, which removes the 300 ms delay.
- Every touch gesture ends in an existing handler. Tap uses `click` or `pointerup`. Terminal drag uses the `start` and `end` handlers of `mountTerminalDrag`.
- `pointercancel` and `lostpointercapture` cancel any gesture in progress. The existing code already does this in `game.ts` and `player.ts`.
- Keyboard-only behavior is unchanged. Keyboard `Enter` produces a click with `detail === 0`, which the breadboard selection code already handles.
- Context menu is suppressed on long press, as `pushbutton-controls.ts` already does.

**Test coverage**: Property tests for the three pure functions in `touch-gestures.ts` (node environment). Integration checks at 375 px width with touch emulation (Playwright, see Testing Strategy).

## 13. Analytics (Blocked, D7)

**Status**: Not implemented. Requirement 14.6 requires sending analytics data when the user opts in. The design has no endpoint, and the design excludes a backend.

**Rule**: No analytics collection, storage, settings toggle, or send path is built until an endpoint is defined. This covers requirements 14.1 to 14.4 and 14.6. The `deon.analytics` key from earlier drafts is not created.

**Not analytics**: The console diagnostics in `src/game/performance-monitor.ts` (memory, frame time, requirement 14.5) do not send data anywhere. They stay in scope.

## Error Handling

### Error Categories and Responses

| Error Type | Message | Recovery |
|-----------|---------|----------|
| **Circuit Invalid** | "Circuit has open connections. Click on highlighted components." | Highlight problematic nodes, suggest completion |
| **Storage Quota Exceeded** | "Storage full. Would you like to export old circuits or delete drafts?" | Show storage manager UI with options |
| **Component Overload** | "Component exceeded maximum rating and may be damaged." | Highlight overloaded component, suggest value adjustment |
| **Import Failed** | "Circuit file is corrupted or incompatible." | Offer retry, manual recovery, or new circuit |
| **Network Error** | "Cannot load shared circuit. Check connection and try again." | Queue for retry, offer offline mode |
| **Save Failed** | "Could not save circuit. Storage may be full or unavailable." | Suggest export, clear cache, retry |

### Error Recovery Flow

```
Error Detected
  ↓
Classify Error (recoverable vs. non-recoverable)
  ↓
  ├─ Recoverable: Show "Retry" or "Recover" button
  │   ├─ Retry: Attempt operation again
  │   └─ Recover: Fallback state (undo, reload previous save)
  │
  └─ Non-recoverable: Show "New Circuit" and "Export Current" options
      └─ New Circuit: Clear state, start fresh
      └─ Export Current: Save work before clearing
```

### Validation

```typescript
class CircuitValidator {
  validateWorkbenchSave(circuit: WorkbenchSave): {
    isValid: boolean;
    errors: Array<{code: string; message: string; componentId?: string}>;
  };
  
  validatePart(part: SavedPart, layout: BreadboardLayout): boolean;   // pin indices in range, placeable (placementFits)
  checkContinuity(board: Breadboard): Map<string, boolean>;           // per part, from the net building in breadboard.ts
  checkComponentRatings(board: Breadboard, readback: SupplyReadback):
    Array<{partKey: string; issue: string}>;                          // circuit-diagnostics.ts (overload checks)
}
```

---

## Testing Strategy

### Unit Tests (Example-Based)

**Coverage Areas**:
1. **Circuit Solver**: Voltage/current calculations match Kirchhoff's laws
2. **State Manager**: Save/load/undo/redo operations
3. **Theme System**: Theme switching and persistence
4. **Achievement System**: Point calculation and badge unlocking
5. **Help System**: Search, filter, localization

**Example Test**:
```typescript
test('demo circuit 5V battery with 330Ω resistor and 2V LED produces ~9mA current', () => {
  const circuit = createDemoCircuit();
  const solution = solveCircuit(circuit);
  const led = circuit.components.find(c => c.type === 'led')!;
  const current = solution.componentCurrents.get(led.id)!;
  expect(current).toBeCloseTo(9, 1); // Within 1mA
});
```

### Test Dependencies and Environments (D6, approved)

- **Property-based testing**: `fast-check`, added as a dev dependency. It runs under the Node test runner (`node --test`) in `tests/*.test.mjs`, the same way `tests/circuit.test.mjs` imports TypeScript through Vite's `createServer`. Each property runs at least 100 iterations. The seed is printed on failure so the run can be reproduced. The dependency is added in the test setup task, not in this design phase.
- **Node environment** (no DOM): properties 1, 2, 3, 4, 8, 9, 11, 12, 14, and the pure functions in `touch-gestures.ts`.
- **DOM environment** (property 10, keyboard coverage): jsdom loads `index.html` and mounts the controls. The test checks that every interactive element is focusable, and that the stylesheet has a `:focus-visible` rule with an outline of at least 2 px. jsdom does not compute `:focus-visible`, so the test checks the rule text instead.
- **Layout environment** (property 13, reflow): Playwright with headless Chromium at 1280 px width. At each text scale from 75% to 150%, `document.documentElement.scrollWidth` must not exceed `clientWidth`. Playwright also runs the 375 px touch checks from section 12. It needs a browser install step, so it runs as a separate script (`npm run test:layout`), not in `npm test`.

### Property-Based Tests (fast-check)

**Testable Properties** (from correctness section):

1. **Tutorial State Machine**: For any sequence of actions, transitions must be valid
2. **Visual Feedback Consistency**: Circuit solution ↔ visual representation
3. **Persistence Round-Trip**: Save → load → equivalent state
4. **Keyboard Navigation**: All interactive elements keyboard-accessible
5. **LED Brightness Monotonicity**: Current → brightness is monotonic increasing
6. **Export/Import Round-Trip**: Export → import → equivalent circuit
7. **Contrast Ratio Compliance**: All colors meet WCAG AA standards
8. **History Depth**: Can undo/redo 20+ states

**Example Property Test** (pseudo-code):
```typescript
// fast-check (D6). Shape of the test; generators build a Breadboard from random placements.
fc.assert(fc.property(boardArbitrary, (board) => {
  const readback = readSupply(board, settings);
  const visuals = calculateVisuals(board, readback);   // brightness, flow direction, labels, colors
  for (const led of board.parts.filter(part => part.kind === 'led')) {
    const expected = ledBrightness(readback.branchCurrents.get(led) ?? 0, ratedMa(led));  // led-glow.ts
    expect(visuals.leds.get(led)?.brightness).toBeCloseTo(expected, 2);
  }
}), { numRuns: 100 });
```

### Integration Tests

1. **End-to-End Tutorial Flow**: New user → 3 steps → completion marked → never shown again
2. **Demo Circuit Loading**: App launch → demo loads → switch interaction → LED glow
3. **Example Circuit Workflow**: Select template → load → modify → save as
4. **Challenge Completion**: Build circuit → verify success → check leaderboard → verify points
5. **Accessibility Audit**: Screen reader navigation, keyboard-only operation
6. **Performance Benchmarks**: 
   - Page load time <2 sec (meaningful content), <4 sec (interactive)
   - Circuit rendering frame rate ≥60 FPS on modern devices
   - Lighthouse scores: Performance ≥85, Accessibility ≥90, Best Practices ≥85
7. **Responsive Design**: UI functional and readable on mobile (375px), tablet (600px), desktop (1024px+). Touch emulation at 375px covers tap, terminal drag, long press, pinch zoom on the breadboard, and horizontal swipe in the inventory (section 12).

### Manual Testing Checklist

- [ ] Tutorial displays on first visit, skippable, repeatable via help menu
- [ ] Demo circuit loads immediately, responds to switch interaction
- [ ] LED glows when powered, dims when switch opens
- [ ] All 5 example circuits load and display correctly
- [ ] Dark/light/high-contrast modes switch smoothly with 200ms transition
- [ ] Keyboard navigation works (Tab, Arrow keys, Enter, Escape)
- [ ] Screen reader announces states and errors
- [ ] Text scaling (75%-150%) reflowing without horizontal scroll
- [ ] Export to JSON/PNG works, imports restore circuits correctly
- [ ] Challenge completion awards points and unlocks badges
- [ ] Undo/redo works for 20+ steps
- [ ] Leaderboard records and displays entries
- [ ] Mobile layout stacks correctly, touch targets ≥48px
- [ ] Touch on a real device: tap, drag a terminal, long-press tooltip, pinch zoom on the breadboard, swipe inventory pages
- [ ] Opening view shows the worktable, the player can walk through the park, and reset returns to the table (workspace rule)
- [ ] Latching switch: toggles with the swap control, keeps its state after reload, and the LED follows it
- [ ] Blinker template: LED blinks at a rate close to the formula in section 11.2
- [ ] Offline functionality (save/load locally works)
- [ ] Performance on low-end devices (graceful degradation of visuals)

---

## Performance Optimization Strategy

### Asset Compression

```
Current Assumptions → Target
PNG/JPG assets: lossless compression → 20-40% reduction
3D models: mesh optimization, LOD → 30-50% reduction
Textures: WebP variants for modern browsers → 25% reduction
```

### Code Splitting

```typescript
// webpack/vite config
{
  entry: {
    core: './src/main.ts',         // Required: app shell, game loop
    demos: './src/game/demo-circuit.ts',  // Optional: demo loaded on demand
    templates: './src/game/example-circuits.ts', // Lazy: templates
    analytics: './src/game/analytics.ts', // Deferred: tracking
  }
}
```

### Critical Path Optimization

```
1. Load & execute core bundle (200KB gzipped)
   ├─ Game loop, player controls, rendering setup
   └─ Tutorial manager (ready for first-time users)

2. Render canvas (meaningful paint within 2 sec)
   ├─ Demo circuit if first visit
   └─ Blank canvas if returning user

3. Load remaining assets asynchronously
   ├─ Example circuits templates
   ├─ Help content
   └─ Analytics
```

### Rendering Optimization

- **Frustum Culling**: Cull off-screen components
- **Level-of-Detail (LOD)**: Reduce mesh complexity for distant components
- **Instanced Rendering**: Batch similar components (many resistors, etc.)
- **Shader Compilation**: Pre-compile shaders at load time
- **Garbage Collection**: Reuse Three.js objects, avoid allocation in render loop

### Memory Management

```typescript
class MemoryMonitor {
  private checkInterval = 5000; // 5 seconds
  
  monitorMemory(): void {
    const usage = performance.memory?.usedJSHeapSize || 0;
    if (usage > 150 * 1024 * 1024) {
      this.warnUser("Memory usage high, some visual effects disabled");
      this.enablePerformanceMode();
    }
  }
  
  unloadOffscreenAssets(): void {
    // Unload textures, geometries for components outside view frustum
  }
}
```

---

## File Structure and New Modules

### New Files to Create

```
src/game/
├─ tutorial-system.ts              // 3-step onboarding overlay
├─ demo-circuit.ts                 // Pre-loaded LED demo
├─ theme-system.ts                 // Dark/light mode + icons
├─ visual-feedback.ts              // Current flow, LED glow, voltages
├─ example-circuits.ts             // 5 circuit templates library
├─ achievement-system.ts           // 10+ challenges, badges, leaderboard
├─ state-manager.ts                // Auto-persist, undo/redo
├─ accessibility-system.ts         // WCAG AA compliance
├─ export-share.ts                 // JSON/PNG export, share URLs
├─ help-system.ts                  // Tooltips, FAQ, error messages
├─ performance-monitor.ts          // Lighthouse, memory, frame time
│
├─ ui/
│  ├─ tutorial-ui.ts               // Tutorial overlay component
│  ├─ main-menu-ui.ts              // Start screen with options
│  ├─ theme-toggle.ts              // Dark/light mode switcher
│  ├─ challenge-panel.ts           // Challenge display & progress
│  ├─ leaderboard-ui.ts            // Leaderboard display
│  ├─ help-panel.ts                // Help panel & search
│  └─ settings-panel.ts            // Settings & accessibility options
│
├─ types/
│  ├─ tutorial.ts                  // Tutorial types
│  ├─ circuit.ts                   // Circuit & component types
│  ├─ visual-feedback.ts           // Visual state types
│  ├─ achievement.ts               // Challenge & achievement types
│  └─ accessibility.ts             // A11y config types
│
└─ assets/
   ├─ icons/                       // 20+ SVG icons
   ├─ tutorials/                   // Tutorial step assets
   └─ example-circuits/            // Circuit schematics (PNG)

src/styles/
├─ tutorial.css                    // Tutorial overlay styles
├─ theme.css                       // Light/dark/high-contrast themes
├─ accessibility.css              // A11y styles (high contrast, text sizing)
└─ ui-components.css              // UI panel styles
```

### Modified Existing Files

```
src/main.ts
├─ Initialize tutorial manager early
├─ Load theme preference before rendering
└─ Set up state persistence

src/game/game.ts
├─ Call tutorial system update() in render loop
├─ Call visual feedback update() in render loop
├─ Call state manager auto-save tick
├─ Pass deltaTime to animation systems
└─ Initialize all managers on startup

src/game/player.ts
├─ setControlsEnabled() already exists, used by tutorial
└─ No changes needed

src/game/worktable.ts
├─ Instantiate demo circuit if first visit
└─ Load example circuits when selected

src/game/breadboard.ts
├─ Support circuit validation
├─ Support circuit reset/clear
└─ Emit events for component placement (tutorial step 2)

index.html
├─ Add div#tutorial-root for tutorial overlay
├─ Add div#ui-root for UI panels
├─ Add div#accessibility-announcer (live region)
├─ Add div#tooltips (tooltip container)
└─ Ensure semantic structure
```

---

## Constraints and Dependencies

### Internal Dependencies

| Component A | Depends On | Reason | Critical |
|------------|------------|--------|----------|
| Tutorial System | Player controls, breadboard | Needs to hook into these systems | Yes |
| Demo Circuit | Breadboard, circuit solver | Needs to place components and solve | Yes |
| Visual Feedback | Circuit solver, demo/user circuits | Needs circuit solution to calculate visuals | Yes |
| Example Circuits | Demo circuit + visual feedback | Templates depend on working demo | Yes |
| Achievement System | Challenge library, state manager | Needs to persist and validate | Yes |
| Help System | Error messages, accessibility | Used for guidance | Moderate |
| Accessibility System | UI components | WCAG compliance foundational | Yes |

### Initialization Order

```
1. Load persisted state from localStorage
2. Initialize theme manager (apply theme before rendering)
3. Initialize accessibility manager (set up live regions)
4. Create Three.js scene & game loop
5. Initialize tutorial manager (ready for first-time users)
6. Initialize state manager (enable auto-save)
7. Load demo circuit or restore previous session
8. Initialize visual feedback system
9. Initialize help system
10. Initialize achievement system (restore leaderboard)
11. Mount UI components
12. Start render loop
```

### Browser Compatibility

| Feature | Minimum Support | Fallback |
|---------|-----------------|----------|
| WebGL 2.0 | Chrome 56+, Firefox 51+ | Static 2D canvas (no 3D) |
| localStorage | All modern browsers | SessionStorage or memory |
| SVG icons | All modern browsers | PNG sprite sheet fallback |
| CSS variables | CSS 3 | Pre-compiled CSS files |
| ES2020 syntax | Chrome 85+, Firefox 77+ | Transpile with Babel |
| Pointer Events | Chrome 55+, Firefox 59+ | Fallback to mouse/touch |

### Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| Initial bundle (gzipped) | <400KB | Webpack analysis |
| Meaningful paint | <2 sec | Lighthouse |
| Time to interactive | <4 sec | Lighthouse |
| Lighthouse Performance | ≥85 | Lighthouse audit |
| Lighthouse Accessibility | ≥90 | Lighthouse audit |
| Frame rate (60 FPS) | ≥60 FPS | Chrome DevTools |
| Memory usage | <150MB | Performance API |

---

## Design Decisions & Rationale

### Why Three.js for Visual Feedback?

Three.js already manages the scene, materials, and shaders. Visual feedback (current animation, LED glow) integrates naturally as additional meshes, materials, and lights rather than requiring separate rendering system.

### Why localStorage Over IndexedDB?

localStorage is simpler, sufficient for Deon's scope (<10MB). IndexedDB can be added later if needed. No backend overhead.

### Why 30-Second Persistence Interval?

Balances user protection (data not lost between crashes) with performance (not persisting every frame). Empirically appropriate for educational tool.

### Why Tier 1, 2, 3 Phasing?

Allows MVP with critical features (tutorial, demo, UI) deployable first. Tiers 2 & 3 add engagement and polish without blocking initial launch.

### Why Not Backend Sharing?

Browser-side sharing via URL encoding keeps app stateless and deployable as pure static site. Avoids server maintenance and cost. Limitation: share links don't persist across devices without server (can be added later).

### Why Semantic HTML + ARIA Over Shadow DOM?

WCAG requires semantic structure accessible to assistive tech. Shadow DOM complicates accessibility. Semantic HTML + ARIA is simpler, more maintainable, and standard practice.

---

## Open Design Questions & Future Considerations

1. **Backend Integration**: Out of scope for now (D1). Share links carry their data in the URL, and they do not expire. Expiry or cross-device sharing would need a server, which this design does not include.
2. **Multiplayer**: Current design single-player. Multiplayer circuits could be added with websocket sync.
3. **Mobile Touch**: Resolved (D10). Touch input is in Tier 1 (section 12). Contact density on small screens is the remaining risk and is measured during implementation.
4. **Offline Support**: Service worker caching deferred to v2 (prioritize functionality first).
5. **i18n Scope**: English and Spanish only (D8). Portuguese is removed. Other languages are out of scope.
6. **Analytics Backend**: Blocked (D7). No endpoint is defined, so analytics is not built (section 13). Defining an endpoint unblocks it.
7. **Custom Challenges**: Users creating own challenges is advanced feature; deferred to v3.

---

## Requirement Conflicts and Exceptions

These requirements are not fully met by this design, or are met by a different mechanism. Each entry is a decision the user must accept.

| Requirement | Issue | Status and resolution |
|-------------|-------|-----------------------|
| 9.7 (share link valid 90 days) | Links only carry data, and no server exists to enforce expiry. | **Exception (D1).** Links never expire. The requirement is not satisfied. |
| 10.8 (English, Spanish, Portuguese) | Portuguese requested, but the decision scope is English and Spanish. | **Changed (D8).** Requirement 10.8 in `requirements.md` now lists English and Spanish only. Portuguese is removed from this design. |
| 14.1 to 14.4, 14.6 (analytics) | No endpoint is defined. | **Blocked (D7).** Not implemented. The requirement stays open. |
| 2.2 ("battery 5 V") | The demo uses the bench supply at 5 V, not a battery. | **Mapped.** The supply at 5 V stands in for the battery. |
| 2.2 (demo switch) | The only existing switch is a maintained SPDT, and the demo needs a two-pin switch. | **Satisfied (D2).** New `latching-switch` (section 11.1). |
| 5.4 (power supply demo) | Appendix A lists a transformer and a voltage regulator. A DC supply cannot show rectification, and no decision covers the regulator. | **Partial (D4).** No transformer. The template is DC with rectifier diode and filter. Regulator omitted unless added later. The learning notes must state the limit. |
| 5.4 (amplifier) | "Amplifier" implies signal gain. The signal source and speaker are not modeled. | **Partial (D5).** DC bias with an LED load. The title is changed to a bias title. |
| 5.5a (LED blinker, 555) | Requirement names a 555 timer. | **Satisfied (D3).** Existing `timer` model (section 11.2). The datasheet check is open. |
| 9.1, 9.2 (export of components and connections) | The export format is the workbench save, not a component graph. | **Changed (D9).** Parts, pins, and leads cover the same data. Connections are implicit through strips. |
| 11.4, 2.8 (touch input in Tier 1) | The design had deferred touch to v2. | **Resolved (D10).** Touch is in Tier 1 (section 12). |
| 11.5 (48×48 px touch targets) | Breadboard contacts cannot all reach 48 px at phone width. | **Partial, to measure.** Controls meet 48 px. Contacts use nearest-contact hit testing and zoom. Exception if contacts measure under 48 px at 3×. |
| 1.1 (tutorial does not block canvas) | The design's integration table disabled player controls during the tutorial. | **Resolved in favor of 1.1.** Tutorial overlay is non-blocking (tasks 3.2). The table entry for `player.ts` is superseded. |
| 3.7, 7.5 (WCAG contrast) | The design's high-contrast palette fails 7:1 on several text pairs. | **Open.** Palette values must change. Task 1.5 checks this. The palette in section 3 is superseded by that check. |

## Decisions Resolved

Decisions from the user, with their resolution and where they apply in this document.

| ID | Decision | Resolution | Where applied |
|----|----------|------------|---------------|
| D1 | Share links do not expire. | Accepted. Requirement 9.7 is an exception. | Export and share system; Conflicts table |
| D2 | Latching switch as a new component. | Added as `latching-switch`, SPST, two terminals, `position` 0 open and 1 closed. Closed is a 0.1 Ω contact. Open stamps nothing. Integrated in the solver through `stampPart`, net building, diagnostics, save and restore, and drawing. The existing SPDT `switch` is kept. | Demo section; section 11.1; Data Models |
| D3 | 555 timer as a component. | The `timer` part already exists and models pins 1 to 8, high and low output with drop and load, and different supply current in each state. Reused. Pin mapping and checks added. | Section 11.2; template scope (section 5) |
| D4 | Power supply demo: DC supply with rectifier and filter, no transformer. | Accepted. Learning notes must say the supply is DC. | Template scope (section 5); Conflicts table |
| D5 | Amplifier: DC bias with LED load, no signal source or speaker. | Accepted. Title changes to a bias title. | Template scope (section 5); Conflicts table |
| D6 | `fast-check` for PBT, and a DOM or layout environment for properties 10 and 13. | Accepted. jsdom for property 10. Playwright with headless Chromium for property 13 and touch checks. | Testing Strategy, "Test Dependencies and Environments" |
| D7 | Analytics is blocked until an endpoint exists. | Accepted. Not implemented, and no storage key or toggle is created. | Section 13; Open questions item 6 |
| D8 | Only English and Spanish. | Accepted. Portuguese removed from design and from requirement 10.8. | Help system `setLanguage`; Open questions item 5; `requirements.md` 10.8 |
| D9 | Replace the `components` / `connections` schema with `encodeWorkbench` format plus metadata. | Accepted. The save format is `WorkbenchSave` with a `WorkbenchExport` wrapper (board id, name, created, modified, version). Persistence keys replaced with the real `deon.` keys. | Overview; Export JSON format; Data Models; localStorage schema; Templates |
| D10 | Touch in Tier 1 (requirements 11.4 and 2.8). | Accepted. Gesture design in section 12, integrated with pointer and keyboard handling. Open question 3 is closed. | Section 12; Open questions item 3; Integration tests and manual checklist |

## Success Criteria

✅ **Tier 1 Achievement**:
- Tutorial completes and new users reach success within 60 seconds
- Demo circuit loads, responds to interaction, LED glow visible
- UI is modern, responsive, accessible
- Help system provides clear guidance
- Keyboard navigation works for all interactive elements

✅ **Tier 2 Achievement**:
- Current flow, voltages, LED glow, continuity all visible in real-time
- 5 example circuits accessible and functional
- Performance: Lighthouse ≥85, mobile responsive, <2 sec first paint
- Undo/redo works with 20+ history

✅ **Tier 3 Achievement**:
- WCAG AA compliance verified
- 10+ challenges with achievement system functional
- Export/share/print all working
- Offline support and state persistence robust

---

## Document Version & Review

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Design Agent | Initial design document |
| 1.1 | not recorded | Design Agent | Applied decisions D1–D10: latching switch (D2), reuse of 555 timer (D3), share-link exception (D1), analytics blocked (D7), English and Spanish only (D8), workbench export format (D9), touch input in Tier 1 (D10), test dependencies (D6). Replaced the earlier circuit graph schema and `deon::` keys with the codebase's models and keys. |

---

