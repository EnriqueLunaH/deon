import { Breadboard, breadboardFace, contactRows, ledFits, partContacts, resistorFits, type BoardPart, type Contact, type SupplyTerminal } from './breadboard';
import { createFaceCanvas, drawBreadboardParts } from './breadboard-face';
import { itemKey, itemLabel, type InventoryItem, type PartInventory, type StockItem } from './inventory';
import { defaultSupplySettings, readSupply, type SupplyReadback } from './power-supply';
import { mountSupplyControls, supplyTerminals } from './supply-panel';

type Tool = InventoryItem['kind'] | 'probe' | 'dc';

function describePart(part: BoardPart, placed = false): string {
  const name = `${itemLabel(part)}${placed ? ' placed' : ''}`;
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
  const probe = dialog.querySelector<HTMLButtonElement>('#breadboard-probe')!;
  const dc = dialog.querySelector<HTMLButtonElement>('#breadboard-dc')!;
  const remove = dialog.querySelector<HTMLButtonElement>('#breadboard-remove')!;
  const status = dialog.querySelector<HTMLElement>('#breadboard-status')!;
  const partsCanvas = createFaceCanvas();
  const partsContext = partsCanvas.getContext('2d')!;
  socketGrid.append(face, partsCanvas);

  let tool: Tool = 'jumper';
  let equipped: InventoryItem = { kind: 'jumper', color: 'red' };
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
    const resistorTerminals = new Set<Contact>();
    for (const part of board.parts) {
      const [start, end] = partContacts(part);
      const name = itemLabel(part);
      occupied.set(start, part.kind === 'led' ? `${name} anode` : name);
      occupied.set(end, part.kind === 'led' ? `${name} cathode` : name);
      if (part.kind === 'resistor') {
        resistorTerminals.add(start);
        resistorTerminals.add(end);
      }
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
        const available = first && !installed && (
          (tool === 'led' && ledFits(first, contact)) || (tool === 'resistor' && resistorFits(first, contact))
        );
        button.classList.toggle('is-terminal-option', Boolean(available));
        button.classList.toggle('is-selected', selected);
        button.classList.toggle('is-resistor-terminal', resistorTerminals.has(contact));
        button.setAttribute('aria-label', installed ? `${contact.label}, ${installed}` : contact.label);
      }
    }
    partsContext.clearRect(0, 0, partsCanvas.width, partsCanvas.height);
    drawBreadboardParts(partsContext, board, power, selectedPart);
    if (selectedPart) remove.textContent = `Remove ${selectedPart.kind === 'led' ? 'LED' : selectedPart.kind}`;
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

  function placementPrompt(item: StockItem): string {
    return item.kind === 'led'
      ? `Choose a free contact for the anode (+) of the ${itemLabel(item)}.`
      : `Choose the first contact for the ${itemLabel(item)}.`;
  }

  function describeReading(contact: Contact): string {
    const voltage = power.nodeVoltages.get(contact.strip);
    let message = voltage === undefined
      ? `${contact.label} has no referenced voltage${power.mode === 'Off' ? ' while the output is off' : ''}.`
      : `${contact.label} is ${voltage.toFixed(3)} V relative to the negative output.`;
    const part = board.partAt(contact);
    if (part && part.kind !== 'jumper') {
      const current = power.branchCurrents.get(part) ?? 0;
      const [a, b] = partContacts(part);
      const [from, to] = current < 0 ? [b, a] : [a, b];
      message += ` ${Math.abs(current).toFixed(3)} mA through the ${itemLabel(part)}`;
      if (current !== 0) message += ` from ${from.label} to ${to.label}`;
      message += '.';
    }
    return message;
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
    if (tool === 'dc') {
      first = contact;
      render(describeReading(contact));
      return;
    }

    if (equipped.kind === 'supply') return;
    const existingPart = board.partAt(contact);
    if (board.terminalAt(contact)) {
      render('A supply lead occupies this contact.');
    } else if (existingPart) {
      first = undefined;
      selectedPart = existingPart;
      render(describePart(existingPart));
    } else if (first === contact) {
      first = undefined;
      render(placementPrompt(equipped));
    } else if (!inventory.count(equipped)) {
      selectedPart = undefined;
      render('This part is out of stock. Choose another item or remove a part.');
    } else if (first) {
      const part: BoardPart = equipped.kind === 'led'
        ? { kind: 'led', color: equipped.color, anode: first, cathode: contact }
        : equipped.kind === 'resistor'
          ? { ...equipped, from: first, to: contact }
          : { kind: 'jumper', color: equipped.color, from: first, to: contact };
      if (!board.insertPart(part)) {
        render('Choose a nearby free contact for the second terminal.');
        return;
      }
      inventory.take(equipped);
      first = undefined;
      refreshCircuit(describePart(part, true));
    } else {
      first = contact;
      selectedPart = undefined;
      render(tool === 'led'
        ? `Anode (+) at ${contact.label}. Choose a highlighted contact for the cathode (−).`
        : `First end on ${contact.label}. Choose another ${tool === 'resistor' ? 'highlighted' : 'free'} contact.`);
    }
  }

  function setTool(next: Tool): void {
    tool = next;
    first = second = undefined;
    selectedPart = undefined;
    selectedTerminal = undefined;
    probe.setAttribute('aria-pressed', String(tool === 'probe'));
    dc.setAttribute('aria-pressed', String(tool === 'dc'));
    supply.show(tool === 'supply');
    if (tool === 'supply') render('Select an output lead to connect it.');
    else if (tool === 'probe') render('Choose a contact for the first probe.');
    else if (tool === 'dc') render('Select a contact for its voltage. Select a resistor or LED terminal for its branch current.');
    else if (equipped.kind !== 'supply') render(placementPrompt(equipped));
  }

  probe.addEventListener('click', () => setTool('probe'));
  dc.addEventListener('click', () => setTool('dc'));
  remove.addEventListener('click', () => {
    if (!selectedPart || !board.removePart(selectedPart)) return;
    inventory.restore(selectedPart);
    const name = itemLabel(selectedPart);
    selectedPart = undefined;
    refreshCircuit(`${name} removed. Choose a contact to place another part.`);
    focusSocket?.focus({ preventScroll: true });
  });
  dialog.querySelector<HTMLButtonElement>('#breadboard-close')!.addEventListener('click', () => dialog.close());
  onCircuitChange(board, power, settings.voltage);
  setTool('jumper');
  return {
    isEquipped(item: InventoryItem) {
      return tool === item.kind && itemKey(item) === itemKey(equipped);
    },
    equip(item: InventoryItem) {
      equipped = item;
      setTool(item.kind);
      if (!dialog.open) return;
      if (item.kind === 'supply') supply.focusVoltage();
      else focusSocket?.focus({ preventScroll: true });
    },
    focusPowerSupply() {
      equipped = { kind: 'supply' };
      setTool('supply');
      supply.focusVoltage();
    },
  };
}
