if (new URLSearchParams(location.search).get('view') === 'workbench') {
  document.title = 'Deon · Circuit Workbench';
  document.querySelector('#bench-link')?.setAttribute('aria-current', 'page');
  document.querySelector<HTMLElement>('#workbench')!.hidden = false;
  void import('./workbench').then(({ startWorkbench }) => startWorkbench());
} else {
  document.querySelector('#atlas-link')?.setAttribute('aria-current', 'page');
  document.querySelector<HTMLElement>('#atlas')!.hidden = false;
  void import('./atlas').then(({ startAtlas }) => startAtlas());
}
