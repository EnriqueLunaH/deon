import { Breadboard, breadboardFace, contactRows, ledFits, partContacts, type BoardPart, type Contact, type SupplyTerminal } from './breadboard';
import { createFaceCanvas, drawBreadboardParts } from './breadboard-face';
import { partColors, partNames, type PartInventory, type PartKind } from './inventory';
import { defaultSupplySettings, readSupply, type SupplyReadback } from './power-supply';
import { mountSupplyControls, supplyTerminals } from './supply-panel';

type Tool = PartKind | 'probe' | 'supply';

function describePart(part: BoardPart, placed = false): string {
  const name = `${partColors[part.color].name} ${partNames[part.kind]}${placed ? ' placed' : ''}`;
  return part.kind === 'led'
    ? `${name} with anode at ${part.anode.label} and cathode at ${part.cathode.label}.`
    : `${name} between ${part.from.label} and ${part.to.label}.`;
}

export function mountBreadboardPanel(dialog: HTMLDialogElement, face: HTMLCanvasElement,
  inventory: PartInventory, onCircuitChange: (board: Breadboard, power: SupplyReadback, setVoltage: number) => void) {
  const board = new Breadboard();
  const settings = { ...defaultSupplySettings };
  let power = readSupply(board, settings);
  let selectedTerminal: SupplyTerminal | undefined;
  const socketGrid = dialog.querySelector<HTMLElement>('#breadboard-contacts')!;
  const tools: Record<Tool, HTMLButtonElement> = {
    jumper: dialog.querySelector<HTMLButtonElement>('#breadboard-wire')!,
    led: dialog.querySelector<HTMLButtonElement>('#breadboard-led')!,
    probe: dialog.querySelector<HTMLButtonElement>('#breadboard-probe')!,
    supply: dialog.querySelector<HTMLButtonElement>('#breadboard-supply')!,
  };
  const hotbar = dialog.querySelector<HTMLElement>('#breadboard-hotbar')!;
  const remove = dialog.querySelector<HTMLButtonElement>('#breadboard-remove')!;
  const status = dialog.querySelector<HTMLElement>('#breadboard-status')!;
  const partsCanvas = createFaceCanvas();
  const partsContext = partsCanvas.getContext('2d')!;
  socketGrid.append(face, partsCanvas);

  let tool: Tool = 'jumper';
  let first: Contact | undefined;
  let second: Contact | undefined;
  let selectedPart: BoardPart | undefined;
  let focusSocket: HTMLButtonElement | undefined;

  const sockets = contactRows.map((row, y) => row.map((contact, x) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'breadboard-contact';
    button.style.left = `${100 * contact.x / breadboardFace.width}%`;
    button.style.top = `${100 * contact.y / breadboardFace.height}%`;
    button.title = contact.label;
    button.tabIndex = -1;
    button.addEventListener('click', () => chooseContact(contact));
    button.addEventListener('focus', () => {
      if (focusSocket) focusSocket.tabIndex = -1;
      focusSocket = button;
      button.tabIndex = 0;
    });
    button.addEventListener('keydown', event => navigate(event, x, y, contact));
    socketGrid.append(button);
    return { button, contact };
  }));
  focusSocket = sockets[0][0].button;
  focusSocket.tabIndex = 0;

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
    const occupied = new Map<Contact, string>();
    for (const part of board.parts) {
      const [start, end] = partContacts(part);
      const name = `${partColors[part.color].name} ${partNames[part.kind]}`;
      occupied.set(start, part.kind === 'led' ? `${name} anode` : name);
      occupied.set(end, part.kind === 'led' ? `${name} cathode` : name);
    }
    for (const terminal of supplyTerminals) {
      const lead = board.leads[terminal];
      if (lead) occupied.set(lead, `${terminal} supply lead`);
    }
    const selectedContacts: readonly Contact[] = selectedPart ? partContacts(selectedPart) : [];
    for (const row of sockets) {
      for (const { button, contact } of row) {
        const selected = contact === first || contact === second || selectedContacts.includes(contact);
        const installed = occupied.get(contact);
        button.classList.toggle('is-connected', connected?.has(contact.strip) ?? false);
        button.classList.toggle('is-cathode-option', tool === 'led' && !!first && !installed && ledFits(first, contact));
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-label', installed ? `${contact.label}, ${installed}` : contact.label);
      }
    }
    partsContext.clearRect(0, 0, partsCanvas.width, partsCanvas.height);
    drawBreadboardParts(partsContext, board, power, selectedPart);
    if (selectedPart) remove.textContent = `Remove ${partNames[selectedPart.kind]}`;
    remove.hidden = selectedPart === undefined;
    supply.render(power, board.leads, selectedTerminal);
    if (message !== undefined) status.textContent = message;
  }

  function refreshCircuit(message?: string): void {
    power = readSupply(board, settings);
    onCircuitChange(board, power, settings.voltage);
    render(message);
  }

  const supply = mountSupplyControls(dialog, settings, () => refreshCircuit(), terminal => {
    selectedTerminal = selectedTerminal === terminal ? undefined : terminal;
    if (!selectedTerminal) {
      render('Select an output lead to connect it.');
    } else {
      const existing = board.leads[terminal];
      render(existing
        ? `Choose a free contact for the ${terminal} lead, or ${existing.label} to disconnect it.`
        : `Choose a free contact for the ${terminal} lead.`);
    }
  });

  function connectSupplyContact(contact: Contact): void {
    if (!selectedTerminal) {
      render('Select an output lead first.');
      return;
    }
    const terminal = selectedTerminal;
    const disconnect = board.leads[terminal] === contact;
    if (!board.connectLead(terminal, disconnect ? undefined : contact)) {
      render('Choose a free contact for the supply lead.');
      return;
    }
    selectedTerminal = undefined;
    refreshCircuit(disconnect ? `Disconnected the ${terminal} lead.` : `Connected the ${terminal} lead to ${contact.label}.`);
  }

  function placementPrompt(kind: PartKind): string {
    return kind === 'led' ? 'Choose a free contact for the LED anode (+).' : 'Choose the first contact for the jumper.';
  }

  function chooseContact(contact: Contact): void {
    if (tool === 'supply') {
      connectSupplyContact(contact);
      return;
    }
    if (tool === 'probe') {
      if (first && !second) {
        second = contact;
        const result = board.connectedStrips(first).has(contact.strip) ? 'Continuity' : 'No continuity';
        render(`${result} between ${first.label} and ${contact.label}.`);
      } else {
        first = contact;
        second = undefined;
        render(`First probe on ${contact.label}. Choose the second contact.`);
      }
      return;
    }

    const existingPart = board.partAt(contact);
    const color = inventory.selectedColor;
    if (board.terminalAt(contact)) {
      render('A supply lead occupies this contact.');
    } else if (existingPart) {
      first = undefined;
      selectedPart = existingPart;
      render(describePart(existingPart));
    } else if (first === contact) {
      first = undefined;
      render(placementPrompt(tool));
    } else if (!inventory.count(tool, color)) {
      selectedPart = undefined;
      render('This color is out of stock. Choose another color or remove a part.');
    } else if (first) {
      const part: BoardPart = tool === 'led'
        ? { kind: 'led', anode: first, cathode: contact, color }
        : { kind: 'jumper', from: first, to: contact, color };
      if (!board.insertPart(part)) {
        render('Choose a highlighted contact for the LED cathode (−).');
        return;
      }
      inventory.take(tool, color);
      first = undefined;
      refreshCircuit(describePart(part, true));
    } else {
      first = contact;
      selectedPart = undefined;
      render(tool === 'led'
        ? `Anode (+) at ${contact.label}. Choose a highlighted contact for the cathode (−).`
        : `First end on ${contact.label}. Choose another free contact.`);
    }
  }

  function setTool(next: Tool): void {
    tool = next;
    first = second = undefined;
    selectedPart = undefined;
    selectedTerminal = undefined;
    for (const [kind, button] of Object.entries(tools)) {
      button.setAttribute('aria-pressed', String(kind === tool));
    }
    hotbar.hidden = tool === 'supply';
    supply.show(tool === 'supply');
    if (tool === 'supply') render('Select an output lead to connect it.');
    else if (tool === 'probe') render('Choose a contact for the first probe.');
    else {
      inventory.selectKind(tool);
      render(placementPrompt(tool));
    }
  }

  tools.jumper.addEventListener('click', () => setTool('jumper'));
  tools.led.addEventListener('click', () => setTool('led'));
  tools.probe.addEventListener('click', () => setTool('probe'));
  tools.supply.addEventListener('click', () => setTool('supply'));
  remove.addEventListener('click', () => {
    if (!selectedPart || !board.removePart(selectedPart)) return;
    inventory.restore(selectedPart.kind, selectedPart.color);
    const name = selectedPart.kind === 'led' ? 'LED' : 'Jumper';
    selectedPart = undefined;
    refreshCircuit(`${name} removed. Choose a contact to place another part.`);
    focusSocket?.focus({ preventScroll: true });
  });
  dialog.querySelector<HTMLButtonElement>('#breadboard-close')!.addEventListener('click', () => dialog.close());
  onCircuitChange(board, power, settings.voltage);
  setTool('jumper');
  return {
    focusPowerSupply() {
      setTool('supply');
      supply.focusVoltage();
    },
  };
}
