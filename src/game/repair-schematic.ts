import type { RepairKind } from './repair-circuit';

interface SchematicNode {
  type: 'power' | 'switch' | 'led' | 'resistor' | 'motor' | 'buzzer' | 'ground' | 'jumper';
  x: number; y: number;
  state: 'normal' | 'fault' | 'solution';
  label: string;
}

interface SchematicConnection {
  from: SchematicNode; to: SchematicNode;
  state: 'normal' | 'fault' | 'solution';
}

const nodeShapes: Record<string, (ctx: CanvasRenderingContext2D, node: SchematicNode) => void> = {
  power: (ctx, n) => {
    ctx.beginPath(); ctx.arc(n.x, n.y, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(n.x, n.y - 14); ctx.lineTo(n.x, n.y + 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(n.x, n.y, 3, 0, Math.PI * 2); ctx.fill();
  },
  ground: (ctx, n) => {
    ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(n.x, n.y + 12);
    ctx.moveTo(n.x - 8, n.y + 12); ctx.lineTo(n.x + 8, n.y + 12);
    ctx.moveTo(n.x - 5, n.y + 16); ctx.lineTo(n.x + 5, n.y + 16);
    ctx.moveTo(n.x - 2, n.y + 20); ctx.lineTo(n.x + 2, n.y + 20); ctx.stroke();
  },
  resistor: (ctx, n) => {
    ctx.strokeRect(n.x - 20, n.y - 8, 40, 16);
    ctx.beginPath(); ctx.moveTo(n.x - 20, n.y); ctx.lineTo(n.x - 30, n.y);
    ctx.moveTo(n.x + 20, n.y); ctx.lineTo(n.x + 30, n.y); ctx.stroke();
    ctx.font = '10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(n.label, n.x, n.y - 14);
  },
  led: (ctx, n) => {
    ctx.beginPath(); ctx.arc(n.x, n.y, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(n.x - 12, n.y); ctx.lineTo(n.x - 22, n.y);
    ctx.moveTo(n.x + 12, n.y); ctx.lineTo(n.x + 22, n.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(n.x - 4, n.y - 4); ctx.lineTo(n.x + 4, n.y - 4); ctx.lineTo(n.x, n.y + 4); ctx.closePath(); ctx.fill();
  },
  switch: (ctx, n) => {
    ctx.beginPath(); ctx.moveTo(n.x - 15, n.y); ctx.lineTo(n.x + 15, n.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(n.x - 15, n.y, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(n.x - 15, n.y); ctx.lineTo(n.x + 12, n.y - 10); ctx.stroke();
    ctx.beginPath(); ctx.arc(n.x + 12, n.y - 10, 2, 0, Math.PI * 2); ctx.fill();
  },
  jumper: (ctx, n) => {
    ctx.beginPath(); ctx.arc(n.x, n.y, 5, 0, Math.PI * 2); ctx.fill();
  },
  motor: (ctx, n) => {
    ctx.beginPath(); ctx.arc(n.x, n.y, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('M', n.x, n.y);
  },
  buzzer: (ctx, n) => {
    ctx.strokeRect(n.x - 10, n.y - 14, 20, 28);
    ctx.beginPath(); ctx.arc(n.x, n.y, 5, 0, Math.PI * 2); ctx.stroke();
  },
};

function drawConnection(ctx: CanvasRenderingContext2D, conn: SchematicConnection): void {
  const { from, to, state } = conn;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  const midX = (from.x + to.x) / 2;
  ctx.lineTo(midX, from.y);
  ctx.lineTo(midX, to.y);
  ctx.lineTo(to.x, to.y);
  ctx.strokeStyle = state === 'fault' ? '#ef4444' : state === 'solution' ? '#4ade80' : '#64748b';
  ctx.lineWidth = state === 'fault' ? 3 : 2;
  ctx.setLineDash(state === 'fault' ? [6, 3] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

export class RepairSchematic {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private zoom = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  setZoom(level: number): void { this.zoom = Math.max(0.5, Math.min(2, level)); }

  render(kind: RepairKind): void {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2, 30);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-canvas.width / 2, 0);

    const nodes = this.getNodes(kind);
    const connections = this.getConnections(kind, nodes);

    for (const conn of connections) drawConnection(ctx, conn);
    for (const node of nodes) {
      ctx.fillStyle = ctx.strokeStyle = node.state === 'fault' ? '#ef4444' : node.state === 'solution' ? '#4ade80' : '#334155';
      nodeShapes[node.type]?.(ctx, node);
    }

    // Labels
    ctx.font = '700 11px system-ui'; ctx.textAlign = 'center';
    for (const node of nodes) {
      if (node.type === 'power') ctx.fillText('5 V', node.x, node.y + 30);
      if (node.type === 'ground') ctx.fillText('GND', node.x, node.y + 34);
    }

    ctx.restore();
  }

  private getNodes(kind: RepairKind): SchematicNode[] {
    const y = 60;
    switch (kind) {
      case 'lamp': return [
        { type: 'power', x: 50, y, state: 'normal', label: '' },
        { type: 'switch', x: 120, y, state: 'normal', label: '' },
        { type: 'led', x: 200, y, state: 'normal', label: 'LED' },
        { type: 'resistor', x: 280, y, state: 'normal', label: '330 Ω' },
        { type: 'ground', x: 340, y, state: 'normal', label: '' },
      ];
      case 'chime': return [
        { type: 'power', x: 50, y, state: 'normal', label: '' },
        { type: 'buzzer', x: 130, y, state: 'normal', label: 'Buzzer' },
        { type: 'ground', x: 210, y, state: 'normal', label: '' },
      ];
      case 'fan': return [
        { type: 'power', x: 50, y, state: 'normal', label: '' },
        { type: 'resistor', x: 130, y, state: 'fault', label: '25 Ω' },
        { type: 'motor', x: 230, y, state: 'normal', label: 'Fan' },
        { type: 'ground', x: 300, y, state: 'normal', label: '' },
      ];
    }
  }

  private getConnections(kind: RepairKind, nodes: SchematicNode[]): SchematicConnection[] {
    const conns: SchematicConnection[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      conns.push({ from: nodes[i], to: nodes[i + 1], state: nodes[i].state === 'fault' || nodes[i + 1].state === 'fault' ? 'fault' : 'normal' });
    }
    if (kind === 'lamp') {
      // Fault: open between switch and LED. Solution: jumper between them.
      const switchNode = nodes[1], ledNode = nodes[2];
      conns.push({ from: switchNode, to: ledNode, state: 'fault' });
      const jumper: SchematicNode = { type: 'jumper', x: (switchNode.x + ledNode.x) / 2, y: switchNode.y - 30, state: 'solution', label: 'Jumper' };
      nodes.push(jumper);
      conns.push({ from: switchNode, to: jumper, state: 'solution' });
      conns.push({ from: jumper, to: ledNode, state: 'solution' });
    }
    return conns;
  }
}
