type Voice = {
  wave: 'sine' | 'triangle' | 'noise';
  pitch: number;
  endPitch: number;
  length: number;
  level: number;
  delay: number;
};

function pluck(pitch: number, length: number, level: number, delay = 0): Voice {
  return { wave: 'sine', pitch, endPitch: pitch, length, level, delay };
}

function knock(pitch: number, endPitch: number, length: number, level: number, delay = 0): Voice {
  return { wave: 'triangle', pitch, endPitch, length, level, delay };
}

function brush(pitch: number, endPitch: number, length: number, level: number, delay = 0): Voice {
  return { wave: 'noise', pitch, endPitch, length, level, delay };
}

const cues = {
  pickLed: [brush(2400, 1300, 0.038, 0.12), pluck(587, 0.13, 0.11), pluck(1175, 0.092, 0.037, 0.012)],
  pickJumper: [brush(1830, 610, 0.095, 0.21), knock(292, 221, 0.065, 0.11, 0.015)],
  pickPart: [brush(1710, 800, 0.051, 0.17), knock(445, 333, 0.065, 0.09)],
  pickSupply: [brush(1050, 540, 0.055, 0.19), knock(210, 133, 0.083, 0.15)],
  board: [knock(191, 96, 0.095, 0.21), brush(1450, 740, 0.055, 0.19, 0.028)],
  pin: [brush(2120, 1290, 0.029, 0.12), knock(511, 383, 0.039, 0.07)],
  seatLed: [brush(2810, 1130, 0.049, 0.22), pluck(740, 0.13, 0.13, 0.008), pluck(1480, 0.075, 0.036, 0.012)],
  seatJumper: [brush(2050, 870, 0.055, 0.24), knock(425, 220, 0.086, 0.16), brush(1730, 1070, 0.031, 0.085, 0.033)],
  seatPart: [brush(2070, 1010, 0.045, 0.2), knock(480, 255, 0.081, 0.14), brush(1550, 1050, 0.033, 0.12, 0.027)],
  lead: [brush(1570, 820, 0.062, 0.23), knock(280, 147, 0.09, 0.18)],
  leadsReady: [brush(1720, 850, 0.064, 0.22), knock(300, 147, 0.092, 0.18),
    pluck(294, 0.13, 0.08, 0.035), pluck(440, 0.17, 0.09, 0.076)],
  powerOn: [brush(1850, 990, 0.039, 0.17), knock(183, 147, 0.071, 0.16),
    pluck(294, 0.16, 0.11, 0.04), pluck(370, 0.19, 0.09, 0.091)],
  powerOff: [brush(1510, 670, 0.047, 0.19), knock(247, 123, 0.105, 0.18)],
  light: [pluck(587, 0.22, 0.13), pluck(740, 0.24, 0.105, 0.043),
    pluck(880, 0.32, 0.09, 0.092), pluck(1760, 0.18, 0.027, 0.097)],
  remove: [brush(1690, 490, 0.079, 0.18), knock(390, 244, 0.062, 0.095)],
  undo: [pluck(440, 0.093, 0.105), pluck(294, 0.13, 0.1, 0.057)],
  switchDown: [brush(2210, 1180, 0.036, 0.19), knock(262, 170, 0.059, 0.14)],
  switchUp: [brush(2540, 1680, 0.031, 0.13), knock(315, 265, 0.039, 0.085)],
  // Two falling tones for an overload warning.
  alert: [pluck(880, 0.14, 0.12), pluck(622, 0.2, 0.12, 0.15)],
  // A rising triad when a demo or example finishes loading.
  ready: [pluck(523, 0.16, 0.09), pluck(659, 0.18, 0.09, 0.07), pluck(784, 0.26, 0.1, 0.14)],
} satisfies Record<string, Voice[]>;

export type WorkbenchCue = keyof typeof cues;

const storageKey = 'deon.workbench-sound';
const volume = 0.62;
const silence = 0.0001;

export function isMuted(): boolean {
  try {
    return localStorage.getItem(storageKey) === 'off';
  } catch {
    return false;
  }
}

function createAudio() {
  const context = new AudioContext({ latencyHint: 'interactive' });
  const output = context.createGain();
  output.gain.value = volume;
  output.connect(context.destination);
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.15), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
  return { context, output, noise };
}

