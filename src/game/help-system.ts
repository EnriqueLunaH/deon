import { tr } from './locale';

export interface HelpTopic {
  id: string;
  title: string;
  body: string;
  keywords: string[];
}

export interface FaqEntry {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
}

export interface Highlight {
  field: 'title' | 'body' | 'question' | 'answer';
  start: number;
  end: number;
}

export interface SearchMatch<T> {
  item: T;
  highlights: Highlight[];
}

export function helpTopics(): HelpTopic[] {
  return [
    { id: 'getting-started', keywords: ['start', 'begin', 'inicio', 'empezar'],
      title: tr('Getting started', 'Primeros pasos'),
      body: tr('Walk to the worktable and press E to open the breadboard. Press I for the inventory, pick a part, then choose free contacts for its terminals. Turn on the power source to test the circuit.',
        'Camina a la mesa y presiona E para abrir la protoboard. Presiona I para abrir el inventario, elige una pieza y luego contactos libres para sus terminales. Enciende la fuente para probar el circuito.') },
    { id: 'components', keywords: ['led', 'resistor', 'switch', 'resistencia', 'interruptor', 'component', 'pieza'],
      title: tr('Components guide', 'Guía de componentes'),
      body: tr('LEDs light when current flows from anode to cathode. Resistors limit current. The slide switch keeps its position until you change it; the pushbutton only connects while held. Hover a placed part to see what it does.',
        'Los LED encienden cuando la corriente va del ánodo al cátodo. Las resistencias limitan la corriente. El interruptor deslizante mantiene su posición hasta que la cambias; el pulsador solo conecta mientras lo sostienes. Pasa el cursor sobre una pieza para ver qué hace.') },
    { id: 'circuit-basics', keywords: ['ohm', 'voltage', 'current', 'voltaje', 'corriente', 'circuit', 'circuito'],
      title: tr('Circuit basics', 'Fundamentos de circuitos'),
      body: tr('Current needs a closed loop from the positive lead back to the negative lead. Ohm’s law, I = V / R, tells you the current: 5 V across 330 Ω gives about 15 mA, minus the LED drop.',
        'La corriente necesita un lazo cerrado del cable positivo al negativo. La ley de Ohm, I = V / R, da la corriente: 5 V sobre 330 Ω dan unos 15 mA, menos la caída del LED.') },
    { id: 'troubleshooting', keywords: ['led', 'off', 'apagado', 'broken', 'problem', 'problema', 'short', 'corto'],
      title: tr('Troubleshooting', 'Solución de problemas'),
      body: tr('If an LED stays off, check its direction, the resistor, the switch position and both supply leads. Open Problems for an automatic check of shorts, open circuits and reversed parts.',
        'Si un LED no enciende, revisa su orientación, la resistencia, la posición del interruptor y ambos cables de la fuente. Abre Diagnóstico para revisar cortos, circuitos abiertos y piezas invertidas.') },
    { id: 'shortcuts', keywords: ['keyboard', 'teclado', 'keys', 'teclas', 'shortcut', 'atajo'],
      title: tr('Keyboard shortcuts', 'Atajos de teclado'),
      body: tr('WASD moves, E uses the breadboard, I opens the inventory, P opens the power source, Z sleeps when you aim at the loft bed, Ctrl+Z undoes, Ctrl+Y or Ctrl+Shift+Z redoes, Escape closes panels, and F1 opens help.',
        'WASD mueve, E usa la protoboard, I abre el inventario, P abre la fuente, Z te acuesta cuando apuntas a la cama del desván, Ctrl+Z deshace, Ctrl+Y o Ctrl+Shift+Z rehace, Escape cierra paneles y F1 abre la ayuda.') },
    { id: 'sleep', keywords: ['sleep', 'dormir', 'bed', 'cama', 'nightmare', 'pesadilla', 'night', 'noche'],
      title: tr('Sleep and nightmares', 'Dormir y pesadillas'),
      body: tr('Climb to the loft, aim at the bed and press Z to sleep until morning. Some nights a nightmare wakes you early. Turn nightmares off in Settings.',
        'Sube al desván, apunta a la cama y pulsa Z para dormir hasta la mañana. Algunas noches una pesadilla te despierta antes. Desactiva las pesadillas en Ajustes.') },
    { id: 'challenges', keywords: ['challenge', 'reto', 'points', 'puntos', 'badge', 'insignia'],
      title: tr('Challenges', 'Retos'),
      body: tr('Open Menu → Challenges to pick a goal. Build the circuit on the active board and choose Check. Each challenge awards points and a badge, and offers three hints.',
        'Abre Menú → Retos para elegir un objetivo. Arma el circuito en la protoboard activa y elige Comprobar. Cada reto otorga puntos y una insignia, y ofrece tres pistas.') },
    { id: 'export-share', keywords: ['export', 'share', 'exportar', 'compartir', 'json', 'png', 'print', 'imprimir', 'link', 'enlace'],
      title: tr('Export and share', 'Exportar y compartir'),
      body: tr('Open Menu → Share to download the active board as JSON or PNG, print a schematic sheet, or copy a link that rebuilds the circuit in any browser. Links do not expire.',
        'Abre Menú → Compartir para descargar la protoboard activa como JSON o PNG, imprimir una hoja con el esquema o copiar un enlace que reconstruye el circuito en cualquier navegador. Los enlaces no caducan.') },
    { id: 'accessibility', keywords: ['contrast', 'contraste', 'text size', 'tamaño', 'screen reader', 'lector', 'theme', 'tema'],
      title: tr('Accessibility', 'Accesibilidad'),
      body: tr('Settings offers light, dark and high-contrast themes and text from 75% to 150%. Every control is reachable with Tab, and status changes are announced to screen readers.',
        'Ajustes ofrece temas claro, oscuro y de alto contraste, y texto de 75% a 150%. Todos los controles se alcanzan con Tab y los cambios de estado se anuncian a los lectores de pantalla.') },
    { id: 'performance', keywords: ['slow', 'lento', 'fps', 'battery', 'batería', 'performance', 'rendimiento'],
      title: tr('Performance tips', 'Consejos de rendimiento'),
      body: tr('Close other tabs, and turn on reduced motion in your system settings to pause decorative animation. Deon switches to performance mode on its own when memory or battery runs low.',
        'Cierra otras pestañas y activa el movimiento reducido en tu sistema para pausar la animación decorativa. Deon pasa solo al modo de rendimiento cuando falta memoria o batería.') },
    { id: 'faq', keywords: ['faq', 'preguntas', 'questions'],
      title: tr('Frequently asked questions', 'Preguntas frecuentes'),
      body: tr('Answers to common questions about circuits, saving and the controls follow below.',
        'Abajo encontrarás respuestas a preguntas comunes sobre circuitos, guardado y controles.') },
  ];
}

