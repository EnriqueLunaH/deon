import { isMuted } from './workbench-audio';

// Sleep and nightmare sounds, synthesized so they need no audio files.
// They follow the same sound switch as the workbench.
type Engine = { context: AudioContext; output: GainNode; noise: AudioBuffer };

function distortion(amount: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = i * 2 / curve.length - 1;
    curve[i] = (1 + amount) * x / (1 + amount * Math.abs(x));
  }
  return curve;
}

export function createNightmareAudio() {
  let engine: Engine | undefined;
  const live = new Set<AudioScheduledSourceNode>();

  /** Call from a click or key press so the browser allows sound. */
  function wake(): Engine | undefined {
    if (isMuted() || typeof AudioContext === 'undefined') return;
    if (!engine) {
      try {
        const context = new AudioContext({ latencyHint: 'interactive' });
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.ratio.value = 8;
        const output = context.createGain();
        output.gain.value = 0.8;
        output.connect(limiter).connect(context.destination);
        const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
        engine = { context, output, noise };
      } catch {
        return;
      }
    }
    if (engine.context.state === 'suspended') void engine.context.resume().catch(() => {});
    return engine;
  }

  function track<T extends AudioScheduledSourceNode>(source: T, stop: number): T {
    live.add(source);
    source.stop(stop);
    source.onended = () => {
      live.delete(source);
      source.disconnect();
    };
    return source;
  }

  function envelope(context: AudioContext, start: number, attack: number, peak: number, release: number): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + release);
    return gain;
  }

  function noise(engine: Engine, start: number, length: number, filter: BiquadFilterType, from: number, to: number,
    gain: GainNode, q = 1): void {
    const { context, noise: buffer } = engine;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = filter;
    band.Q.value = q;
    band.frequency.setValueAtTime(from, start);
    band.frequency.exponentialRampToValueAtTime(to, start + length);
    source.connect(band).connect(gain).connect(engine.output);
    source.start(start, Math.random() * 1.5);
    track(source, start + length + 0.05);
  }

  function oscillator(engine: Engine, type: OscillatorType, start: number, length: number, gain: AudioNode): OscillatorNode {
    const node = engine.context.createOscillator();
    node.type = type;
    node.connect(gain);
    node.start(start);
    return track(node, start + length + 0.05);
  }

  function tone(engine: Engine, type: OscillatorType, start: number, length: number, from: number, to: number,
    gain: AudioNode): OscillatorNode {
    const node = oscillator(engine, type, start, length, gain);
    node.frequency.setValueAtTime(from, start);
    node.frequency.exponentialRampToValueAtTime(to, start + length);
    return node;
  }

  return {
    wake,
    /** Two low thumps per beat. */
    heartbeat(beats: number, interval: number, level = 0.7): void {
      const audio = wake();
      if (!audio) return;
      const now = audio.context.currentTime + 0.02;
      for (let beat = 0; beat < beats; beat++) {
        for (const [offset, scale] of [[0, 1], [0.2, 0.7]]) {
          const start = now + beat * interval + offset;
          const gain = envelope(audio.context, start, 0.012, level * scale, 0.2);
          gain.connect(audio.output);
          tone(audio, 'sine', start, 0.22, 68, 38, gain);
        }
      }
    },
    /** A low, beating drone with a thin whine above it. */
    drone(length: number): void {
      const audio = wake();
      if (!audio) return;
      const { context } = audio;
      const start = context.currentTime + 0.02;
      const swell = context.createGain();
      swell.gain.setValueAtTime(0.0001, start);
      swell.gain.exponentialRampToValueAtTime(0.32, start + length * 0.85);
      swell.gain.setValueAtTime(0.32, start + length - 0.04);
      swell.gain.exponentialRampToValueAtTime(0.0001, start + length);
      const low = context.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.setValueAtTime(140, start);
      low.frequency.exponentialRampToValueAtTime(520, start + length);
      low.connect(swell).connect(audio.output);
      for (const hz of [43.6, 46.2, 87.9]) tone(audio, 'sawtooth', start, length, hz, hz * 1.04, low);
      const whine = context.createGain();
      whine.gain.setValueAtTime(0.0001, start);
      whine.gain.exponentialRampToValueAtTime(0.018, start + length);
      whine.connect(audio.output);
      tone(audio, 'sine', start, length, 2900, 3400, whine);
      noise(audio, start, length, 'bandpass', 260, 420, envelope(context, start, length * 0.8, 0.09, length * 0.2), 0.7);
    },
    /** A burst of static, as when a light flickers. */
    stutter(level = 0.35): void {
      const audio = wake();
      if (!audio) return;
      const start = audio.context.currentTime + 0.005;
      noise(audio, start, 0.16, 'highpass', 1800, 4200, envelope(audio.context, start, 0.004, level, 0.15));
      const hum = envelope(audio.context, start, 0.004, level * 0.5, 0.14);
      hum.connect(audio.output);
      tone(audio, 'square', start, 0.15, 120, 118, hum);
    },
    /** The scream, a distorted howl over a falling boom. */
    scream(): void {
      const audio = wake();
      if (!audio) return;
      const { context } = audio;
      const start = context.currentTime + 0.005;
      const length = 1.15;
      noise(audio, start, length, 'bandpass', 900, 1700, envelope(context, start, 0.015, 0.95, length), 1.4);
      const shaper = context.createWaveShaper();
      shaper.curve = distortion(60);
      const voice = envelope(context, start, 0.02, 0.42, length);
      shaper.connect(voice).connect(audio.output);
      const vibrato = context.createOscillator();
      vibrato.frequency.value = 27;
      const depth = context.createGain();
      depth.gain.value = 55;
      vibrato.connect(depth);
      vibrato.start(start);
      track(vibrato, start + length);
      for (const hz of [330, 494, 712, 1046]) {
        const howl = oscillator(audio, 'sawtooth', start, length, shaper);
        howl.frequency.setValueAtTime(hz, start);
        howl.frequency.exponentialRampToValueAtTime(hz * 1.55, start + 0.16);
        howl.frequency.exponentialRampToValueAtTime(hz * 0.7, start + length);
        depth.connect(howl.frequency);
      }
      const boom = envelope(context, start, 0.006, 1, 0.9);
      boom.connect(audio.output);
      tone(audio, 'sine', start, 0.9, 150, 32, boom);
    },
    /** A sharp intake of breath, then a shaky exhale. */
    gasp(): void {
      const audio = wake();
      if (!audio) return;
      const { context } = audio;
      const start = context.currentTime + 0.01;
      const inhale = context.createGain();
      inhale.gain.setValueAtTime(0.0001, start);
      inhale.gain.exponentialRampToValueAtTime(0.42, start + 0.32);
      inhale.gain.exponentialRampToValueAtTime(0.0001, start + 0.46);
      noise(audio, start, 0.48, 'bandpass', 900, 2100, inhale, 0.9);
      for (let breath = 0; breath < 3; breath++) {
        const at = start + 0.8 + breath * 0.9;
        noise(audio, at, 0.6, 'bandpass', 1300, 700, envelope(context, at, 0.08, 0.13 - breath * 0.03, 0.5), 0.8);
      }
    },
    /** A few birds at dawn. */
    dawn(): void {
      const audio = wake();
      if (!audio) return;
      const { context } = audio;
      const start = context.currentTime + 0.3;
      for (let chirp = 0; chirp < 9; chirp++) {
        const at = start + chirp * 0.42 + Math.random() * 0.25;
        const pitch = 2600 + Math.random() * 1400;
        const gain = envelope(context, at, 0.01, 0.045, 0.09);
        gain.connect(audio.output);
        tone(audio, 'sine', at, 0.1, pitch, pitch * 1.35, gain);
      }
    },
    /** Cuts every sound at once, as at the moment of waking. */
    silence(): void {
      if (!engine) return;
      const now = engine.context.currentTime;
      for (const source of live) source.stop(now);
    },
  };
}
