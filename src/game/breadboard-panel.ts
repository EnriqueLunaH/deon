import { breadboardIds, breadboardLayouts, createPart, dip8Pins, isAdjustable, isDip8, partContacts, partFits, placementFits, terminalRoles, withTerminal, type BoardPart, type Breadboard, type BreadboardId, type Contact, type Led, type SupplyTerminal, type TerminalIndex } from './breadboard';
import { createFaceCanvas, drawBreadboardFace, drawBreadboardParts, pickBreadboardPart } from './breadboard-face';
import { mountContactTooltip } from './contact-tooltip';
import { activeBuzzerHz, formatResistance, motorRpm, pumpFlow, relayThrow, sensorResistance } from './component-models';
import { mountEnvironmentControls } from './environment-panel';
import { itemKey, itemLabel, type InventoryItem, type PlaceableItem, type WorkbenchTool } from './inventory';
import { advanceSupply, measureVoltage, readSupply, type SupplyReadback, type SupplySettings } from './power-supply';
import { mountProblemsPanel } from './problems-panel';
import { mountPushbuttonControls } from './pushbutton-controls';
import { mountSupplyControls, supplyTerminals } from './supply-panel';
import { mountTerminalDrag, type TerminalMove } from './terminal-drag';
import { mountWorkbenchAudio, type WorkbenchCue } from './workbench-audio';
import { loadActiveBreadboard, loadWorkbench, saveActiveBreadboard, saveWorkbench } from './workbench-save';

type Tool = WorkbenchTool['kind'] | 'probe' | 'voltage' | 'dc' | 'problems';
type Socket = { button: HTMLButtonElement; contact: Contact };
type RemovalTarget = { part: BoardPart } | { terminal: SupplyTerminal; contact: Contact };
type UndoAction =
  | { label: string; revert: () => boolean; edit?: object }
  | { label: string; previous: SupplySettings; edit?: object };

const settingLabels: Record<keyof SupplySettings, string> = {
  enabled: 'output change',
  voltage: 'voltage adjustment',
  currentLimit: 'current limit adjustment',
};
const selectionPrompt = 'Drag a terminal to move it, or select a component and choose Delete.';
const pickupCues: Partial<Record<WorkbenchTool['kind'], WorkbenchCue>> = {
  led: 'pickLed', jumper: 'pickJumper', supply: 'pickSupply',
};
const placementCues: Partial<Record<PlaceableItem['kind'], WorkbenchCue>> = {
  led: 'seatLed', jumper: 'seatJumper',
};

function describePart(part: BoardPart, placed = false): string {
  const name = `${itemLabel(part)}${placed ? ' placed' : ''}`;
  const terminals = partContacts(part);
  const roles = terminalRoles(part);
  return roles[0] === 'first terminal'
    ? `${name} between ${terminals[0].label} and ${terminals[1].label}.`
    : `${name} · ${terminals.map((contact, index) => `${roles[index]} at ${contact.label}`).join(' · ')}.`;
}

