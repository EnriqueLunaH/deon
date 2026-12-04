import { announce, fillIcons, followTopLayer, isAppDialogOpen, mountAnnouncer, mountAppDialog, openAppDialog } from './accessibility';
import { AchievementSystem } from './achievement-system';
import { LocalAnalytics } from './analytics';
import { mountNotices } from './app-notices';
import type { BenchLayout } from './bench-layout';
import { mountBoardZoom } from './board-zoom';
import { Breadboard } from './breadboard';
import type { mountBreadboardPanel } from './breadboard-panel';
import { mountChallengePanel } from './challenge-panel';
import { createDemoBoard, type BoardCircuit } from './demo-circuit';
import { explainError } from './error-messages';
import { mountExampleLibrary } from './example-library-panel';
import { downloadBlob, downloadText, exportCircuit, fileSafeName, importCircuit, parseShareHash, shareUrl, socialShareLinks, type ImportResult } from './export-share';
import { mountHelpPanel } from './help-panel';
import type { LampGuideStep } from './lamp-tutorial';
import { tr } from './locale';
import { mountMainMenu } from './main-menu';
import { mountPerformanceMonitor } from './performance-monitor';
import { mountSettingsPanel } from './settings-panel';
import { isQuotaError } from './storage';
import { ThemeSystem } from './theme-system';
import { mountTutorialPanel } from './tutorial-panel';
import { createAutosave } from './workbench-save';

type Workbench = ReturnType<typeof mountBreadboardPanel>;

export interface AppUiDeps {
  root: HTMLElement;
  bench: BenchLayout;
  workbench: () => Workbench;
  pause: () => void;
  resume: () => void;
  benchDialog: HTMLDialogElement;
  inventoryDialog: HTMLDialogElement;
  lampGuide?: () => LampGuideStep | undefined;
}

