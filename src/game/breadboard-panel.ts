import { Breadboard, breadboardFace, contactRows, type Contact, type Jumper } from './breadboard';
import { createFaceCanvas, drawJumpers } from './breadboard-face';
import { cableColors, type CableInventory } from './inventory';

export function mountBreadboardPanel(dialog: HTMLDialogElement, face: HTMLCanvasElement,
  inventory: CableInventory, onWiringChange: (wires: readonly Jumper[]) => void): void {
  const board = new Breadboard();
  const socketGrid = dialog.querySelector<HTMLElement>('#breadboard-contacts')!;
  const wireTool = dialog.querySelector<HTMLButtonElement>('#breadboard-wire')!;
  const probeTool = dialog.querySelector<HTMLButtonElement>('#breadboard-probe')!;
  const remove = dialog.querySelector<HTMLButtonElement>('#breadboard-remove')!;
  const status = dialog.querySelector<HTMLElement>('#breadboard-status')!;
  const wireCanvas = createFaceCanvas();
  const wireContext = wireCanvas.getContext('2d')!;
  socketGrid.append(face, wireCanvas);

  let tool: 'wire' | 'probe' = 'wire';
  let first: Contact | undefined;
  let second: Contact | undefined;
  let selectedWire: Jumper | undefined;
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

  function render(message: string): void {
    const connected = tool === 'probe' && first ? board.connectedStrips(first) : undefined;
    const occupied = new Set(board.jumpers.flatMap(wire => [wire.from, wire.to]));
    for (const row of sockets) {
      for (const { button, contact } of row) {
        const selected = contact === first || contact === second ||
          contact === selectedWire?.from || contact === selectedWire?.to;
        button.classList.toggle('is-connected', connected?.has(contact.strip) ?? false);
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-label', occupied.has(contact) ? `${contact.label}, occupied` : contact.label);
      }
    }
    wireContext.clearRect(0, 0, wireCanvas.width, wireCanvas.height);
    drawJumpers(wireContext, board.jumpers, selectedWire);
    remove.hidden = selectedWire === undefined;
    status.textContent = message;
  }

  function chooseContact(contact: Contact): void {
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

    const wire = board.jumperAt(contact);
    if (wire) {
      first = undefined;
      selectedWire = wire;
      render(`${cableColors[wire.color].name} jumper between ${wire.from.label} and ${wire.to.label}.`);
    } else if (first === contact) {
      first = undefined;
      render('Choose the first contact for the jumper.');
    } else if (!inventory.count(inventory.selectedColor)) {
      selectedWire = undefined;
      render('This color is out of stock. Choose another color or remove a jumper.');
    } else if (first) {
      const color = inventory.selectedColor;
      if (!board.insertJumper(first, contact, color)) return;
      inventory.take(color);
      const message = `${cableColors[color].name} jumper placed between ${first.label} and ${contact.label}.`;
      first = undefined;
      onWiringChange(board.jumpers);
      render(message);
    } else {
      first = contact;
      selectedWire = undefined;
      render(`First end on ${contact.label}. Choose another free contact.`);
    }
  }

  function setTool(next: typeof tool): void {
    tool = next;
    first = second = undefined;
    selectedWire = undefined;
    wireTool.setAttribute('aria-pressed', String(tool === 'wire'));
    probeTool.setAttribute('aria-pressed', String(tool === 'probe'));
    render(tool === 'wire' ? 'Choose the first contact for the jumper.' : 'Choose a contact for the first probe.');
  }

  wireTool.addEventListener('click', () => setTool('wire'));
  probeTool.addEventListener('click', () => setTool('probe'));
  remove.addEventListener('click', () => {
    if (!selectedWire || !board.removeJumper(selectedWire)) return;
    inventory.restore(selectedWire.color);
    selectedWire = undefined;
    onWiringChange(board.jumpers);
    render('Jumper removed. Choose a contact to place another.');
    focusSocket?.focus({ preventScroll: true });
  });
  dialog.querySelector<HTMLButtonElement>('#breadboard-close')!.addEventListener('click', () => dialog.close());
  setTool('wire');
}
