import { createRandom } from './core/random';
import { soundAt } from './core/soundscape';
import type { ToggleState } from './core/toggle';

const GAINS = { roll: 0.32, rush: 0.2, rumble: 0.34, shimmer: 0.035 } as const;

function createVoices(context: AudioContext) {
  const master = new GainNode(context, { gain: 0 });
  const limiter = new DynamicsCompressorNode(context, { threshold: -10, ratio: 12 });
  master.connect(limiter).connect(context.destination);

  const random = createRandom(7);
  const buffer = new AudioBuffer({ length: context.sampleRate * 2, sampleRate: context.sampleRate });
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
  const noise = new AudioBufferSourceNode(context, { buffer, loop: true });
  noise.start();

  const voice = (): GainNode => {
    const gain = new GainNode(context, { gain: 0 });
    gain.connect(master);
    return gain;
  };
  const [roll, rush, rumble, shimmer] = [voice(), voice(), voice(), voice()];
  const rushFilter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 2000, Q: 0.7 });
  noise.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 170, Q: 2 })).connect(roll);
  noise.connect(rushFilter).connect(rush);
  const tone = (frequency: number, to: AudioNode): void => {
    const oscillator = new OscillatorNode(context, { frequency });
    oscillator.connect(to);
    oscillator.start();
  };
  for (const f of [49, 73.5]) tone(f, rumble);
  // Quintas apiladas, con un leve desajuste que las hace titilar.
  for (const f of [1174.7, 1177.5, 1760, 1764, 2637]) tone(f, shimmer);
  return { master, limiter, roll, rush, rushFilter, rumble, shimmer };
}

/** Sonido sintetizado. Arranca apagado y no crea nada hasta que se lo enciende. */
export function createSound() {
  let context: AudioContext | null = null;
  let voices: ReturnType<typeof createVoices> | null = null;
  let enabled = false;
  let last: ToggleState | null = null;

  const apply = (): void => {
    const audible = enabled && !document.hidden;
    if (audible && !context) {
      context = new AudioContext();
      voices = createVoices(context);
    }
    if (!context || !voices) return;
    voices.master.gain.setTargetAtTime(audible ? 0.8 : 0, context.currentTime, 0.03);
    void (audible ? context.resume() : context.suspend());
  };
  document.addEventListener('visibilitychange', apply);

  return {
    /** Hay que llamarla desde un gesto: los navegadores no dejan sonar sin uno. */
    set: (on: boolean): void => {
      enabled = on;
      apply();
    },
    isOn: (): boolean => enabled,
    update: (s: ToggleState, seconds: number): void => {
      const before = last ?? s;
      last = s;
      if (!context || !voices || !enabled || seconds <= 0) return;
      const now = soundAt(s.burst, (s.progress - before.progress) / seconds, (s.burst - before.burst) / seconds);
      for (const name of ['roll', 'rush', 'rumble', 'shimmer'] as const) {
        voices[name].gain.setTargetAtTime(now[name] * GAINS[name], context.currentTime, 0.05);
      }
      voices.rushFilter.frequency.setTargetAtTime(now.rushPitch, context.currentTime, 0.05);
    },
    /** Para medir en las pruebas. */
    output: () => (context && voices ? { context, node: voices.limiter } : null),
  };
}
