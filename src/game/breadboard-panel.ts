import { contactLabel, createPart, dip8Pins, isAdjustable, isDip8, partContacts, partFits, placementFits, terminalRoles, withTerminal, type AdjustablePart, type BoardPart, Breadboard, type Contact, type Led, type SupplyTerminal, type TerminalIndex } from './breadboard';
import { batteryOhms, benchName, type BenchBoard, type BenchLayout, type BenchSource } from './bench-layout';
import { createFaceCanvas, drawBreadboardCurrent, drawBreadboardFace, drawBreadboardParts, pickBreadboardPart } from './breadboard-face';
import { mountContactTooltip } from './contact-tooltip';
import { activeBuzzerHz, formatResistance, motorRpm, pumpFlow, relayThrow, sensorResistance } from './component-models';
import { readConductorCurrents } from './current-flow';
import { mountEnvironmentControls } from './environment-panel';
import { itemKey, itemLabel, type InventoryItem, type PlaceableItem } from './inventory';
import { tr } from './locale';
import { advanceSupply, defaultSupplySettings, measureVoltage, readSupply, type SupplyReadback, type SupplySettings, type VoltageProbe } from './power-supply';
import { mountProblemsPanel } from './problems-panel';
import { checkCircuit, overloadCodes } from './circuit-diagnostics';
import { isPerformanceMode } from './performance-monitor';
import { componentHelp } from './component-help';
import { mountPushbuttonControls } from './pushbutton-controls';
import { leadName, mountSupplyControls, supplyTerminals } from './supply-panel';
import { mountTerminalDrag, type TerminalMove } from './terminal-drag';
import { mountWorkbenchAudio, type WorkbenchCue } from './workbench-audio';
import { UndoHistory } from './undo-history';

type Tool = 'place' | 'probe' | 'voltage' | 'dc';
type ControlsView = 'tools' | 'supply' | 'problems' | 'adjustments' | 'repair';
type Socket = { button: HTMLButtonElement; contact: Contact };
type RemovalTarget = { part: BoardPart } | { terminal: SupplyTerminal; contact: Contact };
// `revert` undoes the change and returns a function that reapplies it, or false on failure.
type UndoAction = { label: string; edit?: object; wiring?: true } & (
  { revert: () => false | (() => boolean) } |
  { previous: SupplySettings; target: SupplySettings; after?: SupplySettings });
type BoardHistory = UndoHistory<UndoAction>;
export type BoardCircuitInput = { board: Breadboard; settings: SupplySettings };

const settingLabels: Record<keyof SupplySettings, string> = {
  enabled: tr('output change', 'cambio de salida'),
  voltage: tr('voltage adjustment', 'ajuste de voltaje'),
  currentLimit: tr('current limit adjustment', 'ajuste del límite de corriente'),
};
const selectionPrompt = tr('Drag a terminal to move it, or select a component and choose Delete.', 'Arrastra un terminal para moverlo, o selecciona un componente y elige Quitar.');
const pickupCues: Partial<Record<PlaceableItem['kind'], WorkbenchCue>> = {
  led: 'pickLed', jumper: 'pickJumper',
};
const placementCues: Partial<Record<PlaceableItem['kind'], WorkbenchCue>> = {
  led: 'seatLed', jumper: 'seatJumper',
};

function describePart(part: BoardPart, placed = false): string {
  const name = tr(`${itemLabel(part)}${placed ? ' placed' : ''}`, `${placed ? 'Pieza colocada · ' : ''}${itemLabel(part)}`);
  const terminals = partContacts(part);
  const roles = terminalRoles(part);
  return roles[0] === tr('first terminal', 'primer terminal')
    ? tr(`${name} between ${contactLabel(terminals[0])} and ${contactLabel(terminals[1])}.`, `${name} entre ${contactLabel(terminals[0])} y ${contactLabel(terminals[1])}.`)
    : `${name} · ${terminals.map((contact, index) => tr(`${roles[index]} at ${contactLabel(contact)}`, `${roles[index]} en ${contactLabel(contact)}`)).join(' · ')}.`;
}

export interface BreadboardPanelHooks {
  onPartPlaced?: (part: BoardPart) => void;
  onSupplyEnabled?: () => void;
  onSaveFailed?: (retry: () => boolean) => void;
  onRecoverableError?: (kind: 'undo') => void;
}

type BoardSnapshot = {
  parts: BoardPart[];
  positions: Map<BoardPart, number>;
  leads: Breadboard['leads'];
  environment: Breadboard['environment'];
};

function captureBoard(board: Breadboard): BoardSnapshot {
  const positions = new Map<BoardPart, number>();
  for (const part of board.parts) if (isAdjustable(part)) positions.set(part, board.position(part));
  return { parts: [...board.parts], positions, leads: { ...board.leads }, environment: { ...board.environment } };
}

function applyBoard(board: Breadboard, snapshot: BoardSnapshot): boolean {
  for (const part of [...board.parts]) board.removePart(part);
  board.connectLead('positive');
  board.connectLead('negative');
  let complete = true;
  for (const part of snapshot.parts) {
    if (!board.insertPart(part)) complete = false;
    else if (isAdjustable(part)) board.setPosition(part, snapshot.positions.get(part) ?? board.position(part));
  }
  complete = board.connectLead('positive', snapshot.leads.positive) && complete;
  complete = board.connectLead('negative', snapshot.leads.negative) && complete;
  Object.assign(board.environment, snapshot.environment);
  return complete;
}

