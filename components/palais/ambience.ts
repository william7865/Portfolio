/** Night wind, and the groan of the doors, synthesised. Starts on a click only. */
export function createAmbience() {
  const ctx = new AudioContext();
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

  return {
    /** @param inside 0 outdoors, 1 in the hall  @param motion how fast the doors turn */
    set(inside: number, motion: number) {
      const now = ctx.currentTime;
      wind.g.gain.setTargetAtTime(0.16 - 0.12 * inside, now, 0.4);
      doors.g.gain.setTargetAtTime(Math.min(0.85, motion * 2.4), now, 0.08);
    },
    /** The tab is hidden, or back. */
    rest(hidden: boolean) {
      void (hidden ? ctx.suspend() : ctx.resume());
    },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      window.setTimeout(() => void ctx.close(), 900);
    }
  };
}
export type Ambience = ReturnType<typeof createAmbience>;
