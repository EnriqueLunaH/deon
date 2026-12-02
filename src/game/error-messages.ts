import { tr } from './locale';

export interface ErrorExplanation {
  what: string;
  why: string;
  fix: string;
}

type Text = [english: string, spanish: string];
const messages: Record<string, [what: Text, why: Text, fix: Text]> = {
  SIM001: [['The simulator could not find a stable solution.', 'El simulador no encontró una solución estable.'],
    ['Some part is outside the range its model covers, or the wiring forms a loop with no defined voltage.', 'Alguna pieza está fuera del rango de su modelo, o el cableado forma un lazo sin voltaje definido.'],
    ['Undo the last change, or check the highlighted wiring and part values.', 'Deshaz el último cambio o revisa el cableado resaltado y los valores de las piezas.']],
  PWR001: [['The supply leads are shorted.', 'Los cables de la fuente están en corto.'],
    ['A wire or closed switch connects positive to negative with almost no resistance.', 'Un cable o interruptor cerrado une el positivo con el negativo casi sin resistencia.'],
    ['Remove or move the highlighted jumper or switch so current goes through a load.', 'Quita o mueve el cable o interruptor resaltado para que la corriente pase por una carga.']],
  PWR002: [['The supply is not fully connected.', 'La fuente no está conectada por completo.'],
    ['Current needs both the positive and the negative lead to make a loop.', 'La corriente necesita el cable positivo y el negativo para cerrar el lazo.'],
    ['Open Power source and place each lead on a free contact.', 'Abre Fuente y coloca cada cable en un contacto libre.']],
  PWR003: [['The supply output is off.', 'La salida de la fuente está apagada.'],
    ['The circuit is wired, but no voltage is applied.', 'El circuito está cableado pero no recibe voltaje.'],
    ['Choose Turn on in the power strip.', 'Elige Encender en la barra de la fuente.']],
  PWR004: [['The supply is limiting current.', 'La fuente está limitando la corriente.'],
    ['The load asks for more current than the limit you set.', 'La carga pide más corriente que el límite fijado.'],
    ['Add resistance in series, or raise the current limit if the parts allow it.', 'Agrega resistencia en serie o sube el límite si las piezas lo permiten.']],
  PWR005: [['Another source is driving the supply leads.', 'Otra fuente impulsa los cables de la fuente.'],
    ['The circuit raises the output above the setpoint, so the supply disconnects its driver.', 'El circuito eleva la salida por encima del valor fijado y la fuente desconecta su salida.'],
    ['Isolate the second source, or remove the path that feeds back into the supply.', 'Aísla la segunda fuente o quita la ruta que regresa hacia la fuente.']],
  NET001: [['A part has terminals on the same node.', 'Una pieza tiene terminales en el mismo nodo.'],
    ['Both ends sit on one strip or are joined by a jumper, so no current goes through the part.', 'Ambos extremos están en la misma tira o unidos por un cable, así que la corriente no pasa por la pieza.'],
    ['Move one terminal to a different strip.', 'Mueve un terminal a otra tira.']],
  NET002: [['A terminal is not connected to anything.', 'Un terminal no está conectado a nada.'],
    ['Its strip has no other part or supply lead, so the loop is open there.', 'Su tira no tiene otra pieza ni cable de la fuente, así que el lazo está abierto ahí.'],
    ['Add a jumper or move the part so the strip joins the rest of the circuit.', 'Agrega un cable o mueve la pieza para unir la tira al resto del circuito.']],
  OPEN001: [['No current is flowing: the circuit is open.', 'No circula corriente: el circuito está abierto.'],
    ['The supply is on, but there is no closed path from the positive lead back to the negative lead.', 'La fuente está encendida, pero no hay un camino cerrado del cable positivo al negativo.'],
    ['Check switch positions and look for a gap between strips. Use Continuity to trace the loop.', 'Revisa la posición de los interruptores y busca un hueco entre tiras. Usa Continuidad para seguir el lazo.']],
  LED001: [['An LED is reversed.', 'Un LED está invertido.'],
    ['Its cathode is at a higher voltage than its anode, so it blocks current.', 'Su cátodo tiene más voltaje que su ánodo, así que bloquea la corriente.'],
    ['Swap the LED terminals: the anode (+) goes toward the positive lead.', 'Invierte los terminales del LED: el ánodo (+) va hacia el positivo.']],
  LED002: [['An LED is overloaded.', 'Un LED está sobrecargado.'],
    ['More than 20 mA flows through it, or more than 5 V reverse voltage is applied.', 'Pasan más de 20 mA o recibe más de 5 V en inversa.'],
    ['Add a 220–330 Ω resistor in series, or lower the supply voltage.', 'Agrega una resistencia de 220–330 Ω en serie o baja el voltaje.']],
  DIO001: [['A diode is reverse-biased.', 'Un diodo tiene polarización inversa.'],
    ['Its banded cathode is at a higher voltage, so only leakage current flows.', 'Su cátodo marcado tiene más voltaje, así que solo circula corriente de fuga.'],
    ['Flip the diode if you expected it to conduct.', 'Invierte el diodo si esperabas que condujera.']],
  CAP001: [['An electrolytic capacitor is reversed.', 'Un capacitor electrolítico está invertido.'],
    ['Its negative terminal is at the higher voltage.', 'Su terminal negativo tiene el voltaje más alto.'],
    ['Swap its terminals so the striped side faces the negative lead.', 'Invierte sus terminales para que la franja vaya hacia el negativo.']],
  CAP002: [['A capacitor is over its voltage rating.', 'Un capacitor supera su voltaje nominal.'],
    ['The voltage across it is higher than it is built for.', 'Su voltaje es mayor que el que soporta.'],
    ['Lower the supply voltage or use a capacitor rated higher.', 'Baja el voltaje o usa un capacitor de mayor voltaje nominal.']],
  OP001: [['An LM358 input is outside its range.', 'Una entrada del LM358 está fuera de rango.'],
    ['Inputs must stay between V− and about V+ − 1.5 V.', 'Las entradas deben quedar entre V− y unos V+ − 1,5 V.'],
    ['Change the divider feeding the input, or raise V+.', 'Cambia el divisor de la entrada o sube V+.']],
  REG001: [['The LM7805 has little input headroom.', 'El LM7805 tiene poco margen de entrada.'],
    ['It needs about 7.5 V at its input to regulate 5 V.', 'Necesita unos 7,5 V de entrada para regular 5 V.'],
    ['Raise the input voltage.', 'Sube el voltaje de entrada.']],
  REG002: [['The LM7805 output is above its input.', 'La salida del LM7805 supera su entrada.'],
    ['A charged capacitor or another source pushes current backward.', 'Un capacitor cargado u otra fuente empuja corriente en sentido inverso.'],
    ['Add a reverse diode or remove the back-feeding source.', 'Agrega un diodo inverso o quita la fuente que retroalimenta.']],
  SNS001: [['The soil sensor supply is out of range.', 'La alimentación del sensor de suelo está fuera de rango.'],
    ['The module is specified for 3.3–5 V.', 'El módulo está especificado para 3,3–5 V.'],
    ['Set the supply between 3.3 V and 5 V.', 'Ajusta la fuente entre 3,3 V y 5 V.']],
  SAVE001: [['The circuit could not be saved.', 'No se pudo guardar el circuito.'],
    ['The browser refused to write to its storage.', 'El navegador no permitió escribir en su almacenamiento.'],
    ['Choose Retry. If it keeps failing, export the circuit as a file.', 'Elige Reintentar. Si sigue fallando, exporta el circuito a un archivo.']],
  SAVE002: [['Browser storage is full.', 'El almacenamiento del navegador está lleno.'],
    ['Other saved data uses the space this site is allowed.', 'Otros datos guardados ocupan el espacio permitido para este sitio.'],
    ['Export the circuit, then clear an old board you no longer need.', 'Exporta el circuito y vacía una protoboard que ya no necesites.']],
  UNDO001: [['The change could not be undone.', 'No se pudo deshacer el cambio.'],
    ['A contact it needs is now occupied by another part.', 'Un contacto que necesita ahora está ocupado por otra pieza.'],
    ['Choose Recover to reload the last saved bench, or clear the affected contacts.', 'Elige Recuperar para cargar la última mesa guardada o libera los contactos afectados.']],
  LOAD001: [['The file is not a Deon circuit.', 'El archivo no es un circuito de Deon.'],
    ['It is not valid JSON or it lacks the board data.', 'No es JSON válido o no tiene los datos de la protoboard.'],
    ['Choose a file exported from Deon with Download JSON.', 'Elige un archivo exportado desde Deon con Descargar JSON.']],
  LOAD002: [['The circuit is for a different breadboard.', 'El circuito es para otra protoboard.'],
    ['Its contacts do not match the active board model.', 'Sus contactos no coinciden con el modelo de la protoboard activa.'],
    ['Select a board of the same model, then import again.', 'Selecciona una protoboard del mismo modelo e importa de nuevo.']],
  LINK001: [['The shared link could not be opened.', 'No se pudo abrir el enlace compartido.'],
    ['The circuit data in the link is incomplete or damaged.', 'Los datos del circuito en el enlace están incompletos o dañados.'],
    ['Ask for the link again, or import the JSON file instead.', 'Pide el enlace de nuevo o importa el archivo JSON.']],
};

export const errorCodes = Object.keys(messages);

export function explainError(code: string): ErrorExplanation | undefined {
  const entry = messages[code];
  if (!entry) return;
  const [what, why, fix] = entry;
  return { what: tr(...what), why: tr(...why), fix: tr(...fix) };
}