export function mountBreadboardPanel(dialog: HTMLDialogElement, face: HTMLCanvasElement,
  onCircuitChange: (board: Breadboard, power: SupplyReadback, setVoltage: number) => void,
  onEquipmentChange: () => void) {
  const workbenches = new Map(breadboardIds.map(id => {
    const workbench = loadWorkbench(breadboardLayouts[id]);
    return [id, { ...workbench, history: [] as UndoAction[] }];
  }));
  let { board, settings, history } = workbenches.get(loadActiveBreadboard())!;
  let power = readSupply(board, settings);
  let litBoard: Breadboard | undefined;
  let litLeds = new Set<Led>();
  let lastCircuitTime = performance.now();
  let meterTime = 0;
  let transientStep = 1e-6;
  let circuitSeconds = 0;
  const piezo = new Map<BoardPart, { extreme: number; direction: number; edge?: number; rising?: number; falling?: number; hz: number }>();
  let revision = 0;
  let selectedTerminal: SupplyTerminal | undefined;
  const socketGrid = dialog.querySelector<HTMLElement>('#breadboard-contacts')!;
  const viewport = socketGrid.parentElement!;
  const title = dialog.querySelector<HTMLElement>('#breadboard-title')!;
  const probe = dialog.querySelector<HTMLButtonElement>('#breadboard-probe')!;
  const voltageProbe = dialog.querySelector<HTMLButtonElement>('#breadboard-voltage')!;
  const dc = dialog.querySelector<HTMLButtonElement>('#breadboard-dc')!;
  const problemsButton = dialog.querySelector<HTMLButtonElement>('#breadboard-problems')!;
  const select = dialog.querySelector<HTMLButtonElement>('#breadboard-select')!;
  const deleteButton = dialog.querySelector<HTMLButtonElement>('#breadboard-delete')!;
  const undo = dialog.querySelector<HTMLButtonElement>('#breadboard-undo')!;
  const audio = mountWorkbenchAudio(dialog.querySelector<HTMLButtonElement>('#breadboard-sound')!);
  const partControl = dialog.querySelector<HTMLElement>('#part-control')!;
  const swap = partControl.querySelector<HTMLButtonElement>('button')!;
  const wiper = partControl.querySelector<HTMLInputElement>('input')!;
  const wiperValue = partControl.querySelector<HTMLOutputElement>('output')!;
  const status = dialog.querySelector<HTMLElement>('#breadboard-status')!;
  const partsCanvas = createFaceCanvas();
  const partsContext = partsCanvas.getContext('2d')!;
  socketGrid.append(face, partsCanvas);

  let tool: Tool = 'jumper';
  let equipped: WorkbenchTool = { kind: 'jumper', color: 'red' };
  let selecting = false;
  let markedContacts = new Set<Contact>();
  let first: Contact | undefined;
  let second: Contact | undefined;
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
    const [name, railPosition] = contact.label.split(', ');
    const [rows, column] = contact.strip.split('-');
    const detail = railPosition ? railPosition.replace(/^contact/, 'Contact')
      : `Strip ${rows[0]}${column}–${rows[rows.length - 1]}${column}`;
    return { name, detail, occupant: occupied.get(contact) };
  }, () => terminalMove !== undefined);

  function buildBoard(): void {
    contactTooltip.dismiss();
    const { id, face: { width, height }, contactRows } = board.layout;
    title.textContent = `${id}-point breadboard`;
    socketGrid.dataset.board = id;
    socketGrid.style.setProperty('--board-width', `${width}px`);
    socketGrid.style.setProperty('--board-ratio', `${width} / ${height}`);
    socketGrid.style.setProperty('--contact-width', `${1560 / width}%`);
    socketGrid.style.setProperty('--contact-height', `${1560 / height}%`);
    socketGrid.style.setProperty('--actuator-width', `${2800 / width}%`);
    face.width = partsCanvas.width = width;
    face.height = partsCanvas.height = height;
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
    viewport.scrollLeft = 0;
  }

  const problems = mountProblemsPanel(dialog, contacts => {
    markedContacts = new Set(contacts);
    render(contacts.length ? 'Highlighted the contacts for this check.' : '');
    for (const [button, contact] of contactsByButton) {
      if (contact !== contacts[0]) continue;
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      break;
    }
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
    const connected = tool === 'probe' && first ? board.connectedStrips(first) : undefined;
    occupied.clear();
    const resistorTerminals = new Set<Contact>();
    for (const part of board.parts) {
      const roles = terminalRoles(part);
      const name = itemLabel(part);
      partContacts(part).forEach((contact, index) => {
        occupied.set(contact, roles[0] === 'first terminal' ? name : `${name} ${roles[index]}`);
        if (part.kind === 'resistor') resistorTerminals.add(contact);
      });
    }
    for (const terminal of supplyTerminals) {
      const lead = board.leads[terminal];
      if (lead) occupied.set(lead, `${terminal} supply lead`);
    }
    const selectedPart = selectedTarget && 'part' in selectedTarget ? selectedTarget.part : undefined;
    const selectedContacts: readonly Contact[] = selectedPart ? partContacts(selectedPart)
      : selectedTarget && 'contact' in selectedTarget ? [selectedTarget.contact] : [];
    const movingContact = terminalMove ? partContacts(terminalMove.part)[terminalMove.terminal] : undefined;
    for (const row of sockets) {
      for (const { button, contact } of row) {
        const selected = contact === first || contact === second || picked.includes(contact) || selectedContacts.includes(contact);
        const installed = occupied.get(contact);
        button.classList.toggle('is-connected', connected?.has(contact.strip) ?? false);
        const available = !installed && !selecting && tool === equipped.kind && equipped.kind !== 'supply' && (isDip8(equipped)
          ? Boolean(dipFootprint(contact))
          : picked.length > 0 && equipped.kind !== 'jumper' && placementFits(equipped, [...picked, contact], board.layout));
        const moveAvailable = terminalMove && !installed && terminalMove.part.kind !== 'jumper' &&
          partFits(withTerminal(terminalMove.part, terminalMove.terminal, contact), board.layout);
        button.classList.toggle('is-terminal-option', Boolean(available || moveAvailable));
        button.classList.toggle('is-moving-terminal', contact === movingContact);
        button.classList.toggle('is-selected', selected);
        button.classList.toggle('is-resistor-terminal', resistorTerminals.has(contact));
        button.classList.toggle('is-diagnostic-contact', tool === 'problems' && !selecting && markedContacts.has(contact));
        button.classList.toggle('is-red-probe', tool === 'voltage' && contact === first);
        button.classList.toggle('is-black-probe', tool === 'voltage' && contact === second);
        button.classList.toggle('is-selectable', selecting && !!installed);
        const movable = selecting && !!installed && !isDip8(board.partAt(contact)) && !board.terminalAt(contact);
        button.classList.toggle('is-movable-terminal', movable);
        if (movable) button.setAttribute('aria-keyshortcuts', 'M');
        else button.removeAttribute('aria-keyshortcuts');
        if (selecting && installed) button.setAttribute('aria-pressed', String(selected));
        else button.removeAttribute('aria-pressed');
        button.setAttribute('aria-label', installed ? `${contact.label}, ${installed}` : contact.label);
      }
    }
    contactTooltip.refresh();
    pushbuttons.render(board, selectedPart?.kind === 'pushbutton' ? selectedPart : undefined);
    socketGrid.classList.toggle('is-selecting', selecting);
    probe.setAttribute('aria-pressed', String(!selecting && tool === 'probe'));
    voltageProbe.setAttribute('aria-pressed', String(!selecting && tool === 'voltage'));
    dc.setAttribute('aria-pressed', String(!selecting && tool === 'dc'));
    const showProblems = tool === 'problems' && !selecting;
    problemsButton.setAttribute('aria-pressed', String(showProblems));
    problems.show(showProblems);
    if (showProblems) problems.render(board, settings, power, revision);
    select.setAttribute('aria-pressed', String(selecting));
    partControl.hidden = !selectedPart || !isAdjustable(selectedPart) || terminalMove !== undefined;
    swap.hidden = selectedPart?.kind !== 'switch';
    wiper.parentElement!.hidden = selectedPart?.kind !== 'potentiometer';
    if (selectedPart?.kind === 'switch') swap.textContent = `Switch position ${board.position(selectedPart) + 1}`;
    if (selectedPart?.kind === 'potentiometer') {
      wiper.value = wiperValue.value = String(Math.round(board.position(selectedPart) * 100));
      wiperValue.textContent = `${wiper.value}%`;
    }
    deleteButton.disabled = !selectedTarget || terminalMove !== undefined;
    const deleteLabel = selectedPart ? `Delete ${itemLabel(selectedPart)}`
      : selectedTarget && 'terminal' in selectedTarget ? `Disconnect ${selectedTarget.terminal} lead` : 'Delete';
    deleteButton.setAttribute('aria-label', deleteLabel);
    deleteButton.title = deleteLabel;
    const last = history[history.length - 1];
    undo.disabled = !last;
    const undoLabel = last ? `Undo ${last.label}` : 'Undo';
    undo.setAttribute('aria-label', undoLabel);
    undo.title = `${undoLabel} (Ctrl+Z / Cmd+Z)`;
    environment.render({
      lux: (equipped.kind === 'sensor' && equipped.sensor === 'light') ||
        board.parts.some(part => part.kind === 'sensor' && part.sensor === 'light'),
      celsius: (equipped.kind === 'sensor' && equipped.sensor === 'temperature') ||
        board.parts.some(part => part.kind === 'sensor' && part.sensor === 'temperature'),
      soilMoisture: equipped.kind === 'soil-sensor' || board.parts.some(part => part.kind === 'soil-sensor'),
    });
    renderReadback(message);
  }

  function renderReadback(message?: string, meter = true): void {
    const selectedPart = selectedTarget && 'part' in selectedTarget ? selectedTarget.part : undefined;
    partsContext.clearRect(0, 0, partsCanvas.width, partsCanvas.height);
    drawBreadboardParts(partsContext, board, power, selectedPart);
    supply.render(power, board.leads, selectedTerminal);
    if (message !== undefined) status.textContent = message;
    else if (meter && !selecting && first) {
      const reading = tool === 'dc' ? describeReading(first)
        : second && (tool === 'probe' || tool === 'voltage') ? describeProbePair(first, second) : undefined;
      if (reading !== undefined && reading !== status.textContent) status.textContent = reading;
    }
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

  function refreshCircuit(message?: string, cue?: WorkbenchCue): void {
    lastCircuitTime = performance.now();
    transientStep = 1e-6;
    power = readSupply(board, settings);
    piezo.clear();
    if (cue) audio.play(cue);
    updateBuzzerAudio();
    updateLedFeedback(cue ? 0.12 : 0);
    onCircuitChange(board, power, settings.voltage);
    render(message);
  }

  function advanceCircuit(time: number): void {
    const simulationTime = (time - lastCircuitTime) / 1000;
    if (simulationTime < 1 / 30) return;
    lastCircuitTime = time;
    if (!power.transientActive) {
      if (dialog.open && board.parts.some(part => part.kind === 'motor' && Math.abs(motorRpm(board.state(part))) >= 1)) {
        renderReadback(undefined, false);
      }
      return;
    }
    const previousMode = power.mode;
    const result = advanceSupply(board, settings, power, Math.min(0.1, simulationTime), transientStep, trackBuzzerSignal, 12);
    transientStep = result.suggestedStep;
    power = result.power;
    updateBuzzerAudio();
    updateLedFeedback();
    meterTime += simulationTime;
    onCircuitChange(board, power, settings.voltage);
    if (!dialog.open) return;
    const updateMeter = meterTime >= 0.1 || !power.transientActive;
    if (updateMeter) meterTime = 0;
    renderReadback(undefined, updateMeter);
    if (tool === 'problems' && !selecting && (power.mode !== previousMode || !power.transientActive)) {
      problems.render(board, settings, power, revision);
    }
  }

  function commitCircuit(message?: string, cue?: WorkbenchCue): void {
    revision++;
    markedContacts.clear();
    if (!saveWorkbench(board, settings)) {
      const warning = 'This browser could not save the circuit.';
      message = message ? `${message} ${warning}` : warning;
    }
    refreshCircuit(message, cue);
  }

  const supply = mountSupplyControls(dialog, () => settings, (previous, key, edit) => {
    const last = history[history.length - 1];
    if (edit && last && 'previous' in last && last.edit === edit) {
      if (settings[key] === last.previous[key]) history.pop();
    } else {
      history.push({ label: settingLabels[key], previous, edit });
    }
    const cue = key === 'enabled' ? (settings.enabled ? 'powerOn' : 'powerOff') : undefined;
    commitCircuit(undefined, cue);
  }, terminal => {
    const nextTerminal = selectedTerminal === terminal ? undefined : terminal;
    selecting = false;
    clearSelection();
    selectedTerminal = nextTerminal;
    if (!selectedTerminal) {
      render('Select an output lead to connect it.');
    } else {
      audio.play('pin');
      const existing = board.leads[terminal];
      render(existing
        ? `Choose a free contact for the ${terminal} lead, or ${existing.label} to disconnect it.`
        : `Choose a free contact for the ${terminal} lead.`);
    }
  });

  const environment = mountEnvironmentControls(dialog, () => board.environment, (key, value, edit) => {
    const conditions = board.environment;
    const previous = conditions[key];
    if (previous === value) return;
    if (history[history.length - 1]?.edit !== edit) {
      history.push({
        label: { lux: 'light adjustment', celsius: 'temperature adjustment', soilMoisture: 'soil moisture adjustment' }[key],
        edit,
        revert: () => {
          conditions[key] = previous;
          return true;
        },
      });
    }
    conditions[key] = value;
    commitCircuit();
  });

  function connectSupplyContact(contact: Contact): void {
    if (!selectedTerminal) {
      const terminal = board.terminalAt(contact);
      if (terminal) {
        selectTarget({ terminal, contact });
      } else {
        selectedTarget = undefined;
        render('Select an output lead first.');
      }
      return;
    }
    const terminal = selectedTerminal;
    const disconnect = board.leads[terminal] === contact;
    if (!changeLead(terminal, disconnect ? undefined : contact)) {
      render('Choose a free contact for the supply lead.');
      return;
    }
    selectedTerminal = undefined;
    selectedTarget = undefined;
    const cue = disconnect ? 'remove' : (board.leads.positive && board.leads.negative ? 'leadsReady' : 'lead');
    commitCircuit(disconnect ? `Disconnected the ${terminal} lead.` : `Connected the ${terminal} lead to ${contact.label}.`, cue);
  }

  function changeLead(terminal: SupplyTerminal, contact?: Contact): boolean {
    const previous = board.leads[terminal];
    if (previous === contact || !board.connectLead(terminal, contact)) return false;
    const action = contact ? (previous ? 'moving' : 'connecting') : 'disconnecting';
    history.push({
      label: `${action} the ${terminal} lead`,
      revert: () => board.connectLead(terminal, previous),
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
    render(`Moving the terminal at ${source!.label}. Choose a free contact or press Escape to cancel.`);
  }

  function finishTerminalMove(move: TerminalMove, destination?: Contact, keepPending = false): void {
    const { part, terminal } = move;
    const source = partContacts(part)[terminal]!;
    if (!destination || destination === source) {
      terminalMove = undefined;
      render(`The terminal stayed at ${source.label}.`);
      return;
    }
    const replacement = withTerminal(part, terminal, destination);
    const issue = board.placementIssue(replacement, part);
    if (issue || !board.replacePart(part, replacement)) {
      if (!keepPending) terminalMove = undefined;
      if (issue === 'occupied') render(`${destination.label} is occupied. Choose a free contact.`);
      else if (issue === 'same-contact') render('Choose a different contact from the fixed terminal.');
      else render(`${destination.label} is outside the reach of this terminal.`);
      return;
    }
    terminalMove = undefined;
    selectedTarget = { part: replacement };
    history.push({
      label: `moving the terminal from ${source.label} to ${destination.label}`,
      revert: () => board.replacePart(replacement, part),
    });
    commitCircuit(`Moved the ${itemLabel(part)} terminal from ${source.label} to ${destination.label}.`,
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
      render(selectionPrompt);
      return;
    }
    const description = 'part' in target ? describePart(target.part)
      : `The ${target.terminal} supply lead is connected to ${target.contact.label}.`;
    const actions = 'part' in target && isDip8(target.part) ? 'Select Delete to remove the package.'
      : 'part' in target ? 'Drag a terminal or press M on a focused terminal. Select Delete to remove it.'
      : 'Select Delete to disconnect it.';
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
      history.push({ label: `removing the ${name}`, revert: () => board.insertPart(part, index) });
      message = `Removed the ${name}.`;
    } else {
      if (board.leads[target.terminal] !== target.contact || !changeLead(target.terminal)) return;
      message = `Disconnected the ${target.terminal} lead.`;
    }
    clearSelection();
    commitCircuit(`${message} Use Undo to restore it.`, 'remove');
    if (restoreFocus) {
      for (const [button, contact] of contactsByButton) {
        if (contact !== focusContact) continue;
        button.focus({ preventScroll: true });
        break;
      }
    }
  }

  function undoLastChange(): void {
    const last = history[history.length - 1];
    if (!last) return;
    const focusWasUndo = document.activeElement === undo;
    if ('previous' in last) {
      Object.assign(settings, last.previous);
      supply.syncInputs();
    } else if (!last.revert()) {
      render('Undo could not restore this change. Check the affected contacts.');
      return;
    }
    history.pop();
    clearSelection();
    commitCircuit(`Undid ${last.label}.`, 'undo');
    if (undo.disabled && focusWasUndo) select.focus({ preventScroll: true });
  }

  function placementPrompt(item: PlaceableItem): string {
    if (isDip8(item)) return 'Choose a highlighted pin 1 on row E or F to place the DIP-8 across the center gap.';
    const role = terminalRoles(item)[0];
    return `Choose a free contact for the ${role} of the ${itemLabel(item)}.`;
  }

  function describeReading(contact: Contact): string {
    const voltage = power.nodeVoltages.get(contact.strip);
    let message = voltage === undefined || power.nodeReferences.get(contact.strip) !== 'supply'
      ? `${contact.label} has no supply reference. Use V⎓ to measure across a floating circuit.`
      : `${contact.label} is ${voltage.toFixed(3)} V relative to the negative output.`;
    const part = board.partAt(contact);
    if (part && ('pins' in part || part.kind === 'transistor')) {
      const terminal = partContacts(part).indexOf(contact);
      const current = power.pinCurrents.get(part)?.[terminal] ?? 0;
      message += ` ${current.toFixed(3)} mA into the ${terminalRoles(part)[terminal]} of the ${itemLabel(part)}.`;
      if (part.kind === 'motor') message += ` Wheel speed ${motorRpm(board.state(part)).toFixed(0)} rpm.`;
      if (part.kind === 'pump') message += ` Estimated flow ${pumpFlow(board.state(part)).toFixed(2)} L/min.`;
      if (part.kind === 'relay') message += ` Contact COM–${relayThrow(board.state(part)) === 3 ? 'NO' : 'NC'} is closed.`;
      if (part.kind === 'soil-sensor') {
        const output = measureVoltage(board, power, part.pins[2], part.pins[1]);
        if (output !== undefined) message += ` Analog output ${output.toFixed(3)} V relative to sensor ground.`;
      }
    } else if (part && part.kind !== 'jumper' && part.kind !== 'pushbutton') {
      const current = power.branchCurrents.get(part) ?? 0;
      const [a, b] = partContacts(part);
      const [from, to] = current < 0 ? [b, a] : [a, b];
      message += ` ${Math.abs(current).toFixed(3)} mA through the ${itemLabel(part)}`;
      if (current !== 0) message += ` from ${from.label} to ${to.label}`;
      message += '.';
      if (part.kind === 'sensor') message += ` Sensor resistance ${formatResistance(sensorResistance(part.sensor, board.environment))}.`;
      if (part.kind === 'capacitor') message += ` Capacitor voltage ${board.chargeVoltage(part).toFixed(3)} V.`;
    }
    return message;
  }

  function describeProbePair(red: Contact, black: Contact): string {
    if (tool === 'probe') {
      const result = board.connectedStrips(red).has(black.strip) ? 'Continuity' : 'No continuity';
      return `${result} between ${red.label} and ${black.label}.`;
    }
    const difference = measureVoltage(board, power, red, black);
    if (difference === undefined) {
      return `No DC reading between red ${red.label} and black ${black.label}. The contacts need a shared voltage reference.`;
    }
    const magnitude = Math.abs(difference).toFixed(3);
    const sign = magnitude === '0.000' ? '' : difference < 0 ? '−' : '+';
    return `${sign}${magnitude} V (red ${red.label} − black ${black.label}).`;
  }

  function chooseContact(contact: Contact): void {
    if (selecting) {
      if (terminalMove) finishTerminalMove(terminalMove, contact, true);
      else selectTarget(targetAt(contact));
      return;
    }
    if (tool === 'supply') {
      connectSupplyContact(contact);
      return;
    }
    if (tool === 'problems') return;
    if (tool === 'probe' || tool === 'voltage') {
      if (first && !second) {
        second = contact;
        render();
      } else {
        first = contact;
        second = undefined;
        render(tool === 'voltage'
          ? `Red probe (+) on ${contact.label}. Choose a contact for the black probe (−).`
          : `First probe on ${contact.label}. Choose the second contact.`);
      }
      return;
    }
    if (tool === 'dc') {
      first = contact;
      render(describeReading(contact));
      return;
    }

    if (equipped.kind === 'supply') return;
    const target = targetAt(contact);
    if (target) {
      selectTarget(target);
      return;
    }
    const roles = terminalRoles(equipped);
    const previous = picked.indexOf(contact);
    if (previous >= 0) {
      picked.length = previous;
      render(previous ? `Choose a highlighted contact for the ${roles[previous]}.` : placementPrompt(equipped));
      return;
    }
    const pins = isDip8(equipped) ? dipFootprint(contact) : [...picked, contact];
    const role = roles[picked.length];
    if (!pins || !placementFits(equipped, pins, board.layout)) {
      render(isDip8(equipped) ? placementPrompt(equipped) : `Choose a highlighted free contact for the ${role}.`);
      return;
    }
    if (pins.length < roles.length) {
      picked.push(contact);
      selectedTarget = undefined;
      audio.play('pin');
      render(`${contact.label} selected for the ${role}. Choose a ${tool === 'jumper' ? 'free' : 'highlighted'} contact for the ${roles[picked.length]}.`);
      return;
    }
    const part = createPart(equipped, pins);
    if (!part || !board.insertPart(part)) {
      render(`Choose a free contact for the ${role}.`);
      return;
    }
    history.push({ label: `placing the ${itemLabel(part)}`, revert: () => board.removePart(part) });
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
    if (!edit || history[history.length - 1]?.edit !== edit) {
      history.push({ label: `adjusting the ${itemLabel(part)}`, edit, revert: () => {
        board.setPosition(part, previous);
        return true;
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

  function setTool(next: Tool): void {
    tool = next;
    selecting = false;
    clearSelection();
    markedContacts.clear();
    supply.show(tool === 'supply');
    if (tool === 'supply') render('Select an output lead to connect it.');
    else if (tool === 'probe') render('Choose a contact for the first probe.');
    else if (tool === 'voltage') render('Choose a contact for the red probe (+), then one for the black probe (−).');
    else if (tool === 'dc') render('Select a contact to read voltage or the connected component’s current.');
    else if (tool === 'problems') render('Select a diagnostic to highlight its contacts.');
    else if (equipped.kind !== 'supply') render(placementPrompt(equipped));
    onEquipmentChange();
  }

  probe.addEventListener('click', () => setTool('probe'));
  voltageProbe.addEventListener('click', () => setTool('voltage'));
  dc.addEventListener('click', () => setTool('dc'));
  problemsButton.addEventListener('click', () => setTool(tool === 'problems' ? equipped.kind : 'problems'));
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
  dialog.addEventListener('keydown', event => {
    const source = event.target;
    if (event.defaultPrevented || event.repeat || (source instanceof HTMLElement &&
        (source.closest('#inventory-panel') || source.isContentEditable ||
          source instanceof HTMLInputElement || source instanceof HTMLTextAreaElement))) return;
    const contact = source instanceof HTMLButtonElement ? contactsByButton.get(source) : undefined;
    const key = event.key.toLowerCase();
    if (selecting && contact && key === 'm' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const move = moveAt(contact);
      if (move) {
        event.preventDefault();
        terminalDrag.cancel();
        startTerminalMove(move);
      }
    } else if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'z') {
      event.preventDefault();
      undoLastChange();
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
    if (!selecting) return;
    event.preventDefault();
    if (terminalMove) {
      terminalDrag.cancel();
      terminalMove = undefined;
      render('Terminal move canceled.');
      return;
    }
    setTool(tool);
  });
  dialog.addEventListener('close', () => {
    pushbuttons.releaseAll();
    updateBuzzerAudio();
    if (!dialog.open && selecting) setTool(tool);
  });
  dialog.querySelector<HTMLButtonElement>('#breadboard-close')!.addEventListener('click', () => dialog.close());
  buildBoard();
  updateLedFeedback();
  onCircuitChange(board, power, settings.voltage);
  setTool('jumper');

  function chooseBreadboard(id: BreadboardId): void {
    if (id !== board.layout.id) {
      pushbuttons.releaseAll();
      clearSelection();
      selecting = false;
      markedContacts.clear();
      ({ board, settings, history } = workbenches.get(id)!);
      lastCircuitTime = performance.now();
      meterTime = 0;
      revision++;
      buildBoard();
      supply.syncInputs();
      const saved = saveActiveBreadboard(id);
      refreshCircuit(`The ${id}-point breadboard is on the worktable.${saved ? '' : ' This browser could not save the selection.'}`, 'board');
      onEquipmentChange();
    }
    if (dialog.open) focusSocket?.focus({ preventScroll: true });
  }

  function focusEquipment(item: InventoryItem): void {
    if (!dialog.open) return;
    if (item.kind === 'supply') supply.focusVoltage();
    else focusSocket?.focus({ preventScroll: true });
  }

  return {
    advanceCircuit,
    focusEquipment,
    updateBuzzerAudio,
    releasePushbuttons: pushbuttons.releaseAll,
    dismissContactTooltip: contactTooltip.dismiss,
    isEquipped(item: InventoryItem) {
      if (item.kind === 'breadboard') return board.layout.id === item.model;
      return tool === item.kind && itemKey(item) === itemKey(equipped);
    },
    equip(item: InventoryItem) {
      if (item.kind === 'breadboard') {
        chooseBreadboard(item.model);
        return;
      }
      equipped = item;
      setTool(item.kind);
      audio.play(pickupCues[item.kind] ?? 'pickPart');
      focusEquipment(item);
    },
    focusPowerSupply() {
      equipped = { kind: 'supply' };
      setTool('supply');
      audio.play('pickSupply');
      supply.focusVoltage();
    },
  };
}