export function faqEntries(): FaqEntry[] {
  const entry = (id: string, category: [string, string], q: [string, string], a: [string, string], keywords: string[]): FaqEntry =>
    ({ id, category: tr(...category), question: tr(...q), answer: tr(...a), keywords });
  const circuits: [string, string] = ['Circuits', 'Circuitos'];
  const saving: [string, string] = ['Saving', 'Guardado'];
  const controls: [string, string] = ['Controls', 'Controles'];
  return [
    entry('led-off', ['Troubleshooting', 'Solución de problemas'], ['Why doesn’t my LED light up?', '¿Por qué no enciende mi LED?'],
      ['Check that the anode (long leg) faces the positive side, that the loop is closed, and that the supply is on. Open Problems to find open circuits.',
        'Revisa que el ánodo (pata larga) vaya hacia el positivo, que el lazo esté cerrado y que la fuente esté encendida. Abre Diagnóstico para encontrar circuitos abiertos.'], ['led', 'off', 'light', 'apagado']),
    entry('resistor', circuits, ['Why does an LED need a resistor?', '¿Por qué un LED necesita resistencia?'],
      ['Without one, the current is limited only by the supply and can exceed the LED rating. 220–330 Ω is a safe choice at 5 V.',
        'Sin ella, la corriente solo la limita la fuente y puede superar lo que soporta el LED. De 220 a 330 Ω es seguro a 5 V.'], ['resistor', 'led', 'current']),
    entry('switch-vs-button', circuits, ['What is the difference between the switch and the pushbutton?', '¿Qué diferencia hay entre el interruptor y el pulsador?'],
      ['The slide switch latches: it stays in the position you chose. The pushbutton connects only while you hold it.',
        'El interruptor deslizante se queda en la posición elegida. El pulsador solo conecta mientras lo sostienes.'], ['switch', 'pushbutton', 'latching']),
    entry('short', circuits, ['What is a short circuit?', '¿Qué es un cortocircuito?'],
      ['A path from positive to negative with almost no resistance. The supply switches to CC mode and limits the current. Remove the jumper or part that bridges the leads.',
        'Un camino del positivo al negativo casi sin resistencia. La fuente pasa a modo CC y limita la corriente. Quita el cable o pieza que une los cables.'], ['short', 'cc', 'corto']),
    entry('cc-mode', circuits, ['What do CV and CC mean on the supply?', '¿Qué significan CV y CC en la fuente?'],
      ['CV holds the voltage you set. CC means the load wants more current than the limit, so the supply lowers the voltage.',
        'CV mantiene el voltaje fijado. CC significa que la carga pide más corriente que el límite, así que la fuente baja el voltaje.'], ['cv', 'cc', 'supply']),
    entry('rails', circuits, ['How are the breadboard holes connected?', '¿Cómo se conectan los agujeros de la protoboard?'],
      ['Each column of five holes (A–E or F–J) is one strip. The long rails along the edges carry power. Hover a contact to see its strip.',
        'Cada columna de cinco agujeros (A–E o F–J) es una tira. Los rieles largos de los bordes llevan la alimentación. Pasa el cursor sobre un contacto para ver su tira.'], ['rail', 'strip', 'holes']),
    entry('autosave', saving, ['Is my circuit saved?', '¿Se guarda mi circuito?'],
      ['Yes. Every change is saved in this browser, and Deon also saves every 30 seconds and when you leave the page.',
        'Sí. Cada cambio se guarda en este navegador y Deon también guarda cada 30 segundos y al salir de la página.'], ['save', 'autosave', 'guardar']),
    entry('undo', saving, ['How do I undo a mistake?', '¿Cómo deshago un error?'],
      ['Use Undo (Ctrl+Z) in the breadboard panel. Redo with Ctrl+Y or Ctrl+Shift+Z. The last 20 actions are kept.',
        'Usa Deshacer (Ctrl+Z) en la protoboard. Rehaz con Ctrl+Y o Ctrl+Shift+Z. Se guardan las últimas 20 acciones.'], ['undo', 'redo', 'deshacer']),
    entry('storage-full', saving, ['What if the browser storage is full?', '¿Qué pasa si se llena el almacenamiento?'],
      ['Deon tells you and offers to export the circuit as a file or clear an old board.',
        'Deon te avisa y ofrece exportar el circuito a un archivo o vaciar una protoboard antigua.'], ['quota', 'storage', 'full']),
    entry('new-circuit', saving, ['How do I start over?', '¿Cómo empiezo de nuevo?'],
      ['Open Menu → New circuit. Deon asks before clearing the board, and Undo can bring it back.',
        'Abre Menú → Nuevo circuito. Deon pregunta antes de vaciar la protoboard y Deshacer puede recuperarla.'], ['new', 'clear', 'reset']),
    entry('demo', saving, ['How do I get the demo circuit back?', '¿Cómo recupero el circuito de demostración?'],
      ['Open Menu → Settings or Menu → Examples and choose Load demo.', 'Abre Menú → Ajustes o Menú → Ejemplos y elige Cargar demostración.'], ['demo', 'example']),
    entry('touch', controls, ['Can I play on a phone or tablet?', '¿Puedo jugar en un teléfono o tableta?'],
      ['Yes. Drag the left half of the screen to walk and the right half to look. Tap hardware to use it, and pinch the breadboard to zoom.',
        'Sí. Arrastra la mitad izquierda para caminar y la derecha para mirar. Toca el equipo para usarlo y pellizca la protoboard para ampliarla.'], ['touch', 'mobile', 'pinch', 'táctil']),
    entry('mouse', controls, ['How do I get my mouse cursor back?', '¿Cómo recupero el cursor del mouse?'],
      ['Press Escape. Click the scene to look around again.', 'Presiona Escape. Haz clic en la escena para volver a mirar.'], ['mouse', 'cursor', 'escape']),
    entry('tutorial', controls, ['How do I see the tutorial again?', '¿Cómo vuelvo a ver el tutorial?'],
      ['Open Help and choose View tutorial.', 'Abre Ayuda y elige Ver tutorial.'], ['tutorial', 'guide']),
    entry('language', controls, ['How do I change the language?', '¿Cómo cambio el idioma?'],
      ['Reload the page and choose English or Spanish on the start screen. Your circuit is shared by both.',
        'Recarga la página y elige inglés o español en la pantalla inicial. Ambos idiomas comparten el circuito.'], ['language', 'idioma', 'spanish', 'english']),
    entry('accuracy', circuits, ['How accurate is the simulation?', '¿Qué tan precisa es la simulación?'],
      ['Parts use datasheet reference values for DC and selected transients. Real builds vary with tolerances and wiring.',
        'Las piezas usan valores de referencia de hojas de datos para CC y algunos transitorios. Un montaje real varía con las tolerancias y el cableado.'], ['accuracy', 'model', 'precisión']),
  ];
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Normalization only strips combining marks, so indexes map one-to-one for
// precomposed text. Strings here are written precomposed.
function highlightsIn(field: Highlight['field'], text: string, terms: string[]): Highlight[] {
  const haystack = normalize(text);
  const found: Highlight[] = [];
  for (const term of terms) {
    let index = haystack.indexOf(term);
    while (index >= 0) {
      found.push({ field, start: index, end: index + term.length });
      index = haystack.indexOf(term, index + term.length);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

function terms(query: string): string[] {
  return normalize(query).split(/\s+/).filter(term => term.length > 0);
}

function search<T>(items: T[], query: string, fields: Array<[Highlight['field'], (item: T) => string]>, keywords: (item: T) => string[]) {
  const words = terms(query);
  if (!words.length) return [];
  const matches: SearchMatch<T>[] = [];
  for (const item of items) {
    const highlights = fields.flatMap(([field, read]) => highlightsIn(field, read(item), words));
    const keywordHit = keywords(item).some(keyword => words.some(word => normalize(keyword).includes(word)));
    if (highlights.length || keywordHit) matches.push({ item, highlights });
  }
  return matches.sort((a, b) => b.highlights.length - a.highlights.length);
}

export function searchTopics(query: string, topics = helpTopics()): SearchMatch<HelpTopic>[] {
  return search(topics, query, [['title', topic => topic.title], ['body', topic => topic.body]], topic => topic.keywords);
}

export function searchFAQ(query: string, entries = faqEntries()): SearchMatch<FaqEntry>[] {
  return search(entries, query, [['question', entry => entry.question], ['answer', entry => entry.answer]], entry => entry.keywords);
}
