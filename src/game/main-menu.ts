export const primaryMenuActions = ['new', 'load', 'settings', 'help', 'examples'] as const;
export const toolMenuActions = ['demo', 'challenges', 'share', 'print'] as const;
export type MenuAction = typeof primaryMenuActions[number] | typeof toolMenuActions[number];

export type MenuHandlers = Partial<Record<MenuAction, () => void>>;

// Each entry closes the menu and runs its handler. Entries without a handler stay disabled.
export function mountMainMenu(dialog: HTMLDialogElement, handlers: MenuHandlers) {
  const buttons = new Map<MenuAction, HTMLButtonElement>();
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('button[data-menu]')) {
    const action = button.dataset.menu as MenuAction;
    buttons.set(action, button);
    button.addEventListener('click', () => {
      const handler = handlers[action];
      if (!handler) return;
      dialog.close();
      handler();
    });
  }
  function sync(): void {
    for (const [action, button] of buttons) button.disabled = !handlers[action];
  }
  sync();
  return {
    buttons,
    setHandler(action: MenuAction, handler?: () => void) {
      handlers[action] = handler;
      sync();
    },
  };
}
