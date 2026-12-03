import type { BreadboardLayout, Contact } from './breadboard';
import { restoreWorkbench, encodeWorkbench } from './workbench-save';


export interface GhostCircuitConfig {
  kind: 'lamp' | 'chime' | 'fan';
  solution: NonNullable<ReturnType<typeof encodeWorkbench>>;
  opacity: number;
}

export class GhostCircuitManager {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private active = false;

  constructor(private readonly layout: BreadboardLayout, face: HTMLCanvasElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = face.width;
    this.canvas.height = face.height;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity 200ms;z-index:2;';
    face.parentElement!.style.position = 'relative';
    face.parentElement!.append(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
  }

  isActive(): boolean { return this.active; }

  showGhost(config: GhostCircuitConfig): void {
    this.active = true;
    this.render(config);
    this.canvas.style.opacity = '1';
  }

  hideGhost(): void {
    this.active = false;
    this.canvas.style.opacity = '0';
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private render(config: GhostCircuitConfig): void {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.globalAlpha = config.opacity;
    ctx.setLineDash([8, 4]);

    const { board } = restoreWorkbench(this.layout, config.solution);
    for (const part of board.parts) {
      const contacts = part.kind === 'led' || part.kind === 'diode' ? [part.anode, part.cathode] : part.kind === 'transistor' ? [part.emitter, part.base, part.collector] : 'pins' in part ? [...part.pins] : [part.from, part.to];
      for (const contact of contacts) {
        ctx.beginPath();
        ctx.arc(contact.x, contact.y, 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    for (const [terminal, contact] of Object.entries(board.leads) as [string, Contact][]) {
      if (!contact) continue;
      ctx.beginPath();
      ctx.arc(contact.x, contact.y, 9, 0, Math.PI * 2);
      ctx.strokeStyle = terminal === 'positive' ? '#ef4444' : '#3b82f6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = '700 10px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(terminal === 'positive' ? '+' : '−', contact.x, contact.y);
    }

    ctx.restore();
  }
}
