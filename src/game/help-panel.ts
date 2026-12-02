import { tr } from './locale';
import type { FaqEntry, HelpTopic, Highlight, SearchMatch } from './help-system';

type HelpModule = typeof import('./help-system');

function highlighted(text: string, highlights: Highlight[], field: Highlight['field']): Node[] {
  const ranges = highlights.filter(range => range.field === field);
  const nodes: Node[] = [];
  let cursor = 0;
  for (const { start, end } of ranges) {
    if (start < cursor) continue;
    nodes.push(document.createTextNode(text.slice(cursor, start)));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(start, end);
    nodes.push(mark);
    cursor = end;
  }
  nodes.push(document.createTextNode(text.slice(cursor)));
  return nodes;
}

function entry(title: Node[], body: Node[], meta?: string, open = false): HTMLDetailsElement {
  const details = document.createElement('details');
  details.className = 'help-entry';
  details.open = open;
  const summary = document.createElement('summary');
  summary.append(...title);
  const paragraph = document.createElement('p');
  paragraph.append(...body);
  details.append(summary, paragraph);
  if (meta) {
    const small = document.createElement('small');
    small.textContent = meta;
    details.append(small);
  }
  return details;
}

export function mountHelpPanel(dialog: HTMLDialogElement, onViewTutorial: () => void) {
  const search = dialog.querySelector<HTMLInputElement>('#help-search')!;
  const results = dialog.querySelector<HTMLElement>('#help-results')!;
  const topics = dialog.querySelector<HTMLElement>('#help-topics')!;
  const faq = dialog.querySelector<HTMLElement>('#help-faq')!;
  let help: HelpModule | undefined;

  function renderTopic({ item, highlights }: SearchMatch<HelpTopic>, open = false) {
    return entry(highlighted(item.title, highlights, 'title'), highlighted(item.body, highlights, 'body'), undefined, open);
  }

  function renderFaq({ item, highlights }: SearchMatch<FaqEntry>, open = false) {
    return entry(highlighted(item.question, highlights, 'question'), highlighted(item.answer, highlights, 'answer'), item.category, open);
  }

  function renderResults(): void {
    if (!help) return;
    const query = search.value.trim();
    if (!query) {
      results.replaceChildren();
      return;
    }
    const found = [...help.searchTopics(query).map(match => renderTopic(match, true)),
      ...help.searchFAQ(query).map(match => renderFaq(match, true))];
    const summary = document.createElement('p');
    summary.className = 'app-hint';
    summary.textContent = found.length
      ? tr(`${found.length} result${found.length === 1 ? '' : 's'} for “${query}”.`, `${found.length} resultado${found.length === 1 ? '' : 's'} para «${query}».`)
      : tr(`No results for “${query}”. Try LED, switch or save.`, `Sin resultados para «${query}». Prueba LED, interruptor o guardar.`);
    results.replaceChildren(summary, ...found.slice(0, 8));
  }

  async function load(): Promise<void> {
    help ??= await import('./help-system');
    topics.replaceChildren(...help.helpTopics().map(item => renderTopic({ item, highlights: [] })));
    faq.replaceChildren(...help.faqEntries().map(item => renderFaq({ item, highlights: [] })));
    renderResults();
  }

  search.addEventListener('input', renderResults);
  dialog.querySelector('#help-view-tutorial')!.addEventListener('click', () => {
    dialog.close();
    onViewTutorial();
  });
  return { load };
}