export function mountAppUi({ root, bench, workbench, pause, resume, benchDialog, inventoryDialog, lampGuide = () => undefined }: AppUiDeps) {
  fillIcons(root);
  mountAnnouncer(root);
  const theme = new ThemeSystem();
  theme.apply();
  const notices = mountNotices(root);
  const analytics = new LocalAnalytics();
  analytics.pageLoad();
  const achievements = new AchievementSystem();
  const dialog = (id: string) => root.querySelector<HTMLDialogElement>(`#${id}`)!;
  const menu = dialog('main-menu');
  const settingsDialog = dialog('settings-panel');
  const helpDialog = dialog('help-panel');
  const examplesDialog = dialog('example-library');
  const challengeDialog = dialog('challenge-panel');
  const shareDialog = dialog('share-panel');
  const importInput = root.querySelector<HTMLInputElement>('#import-file')!;
  const announcer = root.querySelector<HTMLElement>('#accessibility-announcer')!;
  const tutorialOverlay = root.querySelector<HTMLElement>('#tutorial-overlay')!;

  const afterClose = () => {
    if (!isAppDialogOpen()) resume();
  };
  for (const item of [menu, settingsDialog, helpDialog, examplesDialog, challengeDialog, shareDialog]) mountAppDialog(item, afterClose);

  function open(target: HTMLDialogElement, focus?: HTMLElement | null): void {
    pause();
    openAppDialog(target, focus);
  }

  const activeCircuit = (): BoardCircuit | undefined => {
    const panel = workbench();
    if (!panel.activeBoard || panel.atRepair) return;
    return { board: panel.circuit.board, settings: { ...panel.settings } };
  };

  function noBoardNotice(): void {
    notices.show({ tone: 'error', title: tr('No breadboard on the mat', 'No hay protoboard en la base'),
      text: tr('Place a breadboard from the inventory first.', 'Primero coloca una protoboard desde el inventario.') });
  }

  // Loads a circuit as one undoable step, asking first when the board has parts.
  async function loadCircuit(next: BoardCircuit, label: string, message: string, ask = true): Promise<boolean> {
    const panel = workbench();
    const current = activeCircuit();
    if (!current) {
      noBoardNotice();
      return false;
    }
    if (ask && current.board.parts.length > 0) {
      const choice = await notices.confirm({
        title: tr('Replace the circuit on this board?', '¿Reemplazar el circuito de esta protoboard?'),
        text: tr('Your parts will be removed. You can bring them back with Undo in the breadboard panel.', 'Se quitarán tus piezas. Puedes recuperarlas con Deshacer en la protoboard.'),
        actions: [{ id: 'replace', label: tr('Replace', 'Reemplazar'), primary: true }, { id: 'cancel', label: tr('Cancel', 'Cancelar') }],
      });
      if (choice !== 'replace') return false;
    }
    const placed = panel.replaceCircuit(next, label, message);
    if (!placed) {
      notices.showError(explainError('LOAD002')!);
      return false;
    }
    panel.playCue('ready');
    announce(message);
    return true;
  }

  const demo = () => {
    const layout = workbench().layout;
    analytics.feature('demo');
    return loadCircuit(createDemoBoard(layout), tr('loading the demo', 'cargar la demostración'),
      tr('Demo loaded: flip the slide switch to turn the LED on and off.', 'Demostración cargada: mueve el interruptor para encender y apagar el LED.'));
  };

  async function newCircuit(): Promise<void> {
    const current = activeCircuit();
    if (!current) return noBoardNotice();
    if (current.board.parts.length > 0) {
      const choice = await notices.confirm({
        title: tr('Start a new circuit?', '¿Empezar un circuito nuevo?'),
        text: tr('Save a copy first, or clear the board. Undo can bring the parts back.', 'Guarda una copia primero o vacía la protoboard. Deshacer puede recuperar las piezas.'),
        actions: [{ id: 'save', label: tr('Save a copy, then clear', 'Guardar copia y vaciar'), primary: true },
          { id: 'clear', label: tr('Clear the board', 'Vaciar la protoboard') }, { id: 'cancel', label: tr('Cancel', 'Cancelar') }],
      });
      if (choice === 'save') downloadJson();
      if (choice !== 'save' && choice !== 'clear') return;
    }
    analytics.feature('new-circuit');
    await loadCircuit({ board: new Breadboard(current.board.layout), settings: current.settings },
      tr('clearing the board', 'vaciar la protoboard'), tr('The board is empty.', 'La protoboard está vacía.'), false);
  }

  // Sharing and export.
  const shareName = shareDialog.querySelector<HTMLInputElement>('#share-name')!;
  const shareNotes = shareDialog.querySelector<HTMLTextAreaElement>('#share-notes')!;
  const shareStatus = shareDialog.querySelector<HTMLElement>('#share-status')!;
  const shareField = shareDialog.querySelector<HTMLInputElement>('#share-url')!;
  const social = shareDialog.querySelector<HTMLElement>('#share-social')!;
  const info = () => ({ title: shareName.value.trim() || tr('My Deon circuit', 'Mi circuito de Deon'), notes: shareNotes.value.trim() });

  function exportData() {
    const circuit = activeCircuit();
    if (!circuit) return;
    return exportCircuit(circuit.board, circuit.settings, { name: info().title, notes: info().notes });
  }

  function downloadJson(): boolean {
    const data = exportData();
    if (!data) {
      noBoardNotice();
      return false;
    }
    downloadText(`${fileSafeName(data.name)}.deon.json`, JSON.stringify(data, null, 2));
    analytics.feature('export-json');
    return true;
  }

  async function applyImport(result: ImportResult, source: string): Promise<void> {
    if (!result.ok) {
      analytics.error(result.code);
      notices.showError(explainError(result.code)!);
      return;
    }
    if (result.board.layout !== workbench().layout) {
      notices.showError(explainError('LOAD002')!);
      return;
    }
    const loaded = await loadCircuit({ board: result.board, settings: result.settings }, tr(`loading ${source}`, `cargar ${source}`),
      tr(`Loaded “${result.name || source}”.`, `Se cargó «${result.name || source}».`));
    if (loaded && result.problems.length) {
      notices.show({ tone: 'info', title: tr('Some parts were skipped', 'Se omitieron algunas piezas'), text: result.problems.slice(0, 3).join(' · ') });
    }
  }

  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    importInput.value = '';
    if (!file) return;
    analytics.feature('import-json');
    await applyImport(importCircuit(await file.text()), file.name);
  });

  shareDialog.querySelector('#share-json')!.addEventListener('click', () => {
    if (downloadJson()) shareStatus.textContent = tr('JSON file downloaded.', 'Archivo JSON descargado.');
  });
  shareDialog.querySelector('#share-import')!.addEventListener('click', () => importInput.click());
  shareDialog.querySelector('#share-png')!.addEventListener('click', async () => {
    const circuit = activeCircuit();
    if (!circuit) return noBoardNotice();
    const { schematicPng } = await import('./image-export');
    downloadBlob(`${fileSafeName(info().title)}.png`, await schematicPng(circuit.board, circuit.settings, info()));
    shareStatus.textContent = tr('PNG image downloaded (1200 × 800).', 'Imagen PNG descargada (1200 × 800).');
    analytics.feature('export-png');
  });
  async function print(): Promise<void> {
    const circuit = activeCircuit();
    if (!circuit) return noBoardNotice();
    const { printSchematic } = await import('./print-schematic');
    analytics.feature('print');
    printSchematic(circuit.board, circuit.settings, info());
  }
  shareDialog.querySelector('#share-print')!.addEventListener('click', print);
  shareDialog.querySelector('#share-link')!.addEventListener('click', async () => {
    const data = exportData();
    if (!data) return noBoardNotice();
    const url = shareUrl(data, window.location.href);
    shareField.value = url;
    social.replaceChildren(...socialShareLinks(url, data.name).map(entry => {
      if (entry.href) {
        const link = document.createElement('a');
        link.className = 'app-button';
        link.href = entry.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = entry.label;
        return link;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'app-button';
      button.textContent = tr(`Copy for ${entry.label}`, `Copiar para ${entry.label}`);
      button.addEventListener('click', async () => {
        await navigator.clipboard?.writeText(entry.text ?? url).catch(() => {});
        shareStatus.textContent = tr('Message copied.', 'Mensaje copiado.');
      });
      return button;
    }));
    try {
      await navigator.clipboard.writeText(url);
      shareStatus.textContent = tr('Link copied. Anyone who opens it gets this circuit. Links do not expire.', 'Enlace copiado. Quien lo abra recibe este circuito. Los enlaces no caducan.');
    } catch {
      shareField.select();
      shareStatus.textContent = tr('Copy the selected link.', 'Copia el enlace seleccionado.');
    }
    analytics.feature('share-link');
  });

  // Panels.
  const tutorial = mountTutorialPanel(tutorialOverlay, () => ({
    benchOpen: benchDialog.open,
    inventoryOpen: inventoryDialog.open,
    repairOpen: workbench().atRepair,
    lampStep: lampGuide(),
    // The docked parts column sits beside the board, so it does not pause the lamp guide.
    lampSuspended: (inventoryDialog.open && !inventoryDialog.hasAttribute('data-docked')) || isAppDialogOpen(),
  }));
  const help = mountHelpPanel(helpDialog, () => tutorial.start());
  const lampHelp = helpDialog.querySelector<HTMLButtonElement>('#help-lamp-guide')!;
  lampHelp.addEventListener('click', () => {
    helpDialog.close();
    tutorial.startLamp();
  });
  const settings = mountSettingsPanel(settingsDialog, theme, { loadDemo: () => void demo(), analytics });
  const examples = mountExampleLibrary(examplesDialog, {
    layout: () => workbench().layout,
    async load(template) {
      analytics.feature(`example-${template.id}`);
      const loaded = await loadCircuit(template.build(workbench().layout), tr(`loading ${template.title}`, `cargar ${template.title}`),
        tr(`${template.title} loaded. ${template.usage}`, `${template.title} cargado. ${template.usage}`));
      return loaded;
    },
    setParameter: (kind, position) => workbench().setPartPosition(kind, position),
  });
  const challengesPanel = mountChallengePanel(challengeDialog, achievements, activeCircuit, challenge => {
    analytics.feature(`challenge-${challenge.id}`);
  });

  const openHelp = async () => {
    await help.load();
    const lampStep = lampGuide();
    lampHelp.hidden = !lampStep || lampStep === 'complete';
    open(helpDialog, helpDialog.querySelector<HTMLElement>('#help-search'));
    analytics.feature('help');
  };
  mountMainMenu(menu, {
    new: () => void newCircuit(),
    load: () => importInput.click(),
    settings: () => {
      settings.sync();
      open(settingsDialog);
    },
    help: () => void openHelp(),
    examples: async () => {
      await examples.render();
      open(examplesDialog);
    },
    demo: () => void demo(),
    challenges: async () => {
      challengesPanel.hideMilestone();
      await challengesPanel.render();
      open(challengeDialog);
    },
    share: () => open(shareDialog, shareName),
    print: () => void print(),
  });
  const openMenu = () => open(menu);
  root.querySelector('#open-menu')!.addEventListener('click', openMenu);
  root.querySelector('#open-help')!.addEventListener('click', openHelp);
  benchDialog.querySelector('#workbench-menu')!.addEventListener('click', openMenu);
  benchDialog.querySelector('#workbench-help')!.addEventListener('click', openHelp);
  window.addEventListener('keydown', event => {
    if (event.key === 'F1') {
      event.preventDefault();
      void openHelp();
    }
  });

  const viewport = benchDialog.querySelector<HTMLElement>('.breadboard-viewport');
  const grid = benchDialog.querySelector<HTMLElement>('#breadboard-contacts');
  if (viewport && grid) mountBoardZoom(viewport, grid);

  // Persistence: periodic autosave, a flush when the page hides, and recovery prompts.
  const autosave = createAutosave(() => bench.save());
  const flush = () => {
    autosave.flush();
    analytics.endSession();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') autosave.flush();
  });

  function saveFailed(retry: () => boolean): void {
    let quota = false;
    try {
      window.localStorage.setItem('deon.quota-probe', '1');
      window.localStorage.removeItem('deon.quota-probe');
    } catch (error) {
      quota = isQuotaError(error);
    }
    analytics.error(quota ? 'SAVE002' : 'SAVE001');
    autosave.markDirty();
    if (quota) {
      notices.showError(explainError('SAVE002')!, [
        { label: tr('Export circuit', 'Exportar circuito'), primary: true, run: () => void downloadJson() },
        { label: tr('Clear an old board', 'Vaciar una protoboard antigua'), run: () => void clearOldBoard() },
      ]);
      return;
    }
    notices.showError(explainError('SAVE001')!, [{ label: tr('Retry', 'Reintentar'), primary: true, run: () => {
      if (retry()) notices.show({ tone: 'success', title: tr('Saved.', 'Guardado.'), timeoutMs: 3000 });
      else saveFailed(retry);
    } }]);
  }

  async function clearOldBoard(): Promise<void> {
    const old = [...bench.boards].filter(entry => entry !== workbench().activeBoard && entry.board.parts.length > 0)[0];
    if (!old) {
      notices.show({ tone: 'info', title: tr('No other board has parts.', 'Ninguna otra protoboard tiene piezas.') });
      return;
    }
    for (const part of [...old.board.parts]) old.board.removePart(part);
    if (bench.save()) notices.show({ tone: 'success', title: tr('Old board cleared and bench saved.', 'Protoboard antigua vaciada y mesa guardada.'), timeoutMs: 4000 });
  }

  function undoFailed(): void {
    analytics.error('UNDO001');
    notices.showError(explainError('UNDO001')!, [
      { label: tr('Recover saved bench', 'Recuperar la mesa guardada'), primary: true, run: () => window.location.reload() },
      { label: tr('New circuit', 'Nuevo circuito'), run: () => void newCircuit() },
    ]);
  }

  // Startup: shared link, first visit demo, or a note about the restored bench.
  async function start(): Promise<void> {
    const shared = parseShareHash(window.location.hash);
    if (shared) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      if (!shared.ok) {
        analytics.error('LINK001');
        notices.showError(explainError('LINK001')!);
      } else await applyImport(shared, tr('the shared circuit', 'el circuito compartido'));
      return;
    }
    if (bench.restoreInfo.firstVisit) {
      await loadCircuit(createDemoBoard(workbench().layout), tr('loading the demo', 'cargar la demostración'),
        tr('A demo LED circuit is ready on the worktable.', 'Un circuito LED de demostración espera en la mesa.'), false);
      return;
    }
    if (bench.restoreInfo.problems.length) {
      notices.show({ tone: 'error', title: tr('Part of your saved bench could not be restored', 'No se pudo restaurar parte de tu mesa guardada'),
        text: bench.restoreInfo.problems.slice(0, 2).join(' · '),
        actions: [{ label: tr('New circuit', 'Nuevo circuito'), run: () => void newCircuit() }, { label: tr('Load demo', 'Cargar demostración'), run: () => void demo() }] });
      return;
    }
    if (bench.savedAt) {
      notices.show({ tone: 'success', title: tr('Welcome back', 'Bienvenido de nuevo'),
        text: tr(`Your bench from ${new Date(bench.savedAt).toLocaleString()} was restored.`, `Se restauró tu mesa del ${new Date(bench.savedAt).toLocaleString()}.`),
        actions: [{ label: tr('New circuit', 'Nuevo circuito'), run: () => void newCircuit() }], timeoutMs: 9000 });
    }
  }

  const performanceMonitor = mountPerformanceMonitor(({ memoryMb }) => {
    notices.show({ tone: 'info', title: tr('Deon is using a lot of memory', 'Deon está usando mucha memoria'),
      text: tr(`About ${memoryMb} MB. Close other tabs or reload if it slows down. Animations are reduced.`, `Unos ${memoryMb} MB. Cierra otras pestañas o recarga si se vuelve lento. Se reducen las animaciones.`), timeoutMs: 10000 });
  });

  const floating = [root.querySelector<HTMLElement>('#app-notice')!, tutorialOverlay, announcer];
  return {
    start,
    stop() {
      autosave.stop();
      performanceMonitor.stop();
    },
    frame(deltaSeconds: number) {
      for (const element of floating) followTopLayer(element, root);
      tutorial.render();
      performanceMonitor.frame(deltaSeconds);
    },
    circuitChanged() {
      autosave.markDirty();
    },
    hooks: {
      onPartPlaced: () => tutorial.dispatch('part-placed'),
      onSupplyEnabled: () => tutorial.dispatch('supply-on'),
      onSaveFailed: saveFailed,
      onRecoverableError: undoFailed,
    },
    itemSelected() {
      tutorial.dispatch('item-selected');
    },
  };
}
