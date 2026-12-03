import { tr } from './locale';

export type LampGuideStep = 'accept' | 'travel' | 'follow' | 'approach' | 'open' | 'equip'
  | 'first' | 'second' | 'reverse' | 'reset' | 'power' | 'review' | 'test' | 'complete';

type Phrase = [english: string, spanish: string];
interface LampInstruction {
  step: number;
  title: Phrase;
  text: Phrase;
  action?: [target: string, label: Phrase];
}

const instructions: Record<LampGuideStep, LampInstruction> = {
  accept: {
    step: 1, title: ['A light went out', 'Una luz se apagó'],
    text: ['Accept the repair request for the lamp by your front door. You can also press M.',
      'Acepta el encargo de la lámpara de tu entrada. También puedes pulsar M.'],
    action: ['#repair-alert', ['Accept repair', 'Aceptar encargo']],
  },
  travel: {
    step: 2, title: ['Get to the service bench', 'Ve a la mesa de servicio'],
    text: ['Go straight to the bench with J, or follow the map and meet the robot on foot.',
      'Pulsa J para ir directo a la mesa o usa el mapa para encontrarte con el bot a pie.'],
    action: ['#repair-travel', ['Go to the bench', 'Ir a la mesa']],
  },
  follow: {
    step: 2, title: ['Follow the robot', 'Sigue al bot'],
    text: ['The robot knows where the bench is. Use E when you’re near it to start following.',
      'El bot conoce el camino a la mesa. Acércate y pulsa E para seguirlo.'],
    action: ['#repair-action', ['Follow the robot', 'Seguir al bot']],
  },
  approach: {
    step: 2, title: ['Approach the service bench', 'Acércate a la mesa de servicio'],
    text: ['Follow the map to the bench. When you’re close, you can open the breadboard with E.',
      'Sigue el mapa hasta la mesa. Cuando estés cerca, pulsa E para abrir la protoboard.'],
  },
  open: {
    step: 2, title: ['Open the repair breadboard', 'Abre la protoboard de reparación'],
    text: ['The lamp is already on the breadboard. Open it to find the break in the circuit.',
      'La lámpara ya está montada. Abre la protoboard para encontrar el corte del circuito.'],
    action: ['#repair-action', ['Open breadboard', 'Abrir protoboard']],
  },
  equip: {
    step: 3, title: ['Equip a jumper', 'Equipa un cable'],
    text: ['The lamp’s return path is open. A jumper will reconnect it to the negative lead.',
      'El retorno de la lámpara está abierto. Usa un cable para reconectarlo al negativo de la fuente.'],
    action: ['#repair-tool', ['Equip jumper', 'Equipar cable']],
  },
  first: {
    step: 4, title: ['Connect the first end', 'Conecta la primera punta'],
    text: ['Choose B5. It shares a strip with the lamp’s return terminal at A5.',
      'Elige B5. Comparte una tira con el retorno de la lámpara en A5.'],
    action: ['[data-contact="B5"]', ['Connect B5', 'Conectar B5']],
  },
  second: {
    step: 5, title: ['Close the return path', 'Cierra el retorno'],
    text: ['Choose C8. It shares a strip with the negative lead at B8, completing the circuit.',
      'Elige C8. Comparte una tira con el negativo en B8 y así se cierra el circuito.'],
    action: ['[data-contact="C8"]', ['Connect C8', 'Conectar C8']],
  },
  reverse: {
    step: 5, title: ['Close the return path', 'Cierra el retorno'],
    text: ['One end is already at C8. Choose B5 to connect it to the lamp’s return terminal.',
      'Una punta ya está en C8. Elige B5 para conectarla al retorno de la lámpara.'],
    action: ['[data-contact="B5"]', ['Connect B5', 'Conectar B5']],
  },
  reset: {
    step: 4, title: ['Start the jumper at B5', 'Empieza el cable en B5'],
    text: ['Equip the jumper again to clear the selected contact, then choose B5.',
      'Vuelve a equipar el cable para limpiar la selección y luego elige B5.'],
    action: ['#repair-tool', ['Equip jumper again', 'Volver a equipar']],
  },
  power: {
    step: 6, title: ['Turn on the power supply', 'Enciende la fuente'],
    text: ['The lamp needs power before you can test the repair.', 'La lámpara necesita alimentación antes de probar la reparación.'],
    action: ['#supply-output', ['Turn on', 'Encender']],
  },
  review: {
    step: 6, title: ['Check the circuit', 'Revisa el circuito'],
    text: ['Run the test to read the fault. Check the supply settings or undo unintended wiring changes.',
      'Ejecuta la prueba para leer el fallo. Revisa la configuración de la fuente o deshaz los cambios de cableado que no querías hacer.'],
    action: ['#repair-test-run', ['Test repair', 'Probar reparación']],
  },
  test: {
    step: 6, title: ['Test the repair', 'Prueba la reparación'],
    text: ['The circuit is closed. Run the test to check the lamp under power and return to the porch.',
      'El circuito está cerrado. Ejecuta la prueba para verificar la lámpara con corriente y volver a la entrada.'],
    action: ['#repair-test-run', ['Test repair', 'Probar reparación']],
  },
  complete: {
    step: 6, title: ['The porch lamp is on', 'La lámpara de la entrada está encendida'],
    text: ['Your jumper restored the return path. You can now see the working lamp on the house.',
      'Tu cable restableció el retorno. Ahora puedes ver la lámpara encendida en la casa.'],
  },
};

export function lampTutorialCopy(step: LampGuideStep) {
  const copy = instructions[step];
  const [target, label] = copy.action ?? [];
  return {
    progress: step === 'complete' ? tr('Repair guide complete', 'Guía de reparación completada')
      : tr(`Lamp repair · step ${copy.step} of 6`, `Reparación de la lámpara · paso ${copy.step} de 6`),
    title: tr(...copy.title),
    text: tr(...copy.text),
    target,
    action: label && tr(...label),
  };
}
