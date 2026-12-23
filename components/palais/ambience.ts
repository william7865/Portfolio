import { SCORE, type Sound } from '@/lib/palais/film';

/** Night wind, the groan of the doors, and what one hears in the great hall, synthesised. Starts on a click only. */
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

  /** Noise that rises and falls: a breath, ash, a flight. */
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

  // A stone hall: every sound comes back, later and lower
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.43;
  const dulls = ctx.createBiquadFilter();
  dulls.type = 'lowpass';
  dulls.frequency.value = 1100;
  const again = ctx.createGain();
  again.gain.value = 0.42;
  echo.connect(dulls).connect(again).connect(echo);
  again.connect(music);

  // A note held under everything
  const voices = ctx.createGain();
  voices.gain.value = 0;
  const throat = ctx.createBiquadFilter();
  throat.type = 'lowpass';
  throat.frequency.value = 160;
  throat.Q.value = 1.2;
  throat.connect(voices).connect(music);
  for (const [f, detune] of [[43.65, -4], [43.65, 5], [65.4, 3], [87.3, -3], [130.8, 4]] as const) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.value = f > 80 ? 0.1 : 0.2;
    o.connect(g).connect(throat);
    o.start();
  }

  /** One bowed string: it leans into its note, and trembles once it is there. */
  const bowed = (at: number, f: number, long: number, gain: number, from = f) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(from, at);
    o.frequency.setTargetAtTime(f, at + 0.05, 0.09);
    const tremble = ctx.createOscillator();
    tremble.frequency.value = 5.1;
    const wide = ctx.createGain();
    wide.gain.setValueAtTime(0, at);
    wide.gain.linearRampToValueAtTime(f * 0.007, at + Math.min(1.1, long * 0.6));
    tremble.connect(wide).connect(o.frequency);
    const body = ctx.createBiquadFilter();
    body.type = 'bandpass';
    body.frequency.value = f * 2.4;
    body.Q.value = 0.7;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.28);
    g.gain.setValueAtTime(gain, at + Math.max(0.3, long - 0.4));
    g.gain.linearRampToValueAtTime(0.0001, at + long + 0.25);
    o.connect(body).connect(soft).connect(g);
    g.connect(song);
    for (const x of [o, tremble]) {
      x.start(at);
      x.stop(at + long + 0.3);
      strings.push(x);
    }
  };
  let strings: OscillatorNode[] = [];
  const song = ctx.createGain();
  song.gain.value = 1;
  song.connect(music);
  song.connect(echo);
  /** A slow song of our own, on five notes: [beats after the start, note above A3, how long]. */
  const SONG: readonly [number, number, number][] = [
    [0, 0, 2.6], [2.6, 3, 1.3], [3.9, 5, 2.7], [6.8, 3, 0.9], [7.7, 0, 0.9], [8.6, -2, 3], [12, 0, 1.2], [13.2, 3, 1.2],
    [14.4, 7, 3.2], [17.8, 5, 1], [18.8, 3, 1], [19.8, 5, 2.8], [22.9, 0, 1], [23.9, -2, 0.9], [24.8, 0, 3]
  ];

  /** The ground answers to his voice. */
  const deep = (at: number, force: number, [from, to]: [number, number] = [64, 29], long = 2.8) => {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long * 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.5 * force, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(music);
    o.start(at);
    o.stop(at + long + 0.1);
  };

  let notes: Sound[] | null = null;
  /** The film is over: all that is left of its music is the held note, very low, before the giant. */
  let after = false;
  const strike = ({ kind, force }: Sound, at: number) => {
    if (kind === 'drone') {
      voices.gain.setTargetAtTime(0.3, at, 0.8);
      throat.frequency.setTargetAtTime(420, at, 1.5);
      song.gain.setTargetAtTime(1, at, 0.05);
    } else if (kind === 'song') for (const [i, [after, note, long]] of SONG.entries()) {
      const pitch = (n: number) => 220 * Math.pow(2, n / 12);
      bowed(at + after, pitch(note), long, 0.085 * force, pitch(i ? note + Math.sign(SONG[i - 1]![1] - note) * 2 : note - 1));
    } else if (kind === 'giant') deep(at, force);
    else if (kind === 'dragon') {
      breath(at, 0.5, 2.3, 'bandpass', [240, 1500], 0.34 * force, 1.4);
      deep(at + 0.1, 0.5 * force, [120, 52], 2.2);
    } else if (kind === 'shards') for (let i = 0; i < 26; i++) {
      // Glass, very high, falling apart
      const o = ctx.createOscillator();
      const when = at + Math.pow(i / 26, 1.6) * 1.7;
      o.frequency.value = 1900 + ((i * 733) % 2600);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.02 * force, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.5);
      o.connect(g);
      g.connect(music);
      g.connect(echo);
      o.start(when);
      o.stop(when + 0.55);
    } else if (kind === 'ash') for (let i = 0; i < 6; i++) breath(at + i * 0.36, 0.3, 1.1, 'bandpass', [3800 + i * 500, 6800], 0.028 * force, 2.2);
    else if (kind === 'thunder') {
      deep(at, 1.1 * force, [90, 24], 3.4);
      breath(at, 0.01, 1.6, 'lowpass', [2600, 160], 0.5 * force);
      for (let i = 0; i < 7; i++) breath(at + 0.12 + i * 0.123, 0.004, 0.1, 'highpass', [2400 + ((i * 911) % 2000), 5200], 0.09 * force, 0.9);
      breath(at + 1.2, 0.1, 0.4, 'bandpass', [700, 4200], 0.12 * force, 1.2);
    } else {
      throat.frequency.setTargetAtTime(160, at + 0.2, 1.4);
      after = true;
    }
  };

  return {
    /** @param inside 0 outdoors, 1 in the palace  @param motion how fast the doors turn  @param before 0..1: one stands before the giant */
    set(inside: number, motion: number, before: number, now = ctx.currentTime) {
      if (after) voices.gain.setTargetAtTime(0.07 * before, now, 1.4);
      wind.g.gain.setTargetAtTime(0.16 - 0.12 * inside, now, 0.4);
      doors.g.gain.setTargetAtTime(Math.min(0.85, motion * 2.4), now, 0.08);
    },
    /** The music follows the film. @param e its seconds, or -1 when nothing plays @param at when that is, for the ears */
    film(e: number, at = ctx.currentTime) {
      if (e < 0) {
        // Left in the middle, it goes quiet
        if (notes?.length) {
          song.gain.setTargetAtTime(0, at, 0.3);
          throat.frequency.setTargetAtTime(160, at, 0.5);
          for (const x of strings) x.stop(at + 2);
          after = true;
        }
        if (notes) strings = [];
        notes = null;
        return;
      }
      if (!notes) after = false;
      // Joined in the middle, it does not catch up on what has been played
      notes ??= SCORE.filter((s) => s.at > e - 0.3);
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
