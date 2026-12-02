import { breadboardLayouts, type BreadboardLayout } from './breadboard';
import { drawBreadboardFace, drawBreadboardParts } from './breadboard-face';
import type { CircuitTemplate } from './example-circuits';
import { tr } from './locale';
import { readSupply } from './power-supply';

type ExampleModule = typeof import('./example-circuits');

const difficultyLabel = (difficulty: CircuitTemplate['difficulty']) => ({
  beginner: tr('Beginner', 'Principiante'), intermediate: tr('Intermediate', 'Intermedio'), advanced: tr('Advanced', 'Avanzado'),
})[difficulty];

function thumbnail(template: CircuitTemplate, layout: BreadboardLayout): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = layout.face.width;
  canvas.height = layout.face.height;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  const { board, settings } = template.build(layout);
  drawBreadboardFace(ctx, layout);
  drawBreadboardParts(ctx, board, readSupply(board, settings));
  return canvas;
}

export function mountExampleLibrary(dialog: HTMLDialogElement, handlers: {
  layout: () => BreadboardLayout;
  load: (template: CircuitTemplate) => Promise<boolean>;
  setParameter: (kind: CircuitTemplate['parametricComponents'][number]['kind'], position: number) => void;
}) {
  const cards = dialog.querySelector<HTMLElement>('#example-cards')!;
  const detail = dialog.querySelector<HTMLElement>('#example-detail')!;
  let examples: ExampleModule | undefined;
  let renderedFor: BreadboardLayout | undefined;

  function showDetail(template: CircuitTemplate): void {
    const heading = document.createElement('h3');
    heading.textContent = template.title;
    const objective = document.createElement('p');
    objective.textContent = template.objective;
    const notes = document.createElement('p');
    notes.textContent = template.learningNotes;
    const usage = document.createElement('p');
    usage.className = 'app-hint';
    usage.textContent = template.usage;
    detail.replaceChildren(heading, objective, notes, usage);
    for (const parameter of template.parametricComponents) {
      const id = `example-${template.id}-${parameter.kind}`;
      const label = document.createElement('label');
      label.className = 'app-field';
      label.htmlFor = id;
      label.textContent = parameter.label;
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = id;
      slider.min = '0';
      slider.max = '100';
      slider.value = '15';
      const output = document.createElement('output');
      output.htmlFor.add(id);
      output.textContent = `${slider.value}%`;
      slider.addEventListener('input', () => {
        output.textContent = `${slider.value}%`;
        handlers.setParameter(parameter.kind, Number(slider.value) / 100);
      });
      label.append(slider, output);
      detail.append(label);
    }
    detail.hidden = false;
  }

  async function render(): Promise<void> {
    examples ??= await import('./example-circuits');
    const layout = handlers.layout() ?? breadboardLayouts['830'];
    if (renderedFor === layout) return;
    renderedFor = layout;
    cards.replaceChildren(...examples.exampleCircuits().map(template => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'app-card';
      const usageId = `example-usage-${template.id}`;
      card.setAttribute('aria-describedby', usageId);
      const title = document.createElement('strong');
      title.textContent = template.title;
      const tag = document.createElement('span');
      tag.className = 'app-tag';
      tag.textContent = difficultyLabel(template.difficulty);
      const objective = document.createElement('span');
      objective.textContent = template.objective;
      const usage = document.createElement('span');
      usage.className = 'app-card-usage';
      usage.id = usageId;
      usage.textContent = template.usage;
      card.append(thumbnail(template, layout), title, tag, objective, usage);
      card.addEventListener('click', async () => {
        if (await handlers.load(template)) showDetail(template);
      });
      return card;
    }));
    detail.hidden = true;
  }

  return { render };
}
