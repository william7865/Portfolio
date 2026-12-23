import { score, type Sound } from '@/lib/palais/film';
import type { Steps } from '@/lib/palais/entrance';

/** Night wind, the groan of the doors, and the music of the emperor's entrance, synthesised. Starts on a click only. */
export function createAmbience(ctx: BaseAudioContext & Partial<Pick<AudioContext, 'suspend' | 'resume' | 'close'>> = new AudioContext()) {
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < len; i++) {
    brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    // Cross-fade the ends so the loop has no click
    const edge = Math.min(1, i / 4000, (len - i) / 4000);
    data[i] = brown * 3.2 * edge;
  }
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
  master.connect(ctx.destination);

  const voice = (type: BiquadFilterType, freq: number, q: number, gain: number) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start();
    return { f, g };
  };
  const wind = voice('bandpass', 420, 0.7, 0.16);
  const doors = voice('lowpass', 150, 4, 0);

  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const depth = ctx.createGain();
  depth.gain.value = 170;
  lfo.connect(depth).connect(wind.f.frequency);
  lfo.start();

  // ── The music of the film ─────────────────────────────────────────────────
  const music = ctx.createGain();
  music.gain.value = 0.8;
  music.connect(master);

  /** A large drum: a skin that drops as it is struck, and the stroke itself. */
  const drum = (at: number, force: number) => {
    const skin = ctx.createOscillator();
    skin.frequency.setValueAtTime(128, at);
    skin.frequency.exponentialRampToValueAtTime(46, at + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.75 * force, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.7 + 0.6 * force);
    skin.connect(g).connect(music);
    skin.start(at);
    skin.stop(at + 1.5);
    breath(at, 0.004, 0.09, 'lowpass', [900, 300], 0.5 * force);
  };
  /** Noise that rises and falls: a stroke, silk, a flight. */
  const breath = (at: number, rise: number, fall: number, type: BiquadFilterType, [from, to]: [number, number], gain: number, q = 0.8) => {
    const src = ctx.createBufferSource();
    src.buffer = hiss;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + rise + fall);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
    src.connect(f).connect(g).connect(music);
    src.start(at, Math.random() * 1.5);
    src.stop(at + rise + fall + 0.05);
  };
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const white = hiss.getChannelData(0);
  for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;

  // Low voices held under everything, opened little by little
  const voices = ctx.createGain();
  voices.gain.value = 0;
  const throat = ctx.createBiquadFilter();
  throat.type = 'lowpass';
  throat.frequency.value = 160;
  throat.Q.value = 1.2;
  throat.connect(voices).connect(music);
  for (const [f, detune] of [[55, -4], [55, 5], [82.4, 3], [110, -3], [164.8, 4]] as const) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.value = f > 100 ? 0.1 : 0.2;
    o.connect(g).connect(throat);
    o.start();
  }

  let notes: Sound[] | null = null;
  const strike = ({ kind, force }: Sound, at: number) => {
    if (kind === 'drum') drum(at, force);
    else if (kind === 'robes') for (let i = 0; i < 5; i++) breath(at + i * 0.38, 0.22, 0.5, 'bandpass', [2600 - i * 200, 1500], 0.035 * force);
    else if (kind === 'dragon') breath(at, 0.5, 2.3, 'bandpass', [240, 1500], 0.34 * force, 1.4);
    else if (kind === 'wind') {
      // It comes from the gate, and takes the lanterns one by one
      breath(at, 1.5, 1.1, 'bandpass', [260, 1100], 0.4 * force, 1.1);
      breath(at + 0.6, 1.1, 0.8, 'bandpass', [1400, 3200], 0.06 * force, 1.6);
    } else if (kind === 'hush') voices.gain.setTargetAtTime(0, at, 0.09);
    else if (kind === 'giant') {
      // The ground answers, and the voices rise again, wider than before
      const deep = ctx.createOscillator();
      deep.frequency.setValueAtTime(64, at);
      deep.frequency.exponentialRampToValueAtTime(29, at + 1.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.5 * force, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 2.8);
      deep.connect(g).connect(music);
      deep.start(at);
      deep.stop(at + 2.9);
      voices.gain.setTargetAtTime(0.3, at, 0.35);
      throat.frequency.setTargetAtTime(900, at, 0.25);
      throat.frequency.setTargetAtTime(420, at + 1.4, 1.6);
    } else if (kind === 'ash') for (let i = 0; i < 6; i++) breath(at + i * 0.36, 0.3, 1.1, 'bandpass', [3800 + i * 500, 6800], 0.028 * force, 2.2);
    else {
      voices.gain.setTargetAtTime(0, at + 0.8, 1.6);
      throat.frequency.setTargetAtTime(140, at + 0.4, 1.4);
    }
  };

  return {
    /** @param inside 0 outdoors, 1 in the hall  @param motion how fast the doors turn */
    set(inside: number, motion: number) {
      const now = ctx.currentTime;
      wind.g.gain.setTargetAtTime(0.16 - 0.12 * inside, now, 0.4);
      doors.g.gain.setTargetAtTime(Math.min(0.85, motion * 2.4), now, 0.08);
    },
    /** The music follows the film. @param e his seconds, or -1 when nothing plays @param at when that is, for the ears */
    film(e: number, steps: Steps | null, at = ctx.currentTime) {
      if (e < 0 || !steps) {
        if (notes) voices.gain.setTargetAtTime(0, at, 0.5);
        notes = null;
        return;
      }
      if (!notes) {
        // Joined in the middle, it does not catch up on what has been played
        notes = score(steps).filter((s) => s.at > e - 0.3);
        const left = steps.walk - e;
        voices.gain.setTargetAtTime(0.3, at, 1.8);
        throat.frequency.setTargetAtTime(620, at + Math.max(0, left - 5), 2.2);
      }
      while (notes.length && notes[0]!.at <= e) strike(notes.shift()!, at);
    },
    /** The tab is hidden, or back. */
    rest(hidden: boolean) {
      void (hidden ? ctx.suspend?.() : ctx.resume?.());
    },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      window.setTimeout(() => void ctx.close?.(), 900);
    }
  };
}
export type Ambience = ReturnType<typeof createAmbience>;