export function mountBreadboardPanel(dialog: HTMLDialogElement, face: HTMLCanvasElement, bench: BenchLayout,
  onCircuitChange: (board: Breadboard, power: SupplyReadback) => void,
  onEquipmentChange: (item?: PlaceableItem) => void, onControlsRequested: () => void,
  { onPartPlaced, onSupplyEnabled, onSaveFailed, onRecoverableError }: BreadboardPanelHooks = {}) {
  const histories = new Map<BenchBoard, BoardHistory>();
  const repairHistories = new WeakMap<BoardCircuitInput, BoardHistory>();
  const noSource = { ...defaultSupplySettings };
  let activeBoard = bench.activeBoard;
  let source = bench.sourceFor(activeBoard);
  const emptyBoard = new Breadboard();
  let board = activeBoard?.board ?? emptyBoard;
  let settings = source?.settings ?? noSource;
  let history: BoardHistory = new UndoHistory();
  if (activeBoard) histories.set(activeBoard, history);
  let practice: { board: Breadboard; settings: SupplySettings; history: BoardHistory; equipped?: PlaceableItem; controls: ControlsView } | undefined;
  let power = readSupply(board, settings, undefined, undefined, batteryOhms(source));
  const boardPicker = dialog.querySelector<HTMLSelectElement>('#bench-board')!;
  const sourcePicker = dialog.querySelector<HTMLSelectElement>('#bench-source')!;
  let litBoard: Breadboard | undefined;
  let litLeds = new Set<Led>();
  let lastCircuitTime = performance.now();
  let meterTime = 0;
  let transientStep = 1e-6;
  let circuitSeconds = 0;
  const piezo = new Map<BoardPart, { extreme: number; direction: number; edge?: number; rising?: number; falling?: number; hz: number }>();
  let revision = 0;
  let overloaded: ReadonlySet<BoardPart> = new Set();
  const voltagesToggle = dialog.querySelector<HTMLButtonElement>('#breadboard-voltages')!;
  let showVoltages = false;
  voltagesToggle.addEventListener('click', () => {
    showVoltages = !showVoltages;
    voltagesToggle.setAttribute('aria-pressed', String(showVoltages));
    renderReadback(showVoltages ? tr('Node voltages are shown relative to the negative lead.', 'Se muestran los voltajes de nodo respecto al cable negativo.') : undefined);
  });
  let selectedTerminal: SupplyTerminal | undefined;
  const socketGrid = dialog.querySelector<HTMLElement>('#breadboard-contacts')!;
  const viewport = socketGrid.parentElement!;
  const title = dialog.querySelector<HTMLElement>('#breadboard-title')!;
  const probe = dialog.querySelector<HTMLButtonElement>('#breadboard-probe')!;
  const voltageProbe = dialog.querySelector<HTMLButtonElement>('#breadboard-voltage')!;
  const dc = dialog.querySelector<HTMLButtonElement>('#breadboard-dc')!;
  const spectrum = dialog.querySelector<HTMLButtonElement>('#breadboard-spectrum')!;
  const spectrumReadout = dialog.querySelector<HTMLElement>('#spectrum-readout')!;
  const spectrumStatus = dialog.querySelector<HTMLElement>('#spectrum-status')!;
  const spectrumPeak = dialog.querySelector<HTMLElement>('#spectrum-peak')!;
  const problemsButton = dialog.querySelector<HTMLButtonElement>('#breadboard-problems')!;
  const supplyToggle = dialog.querySelector<HTMLButtonElement>('#supply-toggle')!;
  const consolePanel = dialog.querySelector<HTMLElement>('#workbench-console')!;
  const toolsTab = dialog.querySelector<HTMLButtonElement>('#workbench-tools-tab')!;
  const toolsPanel = dialog.querySelector<HTMLElement>('#workbench-tools')!;
  const adjustmentsTab = dialog.querySelector<HTMLButtonElement>('#workbench-adjustments-tab')!;
  const adjustmentsPanel = dialog.querySelector<HTMLElement>('#workbench-adjustments')!;
  const repairTab = dialog.querySelector<HTMLButtonElement>('#workbench-repair-tab')!;
  const repairPanel = dialog.querySelector<HTMLElement>('#repair-test')!;
  const select = dialog.querySelector<HTMLButtonElement>('#breadboard-select')!;
  const deleteButton = dialog.querySelector<HTMLButtonElement>('#breadboard-delete')!;
  const undo = dialog.querySelector<HTMLButtonElement>('#breadboard-undo')!;
  const redo = dialog.querySelector<HTMLButtonElement>('#breadboard-redo')!;
  const audio = mountWorkbenchAudio(dialog.querySelector<HTMLButtonElement>('#breadboard-sound')!);
  const partControl = dialog.querySelector<HTMLElement>('#part-control')!;
  const swap = partControl.querySelector<HTMLButtonElement>('button')!;
  const wiper = partControl.querySelector<HTMLInputElement>('input')!;
  const wiperValue = partControl.querySelector<HTMLOutputElement>('output')!;
  const status = dialog.querySelector<HTMLElement>('#breadboard-status')!;
  const messageDetail = dialog.querySelector<HTMLElement>('#breadboard-message-detail')!;
  const messagePanel = dialog.querySelector<HTMLDetailsElement>('.breadboard-message')!;
  const partsCanvas = createFaceCanvas();
  const partsContext = partsCanvas.getContext('2d')!;
  const spectrumCanvas = createFaceCanvas();
  const spectrumContext = spectrumCanvas.getContext('2d')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let spectrumFlow: { power: SupplyReadback; flow: ReturnType<typeof readConductorCurrents> } | undefined;
  spectrumCanvas.hidden = true;
  socketGrid.append(face, partsCanvas, spectrumCanvas);

  let tool: Tool = 'place';
  let controls: ControlsView = 'tools';
  let equipped: PlaceableItem | undefined;
  let selecting = false;
  let markedContacts = new Set<Contact>();
  let first: Contact | undefined;
  let second: Contact | undefined;
  let voltmeter: VoltageProbe | undefined;
  const picked: Contact[] = [];
  let selectedTarget: RemovalTarget | undefined;
  let terminalMove: TerminalMove | undefined;
  let focusSocket: HTMLButtonElement | undefined;

  let sockets: Socket[][] = [];
  const contactsByButton = new Map<HTMLButtonElement, Contact>();
  const occupied = new Map<Contact, string>();
  const contactTooltip = mountContactTooltip(dialog, socketGrid, button => {
    const contact = contactsByButton.get(button);
    if (!contact) return;
    const [name, railPosition] = contactLabel(contact).split(', ');
    const [rows, column] = contact.strip.split('-');
    const detail = railPosition ? railPosition.replace(/^./, first => first.toUpperCase())
      : tr(`Strip ${rows[0]}${column}–${rows[rows.length - 1]}${column}`, `Tira ${rows[0]}${column}–${rows[rows.length - 1]}${column}`);
    const part = board.partAt(contact);
    const help = part && componentHelp(part.kind);
    const occupant = occupied.get(contact);
    return { name, detail, occupant: occupant && help
      ? `${occupant} · ${help.summary} ${tr(`Uses: ${help.uses}`, `Usos: ${help.uses}`)}` : occupant };
  }, () => terminalMove !== undefined || selectedTerminal !== undefined);

  function buildBoard(): void {
    contactTooltip.dismiss();
    const { id, face: { width, height }, contactRows } = board.layout;
    title.textContent = tr(`${id}-point breadboard`, `Protoboard de ${id} puntos`);
    socketGrid.dataset.board = id;
    socketGrid.style.setProperty('--board-ratio', `${width} / ${height}`);
    socketGrid.style.setProperty('--contact-width', `${1560 / width}%`);
    socketGrid.style.setProperty('--contact-height', `${1560 / height}%`);
    socketGrid.style.setProperty('--actuator-width', `${2800 / width}%`);
    face.width = partsCanvas.width = spectrumCanvas.width = width;
    face.height = partsCanvas.height = spectrumCanvas.height = height;
    drawBreadboardFace(face.getContext('2d')!, board.layout);
    terminalDrag.resize();

    for (const button of contactsByButton.keys()) button.remove();
    contactsByButton.clear();
    const fragment = document.createDocumentFragment();
    sockets = contactRows.map((row, y) => row.map((contact, x) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'breadboard-contact';
      button.style.left = `${100 * contact.x / width}%`;
      button.style.top = `${100 * contact.y / height}%`;
      button.tabIndex = -1;
      button.addEventListener('click', () => chooseContact(contact));
      button.addEventListener('focus', () => {
        if (focusSocket) focusSocket.tabIndex = -1;
        focusSocket = button;
        button.tabIndex = 0;
      });
      button.addEventListener('keydown', event => navigate(event, x, y, contact));
      contactsByButton.set(button, contact);
      fragment.append(button);
      return { button, contact };
    }));
    socketGrid.append(fragment);
    focusSocket = sockets[0][0].button;
    focusSocket.tabIndex = 0;
  }

  const problems = mountProblemsPanel(dialog, contacts => {
    markedContacts = new Set(contacts);
    render(contacts.length ? tr('Highlighted the contacts for this check.', 'Se resaltaron los contactos de esta comprobación.') : '');
  });
  const pushbuttons = mountPushbuttonControls(socketGrid, () => selecting,
    pressed => refreshCircuit(undefined, pressed === undefined ? undefined : pressed ? 'switchDown' : 'switchUp'),
    part => selectTarget({ part }));
  const terminalDrag = mountTerminalDrag(socketGrid, viewport, () => board.layout, {
    terminalAt(target) {
      const contact = target instanceof HTMLButtonElement ? contactsByButton.get(target) : undefined;
      return selecting && contact ? moveAt(contact) : undefined;
    },
    start: startTerminalMove,
    end: finishTerminalMove,
    accepts(move, destination) {
      return !board.placementIssue(withTerminal(move.part, move.terminal, destination), move.part);
    },
  });

  socketGrid.addEventListener('click', event => {
    if (!selecting || terminalMove || event.detail === 0) return;
    const button = event.target;
    const contact = button instanceof HTMLButtonElement ? contactsByButton.get(button) : undefined;
    if (button instanceof HTMLButtonElement && pushbuttons.partFor(button)) return;
    if (contact && targetAt(contact)) return;

    const bounds = partsCanvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * partsCanvas.width / bounds.width;
    const y = (event.clientY - bounds.top) * partsCanvas.height / bounds.height;
    const part = pickBreadboardPart(partsContext, board.parts, x, y);
    if (part) {
      event.stopPropagation();
      selectTarget({ part });
    } else if (!contact) {
      selectTarget(undefined);
    }
  }, { capture: true });

  function navigate(event: KeyboardEvent, x: number, y: number, contact: Contact): void {
    let target: HTMLButtonElement;
    const row = sockets[y];
    switch (event.key) {
      case 'ArrowLeft': target = row[Math.max(0, x - 1)].button; break;
      case 'ArrowRight': target = row[Math.min(row.length - 1, x + 1)].button; break;
      case 'Home': target = row[0].button; break;
      case 'End': target = row[row.length - 1].button; break;
      case 'ArrowUp':
      case 'ArrowDown': {
        const nextRow = sockets[y + (event.key === 'ArrowUp' ? -1 : 1)] ?? row;
        const nearest = nextRow.reduce((closest, socket) =>
          Math.abs(socket.contact.x - contact.x) < Math.abs(closest.contact.x - contact.x) ? socket : closest);
        target = nearest.button;
        break;
      }
      default: return;
    }
    event.preventDefault();
    target.focus();
  }

  function render(message?: string): void {
    const liveProbe = selectedVoltageProbe();
    if (liveProbe?.red !== voltmeter?.red || liveProbe?.black !== voltmeter?.black) recalculateCircuit(liveProbe);
    const connected = tool === 'probe' && first ? board.connectedStrips(first) : undefined;
    occupied.clear();
    const resistorTerminals = new Set<Contact>();
    for (const part of board.parts) {
      const roles = terminalRoles(part);
      const name = itemLabel(part);
      partContacts(part).forEach((contact, index) => {
        occupied.set(contact, roles[0] === tr('first terminal', 'primer terminal') ? name : `${name} ${roles[index]}`);
        if (part.kind === 'resistor') resistorTerminals.add(contact);
      });
    }
    for (const terminal of supplyTerminals) {
      const lead = board.leads[terminal];
      if (lead) occupied.set(lead, tr(`${terminal} supply lead`, `Cable ${leadName(terminal)} de la fuente`));
    }
    const selectedPart = selectedTarget && 'part' in selectedTarget ? selectedTarget.part : undefined;
    const selectedContacts: readonly Contact[] = selectedPart ? partContacts(selectedPart)
      : selectedTarget && 'contact' in selectedTarget ? [selectedTarget.contact] : [];
    const activeLead = selectedTerminal ? board.leads[selectedTerminal] : undefined;
    const movingContact = terminalMove ? partContacts(terminalMove.part)[terminalMove.terminal] : undefined;
    for (const row of sockets) {
      for (const { button, contact } of row) {
        const selected = contact === activeLead || contact === first || contact === second ||
          picked.includes(contact) || selectedContacts.includes(contact);
        const installed = occupied.get(contact);
        button.classList.toggle('is-connected', connected?.has(contact.strip) ?? false);
        const available = !installed && !selecting && !selectedTerminal && tool === 'place' && equipped && (isDip8(equipped)
          ? Boolean(dipFootprint(contact))
          : picked.length > 0 && equipped.kind !== 'jumper' && placementFits(equipped, [...picked, contact], board.layout));
        const moveAvailable = terminalMove && !installed && terminalMove.part.kind !== 'jumper' &&
          partFits(withTerminal(terminalMove.part, terminalMove.terminal, contact), board.layout);
        button.classList.toggle('is-terminal-option', Boolean(available || moveAvailable));
        button.classList.toggle('is-moving-terminal', contact === movingContact);
        button.classList.toggle('is-selected', selected);
        button.classList.toggle('is-resistor-terminal', resistorTerminals.has(contact));
        button.classList.toggle('is-diagnostic-contact', controls === 'problems' && !selecting && markedContacts.has(contact));
        button.classList.toggle('is-red-probe', tool === 'voltage' && contact === first);
        button.classList.toggle('is-black-probe', tool === 'voltage' && contact === second);
        button.classList.toggle('is-selectable', selecting && !!installed);
        const movable = selecting && !!installed && !isDip8(board.partAt(contact)) && !board.terminalAt(contact);
        button.classList.toggle('is-movable-terminal', movable);
        if (movable) button.setAttribute('aria-keyshortcuts', 'M');
        else button.removeAttribute('aria-keyshortcuts');
        if (selecting && installed) button.setAttribute('aria-pressed', String(selected));
        else button.removeAttribute('aria-pressed');
        button.setAttribute('aria-label', installed ? `${contactLabel(contact)}, ${installed}` : contactLabel(contact));
      }
    }
    contactTooltip.refresh();
    pushbuttons.render(board, selectedPart?.kind === 'pushbutton' ? selectedPart : undefined);
    socketGrid.classList.toggle('is-selecting', selecting);
    probe.setAttribute('aria-pressed', String(!selecting && tool === 'probe'));
    voltageProbe.setAttribute('aria-pressed', String(!selecting && tool === 'voltage'));
    dc.setAttribute('aria-pressed', String(!selecting && tool === 'dc'));
    const showProblems = controls === 'problems';
    toolsTab.setAttribute('aria-pressed', String(controls === 'tools'));
    toolsPanel.hidden = controls !== 'tools';
    supply.showSettings(controls === 'supply');
    problemsButton.setAttribute('aria-pressed', String(showProblems));
    problems.show(showProblems);
    if (showProblems) problems.render(board, settings, power, revision, batteryOhms(source));
    select.setAttribute('aria-pressed', String(selecting));
    partControl.hidden = !selectedPart || !isAdjustable(selectedPart) || terminalMove !== undefined;
    swap.hidden = selectedPart?.kind !== 'switch';
    wiper.parentElement!.hidden = selectedPart?.kind !== 'potentiometer';
    if (selectedPart?.kind === 'switch') swap.textContent = tr(`Switch position ${board.position(selectedPart) + 1}`, `Posición del interruptor ${board.position(selectedPart) + 1}`);
    if (selectedPart?.kind === 'potentiometer') {
      wiper.value = wiperValue.value = String(Math.round(board.position(selectedPart) * 100));
      wiperValue.textContent = `${wiper.value}%`;
    }
    deleteButton.disabled = !selectedTarget || terminalMove !== undefined;
    const deleteLabel = selectedPart ? tr(`Delete ${itemLabel(selectedPart)}`, `Quitar ${itemLabel(selectedPart)}`)
      : selectedTarget && 'terminal' in selectedTarget ? tr(`Disconnect ${selectedTarget.terminal} lead`, `Desconectar el cable ${leadName(selectedTarget.terminal)}`) : tr('Delete', 'Quitar');
    deleteButton.setAttribute('aria-label', deleteLabel);
    deleteButton.title = deleteLabel;
    const last = history.peek();
    undo.disabled = !last;
    const undoLabel = last ? tr(`Undo ${last.label}`, `Deshacer · ${last.label}`) : tr('Undo', 'Deshacer');
    undo.setAttribute('aria-label', undoLabel);
    undo.title = `${undoLabel} (Ctrl+Z / Cmd+Z)`;
    const next = history.peekRedo();
    redo.disabled = !next;
    const redoLabel = next ? tr(`Redo ${next.label}`, `Rehacer · ${next.label}`) : tr('Redo', 'Rehacer');
    redo.setAttribute('aria-label', redoLabel);
    redo.title = `${redoLabel} (Ctrl+Y / Ctrl+Shift+Z)`;
    const parts = equipped ? [...board.parts, equipped] : board.parts;
    const hasSensors = environment.render({
      lux: parts.some(part => part.kind === 'sensor' && part.sensor === 'light'),
      celsius: parts.some(part => part.kind === 'led' || part.kind === 'rgb-led' ||
        part.kind === 'diode' || part.kind === 'transistor' || (part.kind === 'sensor' && part.sensor === 'temperature')),
      soilMoisture: parts.some(part => part.kind === 'soil-sensor'),
    });
    adjustmentsTab.hidden = partControl.hidden && !hasSensors;
    if (controls === 'adjustments' && adjustmentsTab.hidden) {
      controls = 'tools';
      toolsTab.setAttribute('aria-pressed', 'true');
      toolsPanel.hidden = false;
    }
    adjustmentsTab.setAttribute('aria-pressed', String(controls === 'adjustments'));
    adjustmentsPanel.hidden = controls !== 'adjustments';
    repairTab.hidden = !practice;
    repairTab.setAttribute('aria-pressed', String(controls === 'repair'));
    repairPanel.hidden = controls !== 'repair';
    renderReadback(message);
  }

  function showControls(view: ControlsView, reveal = true): void {
    if (reveal) onControlsRequested();
    controls = view;
    if (view !== 'supply' && cancelSupplyLead()) return;
    render();
  }

  function toggleSupplySettings(): void {
    if (!practice && !source) {
      sourcePicker.focus({ preventScroll: true });
      return;
    }
    const expanded = controls === 'supply' && consolePanel.getClientRects().length > 0;
    showControls(expanded ? 'tools' : 'supply');
    supplyToggle.focus({ preventScroll: true });
  }

  function renderReadback(message?: string, meter = true): void {
    const selectedPart = selectedTarget && 'part' in selectedTarget ? selectedTarget.part : undefined;
    partsContext.clearRect(0, 0, partsCanvas.width, partsCanvas.height);
    drawBreadboardParts(partsContext, board, power, selectedPart, { overloaded, voltages: showVoltages });
    renderSpectrum(performance.now(), meter);
    supply.render(power, board.leads, selectedTerminal, Boolean(practice || source), source?.item.kind === 'battery');
    if (message === undefined && meter && !selecting && first) {
      message = tool === 'dc' ? describeReading(first)
        : second && (tool === 'probe' || tool === 'voltage') ? describeProbePair(first, second) : undefined;
    }
    if (message !== undefined && message !== status.textContent) {
      status.textContent = message;
      messageDetail.textContent = message;
    }
  }

  function renderSpectrum(time: number, readout: boolean): void {
    if (spectrumCanvas.hidden || !dialog.open) return;
    if (spectrumFlow?.power !== power) {
      spectrumFlow = { power, flow: readConductorCurrents(board, power, voltmeter) };
    }
    const { conductors, ambiguous } = spectrumFlow.flow;
    const scale = Math.min(2.2, Math.max(1, spectrumCanvas.width / spectrumCanvas.clientWidth / 1.4));
    const still = reducedMotion.matches || isPerformanceMode();
    const peak = drawBreadboardCurrent(spectrumContext, power, conductors, still ? 0 : time / 1000, scale);
    if (!readout) return;

    const summary = !power.converged ? tr('No stable reading.', 'Sin lectura estable.')
      : power.shorted ? tr('Short circuit at the power supply.', 'Cortocircuito en la fuente.')
        : peak > 0 || ambiguous ? tr('Current detected.', 'Corriente detectada.')
          : tr('No current visible at 1 µA or more.', 'Sin corriente visible de 1 µA o más.');
    const detail = ambiguous
      ? tr(' Current split in ideal loops is undetermined.', ' El reparto de corriente en los lazos ideales es indeterminado.')
      : '';
    const text = summary + detail;
    if (spectrumStatus.textContent !== text) spectrumStatus.textContent = text;
    spectrumPeak.textContent = peak > 0
      ? tr(`Visible peak ${peak.toFixed(3)} mA.`, `Máximo visible de ${peak.toFixed(3)} mA.`)
      : '';
  }

  function updateLedFeedback(delay = 0): void {
    const sameBoard = litBoard === board;
    const lit = new Set<Led>();
    let newLight = false;
    for (const [part, current] of power.branchCurrents) {
      if (part.kind !== 'led') continue;
      const wasLit = sameBoard && litLeds.has(part);
      // Keep tiny currents around the threshold from repeatedly triggering a chime.
      if (current < (wasLit ? 0.05 : 0.15)) continue;
      lit.add(part);
      if (!wasLit) newLight = true;
    }
    litLeds = lit;
    litBoard = board;
    if (sameBoard && newLight && dialog.open && !power.shorted) audio.play('light', delay);
  }

  function trackBuzzerSignal(sample: SupplyReadback, seconds: number): void {
    circuitSeconds += seconds;
    for (const part of sample.pinCurrents.keys()) {
      if (part.kind !== 'buzzer' || part.drive !== 'passive') continue;
      const voltage = measureVoltage(board, sample, part.pins[0], part.pins[1]) ?? 0;
      const signal = piezo.get(part);
      if (!signal) {
        piezo.set(part, { extreme: voltage, direction: 0, hz: 0 });
        continue;
      }
      const delta = voltage - signal.extreme;
      const direction = Math.sign(delta);
      if (direction === signal.direction) {
        signal.extreme = voltage;
      } else if (Math.abs(delta) >= 0.25) {
        if (signal.direction) {
          const last = direction > 0 ? 'rising' : 'falling';
          const previous = signal[last];
          if (previous !== undefined) {
            const measured = 1 / (circuitSeconds - previous);
            if (measured >= 75 && measured <= 9000) signal.hz = measured;
          }
          signal.edge = signal[last] = circuitSeconds;
        }
        signal.direction = direction;
        signal.extreme = voltage;
      }
    }
  }

  function updateBuzzerAudio(): void {
    const tones = new Map<BoardPart, { hz: number; level: number }>();
    if (dialog.open) {
      for (const [part, [current]] of power.pinCurrents) {
        if (part.kind !== 'buzzer') continue;
        if (part.drive === 'active' && current > 0.1) {
          tones.set(part, { hz: activeBuzzerHz, level: Math.min(1, current / 15) });
        }
        const signal = piezo.get(part);
        if (part.drive === 'passive' && power.transientActive && signal?.hz && signal.edge !== undefined &&
            circuitSeconds - signal.edge < 2 / signal.hz) {
          tones.set(part, { hz: signal.hz, level: 0.6 });
        }
      }
    }
    audio.setTones(tones);
  }

  function updateOverloads(): void {
    const next = new Set<BoardPart>();
    for (const issue of checkCircuit(board, settings, power)) {
      if (!overloadCodes.has(issue.code)) continue;
      const contacts = new Set(issue.contacts);
      for (const part of board.parts) if (partContacts(part).some(contact => contacts.has(contact))) next.add(part);
    }
    const grew = [...next].some(part => !overloaded.has(part));
    overloaded = next;
    if (grew && dialog.open) audio.play('alert', 0.2);
  }

  function recalculateCircuit(probe?: VoltageProbe, cue?: WorkbenchCue): void {
    voltmeter = probe;
    lastCircuitTime = performance.now();
    transientStep = 1e-6;
    power = readSupply(board, settings, undefined, voltmeter, batteryOhms(source));
    piezo.clear();
    updateOverloads();
    if (cue) audio.play(cue);
    updateBuzzerAudio();
    updateLedFeedback(cue ? 0.12 : 0);
    if (!practice) onCircuitChange(board, power);
  }

  function selectedVoltageProbe(): VoltageProbe | undefined {
    if (dialog.open && !selecting && tool === 'voltage' && first && second) return { red: first, black: second };
  }

  function refreshCircuit(message?: string, cue?: WorkbenchCue): void {
    recalculateCircuit(selectedVoltageProbe(), cue);
    render(message);
  }

  function advanceCircuit(time: number): void {
    const simulationTime = (time - lastCircuitTime) / 1000;
    if (simulationTime < 1 / 30) return;
    lastCircuitTime = time;
    if (!power.transientActive) {
      if (dialog.open && board.parts.some(part => part.kind === 'motor' && Math.abs(motorRpm(board.state(part))) >= 1)) {
        renderReadback(undefined, false);
      } else {
        renderSpectrum(time, false);
      }
      return;
    }
    const previousMode = power.mode;
    const result = advanceSupply(board, settings, power, Math.min(0.1, simulationTime), transientStep, trackBuzzerSignal, 10, voltmeter, batteryOhms(source));
    transientStep = result.suggestedStep;
    power = result.power;
    updateBuzzerAudio();
    updateLedFeedback();
    meterTime += simulationTime;
    if (!practice) onCircuitChange(board, power);
    if (!dialog.open) return;
    const updateMeter = meterTime >= 0.1 || !power.transientActive;
    if (updateMeter) meterTime = 0;
    renderReadback(undefined, updateMeter);
    if (controls === 'problems' && (power.mode !== previousMode || !power.transientActive)) {
      problems.render(board, settings, power, revision, batteryOhms(source));
    }
  }

  function commitCircuit(message?: string, cue?: WorkbenchCue): void {
    revision++;
    markedContacts.clear();
    if (!practice && !bench.save()) {
      const warning = tr('This browser could not save the circuit.', 'El navegador no pudo guardar el circuito.');
      message = message ? `${message} ${warning}` : warning;
      onSaveFailed?.(() => bench.save());
    }
    refreshCircuit(message, cue);
  }

  // Loads a whole circuit into the active board as one undoable step.
  function replaceCircuit(next: BoardCircuitInput, label: string, message: string): boolean {
    if (practice || !activeBoard || next.board.layout !== board.layout) return false;
    const target = board;
    const before = captureBoard(target);
    const after = captureBoard(next.board);
    const ownSettings = source?.item.kind === 'supply' ? settings : undefined;
    const settingsBefore = { ...settings };
    if (!applyBoard(target, after)) {
      applyBoard(target, before);
      return false;
    }
    if (ownSettings) Object.assign(ownSettings, next.settings);
    history.push({ label, wiring: true, revert: () => {
      applyBoard(target, before);
      if (ownSettings) Object.assign(ownSettings, settingsBefore);
      supply.syncInputs();
      return () => {
        const applied = applyBoard(target, after);
        if (ownSettings) Object.assign(ownSettings, next.settings);
        supply.syncInputs();
        return applied;
      };
    } });
    pushbuttons.releaseAll();
    clearSelection();
    buildBoard();
    supply.syncInputs();
    commitCircuit(message, 'board');
    return true;
  }

  const supply = mountSupplyControls(dialog, () => settings, (previous, key, edit) => {
    const last = history.peek();
    if (edit && last && 'previous' in last && last.edit === edit) {
      if (settings[key] === last.previous[key]) history.discard();
    } else {
      history.push({ label: settingLabels[key], previous, target: settings, edit, wiring: true });
    }
    const cue = key === 'enabled' ? (settings.enabled ? 'powerOn' : 'powerOff') : undefined;
    commitCircuit(undefined, cue);
    if (key === 'enabled' && settings.enabled) onSupplyEnabled?.();
  }, terminal => {
    if (!practice && !source) return;
    if (selectedTerminal === terminal) {
      cancelSupplyLead();
      return;
    }
    contactTooltip.dismiss();
    selecting = false;
    clearSelection();
    selectedTerminal = terminal;
    audio.play('pin');
    const existing = board.leads[terminal];
    render(existing
      ? tr(`Choose a free contact for the ${terminal} lead, or ${contactLabel(existing)} to disconnect it.`, `Elige un contacto libre para el cable ${leadName(terminal)} o ${contactLabel(existing)} para desconectarlo.`)
      : tr(`Choose a free contact for the ${terminal} lead.`, `Elige un contacto libre para el cable ${leadName(terminal)}.`));
    focusSocket?.focus();
  });

  const environment = mountEnvironmentControls(dialog, () => board.environment, (key, value, edit) => {
    const conditions = board.environment;
    const previous = conditions[key];
    if (previous === value) return;
    if (history.peek()?.edit !== edit) {
      history.push({
        label: { lux: tr('light adjustment', 'ajuste de iluminación'), celsius: tr('temperature adjustment', 'ajuste de temperatura'), soilMoisture: tr('soil moisture adjustment', 'ajuste de humedad del suelo') }[key],
        edit,
        revert: () => {
          const current = conditions[key];
          conditions[key] = previous;
          return () => {
            conditions[key] = current;
            return true;
          };
        },
      });
    }
    conditions[key] = value;
    commitCircuit();
  });

  function cancelSupplyLead(): boolean {
    if (!selectedTerminal) return false;
    selectedTerminal = undefined;
    render(toolPrompt());
    return true;
  }

  function connectSupplyContact(terminal: SupplyTerminal, contact: Contact): void {
    const disconnect = board.leads[terminal] === contact;
    if (!changeLead(terminal, disconnect ? undefined : contact)) {
      render(tr('Choose a free contact for the supply lead.', 'Elige un contacto libre para el cable de la fuente.'));
      return;
    }
    selectedTerminal = undefined;
    selectedTarget = undefined;
    const cue = disconnect ? 'remove' : (board.leads.positive && board.leads.negative ? 'leadsReady' : 'lead');
    commitCircuit(disconnect ? tr(`Disconnected the ${terminal} lead.`, `Se desconectó el cable ${leadName(terminal)}.`) : tr(`Connected the ${terminal} lead to ${contactLabel(contact)}.`, `Se conectó el cable ${leadName(terminal)} a ${contactLabel(contact)}.`), cue);
  }

  function changeLead(terminal: SupplyTerminal, contact?: Contact): boolean {
    const previous = board.leads[terminal];
    if (previous === contact || !board.connectLead(terminal, contact)) return false;
    const action = contact ? (previous ? 'moving' : 'connecting') : 'disconnecting';
    history.push({
      label: tr(`${action} the ${terminal} lead`, `${action === 'moving' ? 'mover' : action === 'connecting' ? 'conectar' : 'desconectar'} el cable ${leadName(terminal)}`),
      wiring: true,
      revert: () => board.connectLead(terminal, previous) && (() => board.connectLead(terminal, contact)),
    });
    return true;
  }

  function targetAt(contact: Contact): RemovalTarget | undefined {
    const part = board.partAt(contact);
    if (part) return { part };
    const terminal = board.terminalAt(contact);
    return terminal ? { terminal, contact } : undefined;
  }

  function moveAt(contact: Contact): TerminalMove | undefined {
    const part = board.partAt(contact);
    if (part && !isDip8(part)) return { part, terminal: partContacts(part).indexOf(contact) as TerminalIndex };
  }

  function startTerminalMove(move: TerminalMove): void {
    contactTooltip.dismiss();
    first = second = undefined;
    picked.length = 0;
    selectedTerminal = undefined;
    selectedTarget = { part: move.part };
    terminalMove = move;
    const source = partContacts(move.part)[move.terminal];
    render(tr(`Moving the terminal at ${contactLabel(source!)}. Choose a free contact or press Escape to cancel.`, `Estás moviendo el terminal de ${contactLabel(source!)}. Elige un contacto libre o presiona Escape para cancelar.`));
  }

  function finishTerminalMove(move: TerminalMove, destination?: Contact, keepPending = false): void {
    const { part, terminal } = move;
    const source = partContacts(part)[terminal]!;
    if (!destination || destination === source) {
      terminalMove = undefined;
      render(tr(`The terminal stayed at ${contactLabel(source)}.`, `El terminal quedó en ${contactLabel(source)}.`));
      return;
    }
    const replacement = withTerminal(part, terminal, destination);
    const issue = board.placementIssue(replacement, part);
    if (issue || !board.replacePart(part, replacement)) {
      if (!keepPending) terminalMove = undefined;
      if (issue === 'occupied') render(tr(`${contactLabel(destination)} is occupied. Choose a free contact.`, `${contactLabel(destination)} está ocupado. Elige un contacto libre.`));
      else if (issue === 'same-contact') render(tr('Choose a different contact from the fixed terminal.', 'Elige un contacto distinto al del terminal fijo.'));
      else render(tr(`${contactLabel(destination)} is outside the reach of this terminal.`, `Este terminal no alcanza ${contactLabel(destination)}.`));
      return;
    }
    terminalMove = undefined;
    selectedTarget = { part: replacement };
    history.push({
      label: tr(`moving the terminal from ${contactLabel(source)} to ${contactLabel(destination)}`, `mover el terminal de ${contactLabel(source)} a ${contactLabel(destination)}`),
      revert: () => board.replacePart(replacement, part) && (() => board.replacePart(part, replacement)),
    });
    commitCircuit(tr(`Moved the ${itemLabel(part)} terminal from ${contactLabel(source)} to ${contactLabel(destination)}.`, `Terminal de ${itemLabel(part)} movido de ${contactLabel(source)} a ${contactLabel(destination)}.`),
      placementCues[part.kind] ?? 'seatPart');
    for (const [button, contact] of contactsByButton) {
      if (contact !== destination) continue;
      button.focus({ preventScroll: true });
      break;
    }
  }

  function selectTarget(target: RemovalTarget | undefined): void {
    clearSelection();
    selectedTarget = target;
    if (!target) {
      render(selecting ? selectionPrompt : toolPrompt());
      return;
    }
    const description = 'part' in target ? describePart(target.part)
      : tr(`The ${target.terminal} supply lead is connected to ${contactLabel(target.contact)}.`, `El cable ${leadName(target.terminal)} de la fuente está conectado a ${contactLabel(target.contact)}.`);
    const actions = 'part' in target && isDip8(target.part) ? tr('Select Delete to remove the package.', 'Elige Quitar para retirar el integrado.')
      : 'part' in target ? tr('Drag a terminal or press M on a focused terminal. Select Delete to remove it.', 'Arrastra un terminal o enfócalo y presiona M. Elige Quitar para retirar la pieza.')
      : tr('Select Delete to disconnect it.', 'Elige Quitar para desconectarlo.');
    render(`${description} ${actions}`);
  }

  function clearSelection(): void {
    terminalDrag.cancel();
    terminalMove = undefined;
    first = second = undefined;
    picked.length = 0;
    selectedTarget = undefined;
    selectedTerminal = undefined;
  }

  function removeTarget(target: RemovalTarget): void {
    const active = document.activeElement;
    const restoreFocus = active === deleteButton || (active instanceof HTMLButtonElement &&
      'part' in target && pushbuttons.partFor(active) === target.part);
    const focusContact = 'part' in target ? partContacts(target.part)[0] : target.contact;
    let message: string;
    if ('part' in target) {
      const { part } = target;
      const index = board.parts.indexOf(part);
      if (!board.removePart(part)) return;
      const name = itemLabel(part);
      history.push({ label: tr(`removing the ${name}`, `quitar ${name}`), revert: () => board.insertPart(part, index) && (() => board.removePart(part)) });
      message = tr(`Removed the ${name}.`, `Se retiró la pieza ${name}.`);
    } else {
      if (board.leads[target.terminal] !== target.contact || !changeLead(target.terminal)) return;
      message = tr(`Disconnected the ${target.terminal} lead.`, `Se desconectó el cable ${leadName(target.terminal)}.`);
    }
    clearSelection();
    commitCircuit(tr(`${message} Use Undo to restore it.`, `${message} Usa Deshacer para restaurarlo.`), 'remove');
    if (restoreFocus) {
      for (const [button, contact] of contactsByButton) {
        if (contact !== focusContact) continue;
        button.focus({ preventScroll: true });
        break;
      }
    }
  }

  // Reapply closures produced by `revert`, keyed by the entry they redo.
  const reapply = new WeakMap<UndoAction, () => boolean>();

  function undoLastChange(): void {
    const last = history.peek();
    if (!last) return;
    const focusWasUndo = document.activeElement === undo;
    if ('previous' in last) {
      last.after = { ...last.target };
      Object.assign(last.target, last.previous);
      supply.syncInputs();
    } else {
      const forward = last.revert();
      if (!forward) {
        render(tr('Undo could not restore this change. Check the affected contacts.', 'No se pudo deshacer este cambio. Revisa los contactos afectados.'));
        onRecoverableError?.('undo');
        return;
      }
      reapply.set(last, forward);
    }
    history.undo();
    clearSelection();
    commitCircuit(tr(`Undid ${last.label}.`, `Se deshizo la acción «${last.label}».`), 'undo');
    if (undo.disabled && focusWasUndo) select.focus({ preventScroll: true });
  }

  function redoLastChange(): void {
    const next = history.peekRedo();
    if (!next) return;
    const focusWasRedo = document.activeElement === redo;
    if ('previous' in next) {
      if (next.after) Object.assign(next.target, next.after);
      supply.syncInputs();
    } else if (!reapply.get(next)?.()) {
      render(tr('Redo could not apply this change. Check the affected contacts.', 'No se pudo rehacer este cambio. Revisa los contactos afectados.'));
      return;
    }
    history.redo();
    clearSelection();
    commitCircuit(tr(`Redid ${next.label}.`, `Se rehízo la acción «${next.label}».`), 'undo');
    if (redo.disabled && focusWasRedo) undo.focus({ preventScroll: true });
  }

  function placementPrompt(item: PlaceableItem): string {
    if (isDip8(item)) return tr('Choose a highlighted pin 1 on row E or F to place the DIP-8 across the center gap.', 'Elige un contacto resaltado en la fila E o F para colocar el pin 1 del DIP-8 y cruzar la ranura central.');
    const role = terminalRoles(item)[0];
    return tr(`Choose a free contact for the ${role} of the ${itemLabel(item)}.`, `${itemLabel(item)} · Elige un contacto libre para ${role}.`);
  }

  function describeReading(contact: Contact): string {
    if (!power.converged) return tr('No stable DC reading.', 'Sin lectura estable de CC.');
    const voltage = power.nodeVoltages.get(contact.strip);
    let message = voltage === undefined || power.nodeReferences.get(contact.strip) !== 'supply'
      ? tr(`${contactLabel(contact)} has no supply reference. Use V⎓ to measure across a floating circuit.`, `${contactLabel(contact)} no comparte referencia con la fuente. Usa V⎓ para medir en un circuito flotante.`)
      : tr(`${contactLabel(contact)} is ${voltage.toFixed(3)} V relative to the negative output.`, `${contactLabel(contact)} está a ${voltage.toFixed(3)} V respecto a la salida negativa.`);
    const part = board.partAt(contact);
    if (part && ('pins' in part || part.kind === 'transistor')) {
      const terminal = partContacts(part).indexOf(contact);
      const current = power.pinCurrents.get(part)?.[terminal] ?? 0;
      message += tr(` ${current.toFixed(3)} mA into the ${terminalRoles(part)[terminal]} of the ${itemLabel(part)}.`, ` ${itemLabel(part)} · ${current.toFixed(3)} mA entran por ${terminalRoles(part)[terminal]}.`);
      if (part.kind === 'motor') message += tr(` Wheel speed ${motorRpm(board.state(part)).toFixed(0)} rpm.`, ` Velocidad de la rueda de ${motorRpm(board.state(part)).toFixed(0)} rpm.`);
      if (part.kind === 'pump') message += tr(` Estimated flow ${pumpFlow(board.state(part)).toFixed(2)} L/min.`, ` Caudal estimado de ${pumpFlow(board.state(part)).toFixed(2)} L/min.`);
      if (part.kind === 'relay') message += tr(` Contact COM–${relayThrow(board.state(part)) === 3 ? 'NO' : 'NC'} is closed.`, ` El contacto COM–${relayThrow(board.state(part)) === 3 ? 'NO' : 'NC'} está cerrado.`);
      if (part.kind === 'soil-sensor') {
        const output = measureVoltage(board, power, part.pins[2], part.pins[1]);
        if (output !== undefined) message += tr(` Analog output ${output.toFixed(3)} V relative to sensor ground.`, ` Salida analógica de ${output.toFixed(3)} V respecto a tierra del sensor.`);
      }
    } else if (part && part.kind !== 'jumper' && part.kind !== 'pushbutton') {
      const current = power.branchCurrents.get(part) ?? 0;
      const [a, b] = partContacts(part);
      const [from, to] = current < 0 ? [b, a] : [a, b];
      message += tr(` ${Math.abs(current).toFixed(3)} mA through the ${itemLabel(part)}`, ` ${itemLabel(part)} · Corriente de ${Math.abs(current).toFixed(3)} mA`);
      if (current !== 0) message += tr(` from ${contactLabel(from)} to ${contactLabel(to)}`, ` de ${contactLabel(from)} a ${contactLabel(to)}`);
      message += '.';
      if (part.kind === 'sensor') message += tr(` Sensor resistance ${formatResistance(sensorResistance(part.sensor, board.environment))}.`, ` Resistencia del sensor de ${formatResistance(sensorResistance(part.sensor, board.environment))}.`);
      if (part.kind === 'capacitor') message += tr(` Capacitor voltage ${board.chargeVoltage(part).toFixed(3)} V.`, ` Voltaje del capacitor de ${board.chargeVoltage(part).toFixed(3)} V.`);
    }
    return message;
  }

  function describeProbePair(red: Contact, black: Contact): string {
    if (tool === 'probe') {
      const result = board.connectedStrips(red).has(black.strip) ? tr('Continuity', 'Continuidad') : tr('No continuity', 'Sin continuidad');
      return tr(`${result} between ${contactLabel(red)} and ${contactLabel(black)}.`, `${result} entre ${contactLabel(red)} y ${contactLabel(black)}.`);
    }
    const difference = measureVoltage(board, power, red, black) ?? 0;
    if (!power.converged) return tr('No stable DC reading.', 'Sin lectura estable de CC.');
    const magnitude = Math.abs(difference).toFixed(3);
    const sign = magnitude === '0.000' ? '' : difference < 0 ? '−' : '+';
    return tr(`${sign}${magnitude} V (red ${contactLabel(red)} − black ${contactLabel(black)} · 10 MΩ).`, `${sign}${magnitude} V (roja en ${contactLabel(red)} − negra en ${contactLabel(black)} · 10 MΩ).`);
  }

  function chooseContact(contact: Contact): void {
    if (selecting) {
      if (terminalMove) finishTerminalMove(terminalMove, contact, true);
      else selectTarget(targetAt(contact));
      return;
    }
    if (selectedTerminal) {
      connectSupplyContact(selectedTerminal, contact);
      return;
    }
    if (tool === 'probe' || tool === 'voltage') {
      if (first && !second) {
        second = contact;
        render();
      } else {
        first = contact;
        second = undefined;
        render(tool === 'voltage'
          ? tr(`Red probe (+) on ${contactLabel(contact)}. Choose a contact for the black probe (−).`, `Punta roja (+) en ${contactLabel(contact)}. Elige un contacto para la punta negra (−).`)
          : tr(`First probe on ${contactLabel(contact)}. Choose the second contact.`, `Primera punta en ${contactLabel(contact)}. Elige el segundo contacto.`));
      }
      return;
    }
    if (tool === 'dc') {
      first = contact;
      render(describeReading(contact));
      return;
    }

    const target = targetAt(contact);
    if (target) {
      selectTarget(target);
      return;
    }
    if (!equipped) {
      selectTarget(undefined);
      return;
    }
    const roles = terminalRoles(equipped);
    const previous = picked.indexOf(contact);
    if (previous >= 0) {
      picked.length = previous;
      render(previous ? tr(`Choose a highlighted contact for the ${roles[previous]}.`, `Elige un contacto resaltado para ${roles[previous]}.`) : placementPrompt(equipped));
      return;
    }
    const pins = isDip8(equipped) ? dipFootprint(contact) : [...picked, contact];
    const role = roles[picked.length];
    if (!pins || !placementFits(equipped, pins, board.layout)) {
      render(isDip8(equipped) ? placementPrompt(equipped) : tr(`Choose a highlighted free contact for the ${role}.`, `Elige un contacto libre resaltado para ${role}.`));
      return;
    }
    if (pins.length < roles.length) {
      picked.push(contact);
      selectedTarget = undefined;
      audio.play('pin');
      render(tr(`${contactLabel(contact)} selected for the ${role}. Choose a ${equipped.kind === 'jumper' ? 'free' : 'highlighted'} contact for the ${roles[picked.length]}.`, `${contactLabel(contact)} seleccionado para ${role}. Elige un contacto ${equipped.kind === 'jumper' ? 'libre' : 'resaltado'} para ${roles[picked.length]}.`));
      return;
    }
    const part = createPart(equipped, pins);
    if (!part || !board.insertPart(part)) {
      render(tr(`Choose a free contact for the ${role}.`, `Elige un contacto libre para ${role}.`));
      return;
    }
    history.push({ label: tr(`placing the ${itemLabel(part)}`, `colocar ${itemLabel(part)}`), revert: () => board.removePart(part) && (() => board.insertPart(part)) });
    onPartPlaced?.(part);
    picked.length = 0;
    commitCircuit(describePart(part, true), placementCues[part.kind] ?? 'seatPart');
  }

  function dipFootprint(anchor: Contact): Contact[] | undefined {
    const pins = dip8Pins(board.layout, anchor);
    if (pins?.every(pin => !board.partAt(pin) && !board.terminalAt(pin))) return pins;
  }

  function adjustPart(position: number, edit?: object): void {
    const part = selectedTarget && 'part' in selectedTarget ? selectedTarget.part : undefined;
    if (!part || !isAdjustable(part)) return;
    const previous = board.position(part);
    if (previous === position) return;
    if (!edit || history.peek()?.edit !== edit) {
      history.push({ label: tr(`adjusting the ${itemLabel(part)}`, `ajustar ${itemLabel(part)}`), edit, revert: () => {
        const current = board.position(part);
        board.setPosition(part, previous);
        return () => {
          board.setPosition(part, current);
          return true;
        };
      } });
    }
    board.setPosition(part, position);
    commitCircuit();
  }

  swap.addEventListener('click', () => {
    const part = selectedTarget && 'part' in selectedTarget ? selectedTarget.part : undefined;
    if (part?.kind === 'switch') adjustPart(board.position(part) === 0 ? 1 : 0);
  });
  let wiperEdit: object | undefined;
  wiper.addEventListener('input', () => adjustPart(Number(wiper.value) / 100, wiperEdit ??= {}));
  wiper.addEventListener('change', () => { wiperEdit = undefined; });

  function toolPrompt(): string {
    switch (tool) {
      case 'probe': return tr('Choose a contact for the first probe.', 'Elige un contacto para la primera punta.');
      case 'voltage': return tr('Choose a contact for the red probe (+), then one for the black probe (−).', 'Elige un contacto para la punta roja (+) y luego uno para la punta negra (−).');
      case 'dc': return tr('Select a contact to read voltage or the connected component’s current.', 'Selecciona un contacto para medir su voltaje o la corriente de la pieza conectada.');
      case 'place': return equipped ? placementPrompt(equipped)
        : tr('Choose a part from the inventory (I).', 'Elige una pieza del inventario (I).');
    }
  }

  function setTool(next: Tool): void {
    tool = next;
    selecting = false;
    clearSelection();
    markedContacts.clear();
    render(toolPrompt());
    onEquipmentChange(equipped);
  }

  probe.addEventListener('click', () => setTool('probe'));
  voltageProbe.addEventListener('click', () => setTool('voltage'));
  dc.addEventListener('click', () => setTool('dc'));
  spectrum.addEventListener('click', () => {
    const enabled = spectrumCanvas.hidden;
    spectrumCanvas.hidden = spectrumReadout.hidden = !enabled;
    spectrum.setAttribute('aria-pressed', String(enabled));
    if (enabled) renderSpectrum(performance.now(), true);
  });
  problemsButton.addEventListener('click', () => showControls('problems'));
  toolsTab.addEventListener('click', () => showControls('tools'));
  adjustmentsTab.addEventListener('click', () => showControls('adjustments'));
  repairTab.addEventListener('click', () => showControls('repair'));
  supplyToggle.addEventListener('click', toggleSupplySettings);
  dialog.querySelector('#workbench-show-controls')!.addEventListener('click', () => {
    showControls('tools');
    toolsTab.focus({ preventScroll: true });
  });
  select.addEventListener('click', () => {
    if (selecting) {
      setTool(tool);
    } else {
      clearSelection();
      selecting = true;
      pushbuttons.releaseAll();
      render(selectionPrompt);
    }
  });
  deleteButton.addEventListener('click', () => {
    if (selectedTarget) removeTarget(selectedTarget);
  });
  undo.addEventListener('click', undoLastChange);
  redo.addEventListener('click', redoLastChange);
  dialog.addEventListener('keydown', event => {
    const source = event.target;
    if (event.defaultPrevented || event.repeat || (source instanceof HTMLElement &&
        (source.closest('#inventory-panel') || source.isContentEditable ||
          source instanceof HTMLInputElement || source instanceof HTMLSelectElement || source instanceof HTMLTextAreaElement))) return;
    const contact = source instanceof HTMLButtonElement ? contactsByButton.get(source) : undefined;
    const key = event.key.toLowerCase();
    if (key === 'p' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      toggleSupplySettings();
    } else if (selecting && contact && key === 'm' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const move = moveAt(contact);
      if (move) {
        event.preventDefault();
        terminalDrag.cancel();
        startTerminalMove(move);
      }
    } else if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'z') {
      event.preventDefault();
      undoLastChange();
    } else if ((event.ctrlKey || event.metaKey) && !event.altKey &&
        ((!event.shiftKey && key === 'y') || (event.shiftKey && key === 'z'))) {
      event.preventDefault();
      redoLastChange();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (terminalMove) return;
      const part = source instanceof HTMLButtonElement ? pushbuttons.partFor(source) : undefined;
      const target = selecting ? selectedTarget : part ? { part } : contact ? targetAt(contact) : selectedTarget;
      if (target) removeTarget(target);
    }
  });
  dialog.addEventListener('cancel', event => {
    if (messagePanel.open) {
      messagePanel.open = false;
      event.preventDefault();
      return;
    }
    if (cancelSupplyLead()) {
      event.preventDefault();
      return;
    }
    if (!selecting) return;
    event.preventDefault();
    if (terminalMove) {
      terminalDrag.cancel();
      terminalMove = undefined;
      render(tr('Terminal move canceled.', 'Se canceló el movimiento del terminal.'));
      return;
    }
    setTool(tool);
  });
  dialog.addEventListener('close', () => {
    pushbuttons.releaseAll();
    updateBuzzerAudio();
    if (!dialog.open) {
      messagePanel.open = false;
      cancelSupplyLead();
    }
    if (!dialog.open && selecting) setTool(tool);
    if (!dialog.open && voltmeter) {
      clearSelection();
      setTool(tool);
    }
  });
  dialog.querySelector<HTMLButtonElement>('#breadboard-close')!.addEventListener('click', () => dialog.close());
  buildBoard();
  updateLedFeedback();
  onCircuitChange(board, power);
  setTool('place');

  function switchBoard(next: { board: Breadboard; settings: SupplySettings; history: BoardHistory }): void {
    pushbuttons.releaseAll();
    clearSelection();
    selecting = false;
    markedContacts.clear();
    ({ board, settings, history } = next);
    meterTime = 0;
    revision++;
    buildBoard();
    supply.syncInputs();
  }

  function renderPickers(): void {
    boardPicker.parentElement!.hidden = Boolean(practice);
    if (practice) return;
    boardPicker.replaceChildren(...bench.boards.map(entry => new Option(benchName(entry), String(entry.id))));
    boardPicker.value = activeBoard ? String(activeBoard.id) : '';
    sourcePicker.replaceChildren(new Option(tr('No linked source', 'Sin fuente vinculada'), ''), ...bench.sources.map(item => {
      const owner = bench.boardFor(item);
      const used = owner && owner !== activeBoard;
      const option = new Option(used ? `${benchName(item)} · ${tr('in use', 'en uso')}` : benchName(item), String(item.id));
      option.disabled = Boolean(used);
      return option;
    }));
    sourcePicker.value = source ? String(source.id) : '';
  }

  function showBoard(entry = bench.activeBoard): void {
    if (practice) return;
    if (activeBoard !== entry) {
      pushbuttons.releaseAll();
      activeBoard = entry;
      if (entry) bench.activate(entry);
      source = bench.sourceFor(entry);
      const edits = (entry && histories.get(entry)) ?? new UndoHistory<UndoAction>();
      if (entry) histories.set(entry, edits);
      switchBoard({ board: entry?.board ?? emptyBoard, settings: source?.settings ?? noSource, history: edits });
      refreshCircuit(toolPrompt(), 'board');
    }
    renderPickers();
  }

  function syncSource(): void {
    source = bench.sourceFor(activeBoard);
    settings = source?.settings ?? noSource;
    supply.syncInputs();
    renderPickers();
  }

  function linkSource(next?: BenchSource): void {
    if (practice || !activeBoard || source === next) return;
    const previous = source;
    const entry = activeBoard;
    const leads = board.leads;
    if (!bench.link(entry, next)) {
      renderPickers();
      render(tr('That source is already linked to another board.', 'Esa fuente ya está vinculada a otra protoboard.'));
      return;
    }
    clearSelection();
    selecting = false;
    syncSource();
    history.push({ label: tr('changing the linked source', 'cambiar la fuente vinculada'), wiring: true, revert: () => {
      if (!bench.link(entry, previous)) return false;
      entry.board.connectLead('positive', leads.positive);
      entry.board.connectLead('negative', leads.negative);
      syncSource();
      return () => {
        if (!bench.link(entry, next)) return false;
        syncSource();
        return true;
      };
    } });
    if (next) showControls('supply');
    commitCircuit(next ? tr(`${benchName(next)} linked. Choose + and −, then a free contact for each lead.`, `${benchName(next)} vinculada. Elige + y − y luego un contacto libre para cada cable.`)
      : tr('Source unlinked and leads removed.', 'Fuente desvinculada y cables retirados.'));
  }

  function focusEquipment(item: InventoryItem): void {
    if (!dialog.open) return;
    if (item.kind === 'supply') focusPowerSupply();
    else focusSocket?.focus({ preventScroll: true });
  }

  function focusPowerSupply(): void {
    audio.play('pickSupply');
    showControls('supply');
    if (practice || source?.item.kind === 'supply') supply.focusVoltage();
    else if (source) dialog.querySelector<HTMLButtonElement>('#supply-positive')!.focus({ preventScroll: true });
    else sourcePicker.focus({ preventScroll: true });
  }

  boardPicker.addEventListener('change', () => showBoard(bench.boards.find(entry => entry.id === Number(boardPicker.value))));
  sourcePicker.addEventListener('change', () => linkSource(bench.sources.find(item => item.id === Number(sourcePicker.value))));
  renderPickers();

  return {
    advanceCircuit,
    focusEquipment,
    updateBuzzerAudio,
    releasePushbuttons: pushbuttons.releaseAll,
    dismissContactTooltip: contactTooltip.dismiss,
    showBoard,
    equipmentStored(owner?: BenchBoard) {
      owner && histories.get(owner)?.removeWhere(entry => entry.wiring === true);
      if (activeBoard !== bench.activeBoard) showBoard(bench.activeBoard);
      else if (owner && owner === activeBoard) {
        clearSelection();
        controls = 'tools';
        syncSource();
        refreshCircuit();
      } else renderPickers();
    },
    get activeBoard() { return activeBoard; },
    focusSource(item: BenchSource) {
      if (source === item) focusPowerSupply();
      else {
        sourcePicker.focus({ preventScroll: true });
        render(tr(`Select ${benchName(item)} to link it to this board.`, `Selecciona ${benchName(item)} para vincularla a esta protoboard.`));
      }
    },
    get layout() { return board.layout; },
    get circuit() { return { board, power }; },
    get atRepair() { return practice !== undefined; },
    replaceCircuit,
    playCue: (cue: WorkbenchCue) => audio.play(cue),
    // Sets an adjustable part on the active board, for sliders outside the panel.
    setPartPosition(kind: AdjustablePart['kind'], position: number): boolean {
      const part = board.parts.find((candidate): candidate is AdjustablePart => candidate.kind === kind);
      if (!part) return false;
      board.setPosition(part, Math.min(1, Math.max(0, position)));
      commitCircuit();
      return true;
    },
    get settings(): Readonly<SupplySettings> { return settings; },
    get sourceKind() { return source?.item.kind; },
    enterRepair(circuit: BoardCircuitInput) {
      if (practice) return;
      practice = { board, settings, history, equipped, controls };
      let edits = repairHistories.get(circuit);
      if (!edits) repairHistories.set(circuit, edits = new UndoHistory<UndoAction>());
      switchBoard({ ...circuit, history: edits });
      source = undefined;
      renderPickers();
      controls = 'repair';
      refreshCircuit();
      setTool('place');
    },
    leaveRepair() {
      if (!practice) return;
      switchBoard(practice);
      equipped = practice.equipped;
      controls = practice.controls;
      practice = undefined;
      syncSource();
      refreshCircuit();
      setTool('place');
    },
    isEquipped(item: InventoryItem) {
      return equipped !== undefined && itemKey(item) === itemKey(equipped);
    },
    equip(item: InventoryItem) {
      if (item.kind === 'breadboard') return;
      if (item.kind === 'supply') {
        focusPowerSupply();
        return;
      }
      equipped = item;
      setTool('place');
      audio.play(pickupCues[item.kind] ?? 'pickPart');
      focusEquipment(item);
    },
    clearHand() {
      if (!equipped) return;
      equipped = undefined;
      if (tool === 'place' && !selecting && !selectedTerminal) setTool('place');
      else {
        render();
        onEquipmentChange(equipped);
      }
    },
    focusPowerSupply,
  };
}
