import { announce, mountAppDialog, openAppDialog } from './accessibility';
import { getIcon } from './icon-library';
import type { ErrorExplanation } from './error-messages';

export type Tone = 'info' | 'success' | 'error';
export interface NoticeAction { label: string; run: () => void; primary?: boolean }

export function mountNotices(root: HTMLElement) {
  const notice = root.querySelector<HTMLElement>('#app-notice')!;
  const icon = notice.querySelector<HTMLElement>('#app-notice-icon')!;
  const title = notice.querySelector<HTMLElement>('#app-notice-title')!;
  const text = notice.querySelector<HTMLElement>('#app-notice-text')!;
  const actions = notice.querySelector<HTMLElement>('#app-notice-actions')!;
  const confirmDialog = root.querySelector<HTMLDialogElement>('#confirm-dialog')!;
  const confirmTitle = confirmDialog.querySelector<HTMLElement>('#confirm-title')!;
  const confirmText = confirmDialog.querySelector<HTMLElement>('#confirm-text')!;
  const confirmActions = confirmDialog.querySelector<HTMLElement>('#confirm-actions')!;
  let timer: number | undefined;
  let resolveConfirm: ((value: string | undefined) => void) | undefined;

  const hide = () => {
    window.clearTimeout(timer);
    notice.hidden = true;
  };
  notice.querySelector('#app-notice-close')!.addEventListener('click', hide);
  mountAppDialog(confirmDialog, () => {
    resolveConfirm?.(confirmDialog.returnValue || undefined);
    resolveConfirm = undefined;
  });

  function button(label: string, primary: boolean, run: () => void): HTMLButtonElement {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `app-button${primary ? ' primary' : ''}`;
    element.textContent = label;
    element.addEventListener('click', run);
    return element;
  }

  function show(options: { tone?: Tone; title: string; text?: string; actions?: NoticeAction[]; timeoutMs?: number }): void {
    window.clearTimeout(timer);
    const tone = options.tone ?? 'info';
    notice.dataset.tone = tone;
    icon.innerHTML = getIcon(tone === 'error' ? 'error' : tone === 'success' ? 'success' : 'info');
    title.textContent = options.title;
    text.textContent = options.text ?? '';
    actions.replaceChildren(...(options.actions ?? []).map(action => button(action.label, Boolean(action.primary), () => {
      hide();
      action.run();
    })));
    notice.hidden = false;
    announce(`${options.title} ${options.text ?? ''}`, tone === 'error' ? 'assertive' : 'polite');
    if (options.timeoutMs) timer = window.setTimeout(hide, options.timeoutMs);
  }

  function showError(explanation: ErrorExplanation, actions: NoticeAction[] = []): void {
    show({ tone: 'error', title: explanation.what, text: `${explanation.why} ${explanation.fix}`, actions });
  }

  // Resolves with the chosen action id, or undefined when dismissed.
  function confirm(options: { title: string; text: string; actions: Array<{ id: string; label: string; primary?: boolean }> }): Promise<string | undefined> {
    resolveConfirm?.(undefined);
    confirmTitle.textContent = options.title;
    confirmText.textContent = options.text;
    confirmDialog.returnValue = '';
    confirmActions.replaceChildren(...options.actions.map(action => button(action.label, Boolean(action.primary), () => {
      confirmDialog.close(action.id);
    })));
    return new Promise(resolve => {
      resolveConfirm = resolve;
      openAppDialog(confirmDialog, confirmActions.querySelector<HTMLElement>('.primary') ?? confirmActions.querySelector('button'));
    });
  }

  return { show, showError, hide, confirm, element: notice };
}

export type Notices = ReturnType<typeof mountNotices>;