function playVoice({ context, output, noise }: ReturnType<typeof createAudio>, voice: Voice, start: number): void {
  const time = start + voice.delay;
  const end = time + voice.length;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(silence, time);
  envelope.gain.exponentialRampToValueAtTime(voice.level, time + (voice.wave === 'noise' ? 0.002 : 0.005));
  envelope.gain.exponentialRampToValueAtTime(voice.level * 0.34, time + voice.length * 0.27);
  envelope.gain.exponentialRampToValueAtTime(silence, end);
  envelope.connect(output);

  let source: AudioScheduledSourceNode;
  let filter: BiquadFilterNode | undefined;
  if (voice.wave === 'noise') {
    const pulse = context.createBufferSource();
    pulse.buffer = noise;
    filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.05;
    filter.frequency.setValueAtTime(voice.pitch, time);
    filter.frequency.exponentialRampToValueAtTime(voice.endPitch, end);
    pulse.connect(filter).connect(envelope);
    pulse.start(time, Math.random() * (noise.duration - voice.length));
    source = pulse;
  } else {
    const oscillator = context.createOscillator();
    oscillator.type = voice.wave;
    oscillator.frequency.setValueAtTime(voice.pitch, time);
    oscillator.frequency.exponentialRampToValueAtTime(voice.endPitch, end);
    oscillator.connect(envelope);
    oscillator.start(time);
    source = oscillator;
  }
  source.stop(end);
  source.onended = () => {
    source.disconnect();
    filter?.disconnect();
    envelope.disconnect();
  };
}

export function mountWorkbenchAudio(toggle: HTMLButtonElement) {
  let muted = isMuted();
  let audio: ReturnType<typeof createAudio> | undefined;
  let lastLight = -Infinity;
  type Tone = { hz: number; level: number };
  const oscillators = new Map<object, { oscillator: OscillatorNode; gain: GainNode }>();
  let tones: ReadonlyMap<object, Tone> = new Map();
  toggle.hidden = typeof AudioContext === 'undefined';
  toggle.setAttribute('aria-pressed', String(!muted));

  function play(cue: WorkbenchCue, delay = 0): void {
    if (muted || toggle.hidden) return;
    const requested = performance.now();
    if (cue === 'light' && requested - lastLight < 320) return;
    if (cue === 'light') lastLight = requested;
    try {
      audio ??= createAudio();
    } catch {
      return;
    }

    const engine = audio;
    const { context } = engine;
    const schedule = () => {
      if (muted || context.state !== 'running' || performance.now() - requested > 250) return;
      const start = context.currentTime + 0.006 + delay;
      for (const voice of cues[cue]) playVoice(engine, voice, start);
    };
    if (context.state === 'running') schedule();
    else void context.resume().then(schedule).catch(() => {});
  }

  function setTones(next: ReadonlyMap<object, Tone>): void {
    tones = next;
    if (!audio && next.size && !muted && !toggle.hidden) {
      try { audio = createAudio(); } catch { return; }
    }
    if (!audio) return;
    const { context, output } = audio;
    const time = context.currentTime;
    for (const [part, { oscillator, gain }] of oscillators) {
      if (!muted && next.has(part)) continue;
      gain.gain.setTargetAtTime(0, time, 0.008);
      oscillator.stop(time + 0.04);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillators.delete(part);
    }
    if (muted || !next.size) return;
    if (context.state === 'suspended') void context.resume().catch(() => {});
    for (const [part, { hz, level }] of next) {
      let voice = oscillators.get(part);
      if (!voice) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        gain.gain.value = 0;
        oscillator.frequency.value = hz;
        oscillator.connect(gain).connect(output);
        oscillator.start();
        voice = { oscillator, gain };
        oscillators.set(part, voice);
      }
      voice.oscillator.frequency.setTargetAtTime(hz, time, 0.012);
      voice.gain.gain.setTargetAtTime(0.035 * level, time, 0.015);
    }
  }

  toggle.addEventListener('click', () => {
    muted = !muted;
    toggle.setAttribute('aria-pressed', String(!muted));
    try {
      localStorage.setItem(storageKey, muted ? 'off' : 'on');
    } catch {
      // The toggle still works for this session when storage is unavailable.
    }
    if (audio) audio.output.gain.setTargetAtTime(muted ? 0 : volume, audio.context.currentTime, 0.012);
    if (!muted) play('pin');
    setTones(tones);
  });
  return { play, setTones };
}
