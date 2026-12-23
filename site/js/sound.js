// Every sound is a short recipe: a wave or noise that slides from one pitch to another and fades. No sound files.
const n = (from, to, time, gain, more = {}) => ({ wave: 'noise', from, to, time, gain, at: 0, ...more }),
  w = (wave, from, to, time, gain, at = 0) => ({ wave, from, to, time, gain, at });
export const SOUNDS = Object.freeze({
  lightSwing: [n(1900, 700, 0.08, 0.16)],
  heavySwing: [n(1000, 260, 0.17, 0.26)],
  hit: [n(2600, 380, 0.07, 0.42), w('triangle', 230, 70, 0.09, 0.5)],
  slam: [n(1800, 110, 0.2, 0.6), w('sine', 150, 36, 0.3, 0.9), w('square', 92, 38, 0.12, 0.16)],
  block: [w('square', 430, 290, 0.05, 0.14), n(4200, 2400, 0.04, 0.24)],
  break: [n(3200, 180, 0.42, 0.5), w('sawtooth', 320, 52, 0.42, 0.26)],
  jump: [w('square', 240, 540, 0.09, 0.08)],
  land: [n(320, 90, 0.09, 0.32)],
  thud: [w('sine', 92, 30, 0.26, 0.85), n(280, 60, 0.2, 0.5)],
  spit: [w('sine', 940, 300, 0.06, 0.24)],
  crack: [n(2800, 1100, 0.05, 0.34), w('square', 720, 280, 0.04, 0.08)],
  homeownerSpecial: [w('sawtooth', 98, 196, 0.34, 0.2), w('sawtooth', 147, 294, 0.34, 0.14)],
  squirrelSpecial: [0, 0.07, 0.14, 0.21, 0.28].map((at, i) =>
    w('sine', 2100 + i * 160, 3300, 0.05, 0.18, at),
  ),
  evicted: [w('square', 196, 196, 0.1, 0.2, 0.05), w('square', 147, 147, 0.34, 0.22, 0.17)],
  coin: [w('square', 988, 988, 0.07, 0.12), w('square', 1319, 1319, 0.34, 0.12, 0.07)],
  pick: [w('square', 440, 660, 0.05, 0.1)],
  empty: [w('square', 150, 120, 0.09, 0.1)],
  round: [w('square', 330, 330, 0.1, 0.12), w('square', 330, 330, 0.18, 0.12, 0.14)],
  fight: [w('square', 440, 440, 0.08, 0.13), w('square', 880, 880, 0.3, 0.13, 0.1)],
  ko: [w('sawtooth', 440, 50, 0.9, 0.26), n(2400, 80, 0.7, 0.4)],
  time: [w('triangle', 880, 880, 0.3, 0.3), w('triangle', 660, 660, 0.5, 0.3, 0.2)],
  win: [523, 659, 784, 1047].map((f, i) => w('square', f, f, i === 3 ? 0.4 : 0.11, 0.12, i * 0.12)),
});
/** Which recipe goes with an event of the fight. */
export const soundOf = (e) =>
  ({
    swing: e.move === 'light' || e.move === 'airLight' ? 'lightSwing' : 'heavySwing',
    hit: e.big ? 'slam' : 'hit',
    special: `${e.who}Special`,
  })[e.type] ?? (SOUNDS[e.type] ? e.type : null);

/** A player for the recipes. It stays silent until the first press, as browsers want. */
export function speaker(isOn) {
  let ctx = null,
    out = null,
    hiss = null;
  const wake = () => {
    if (!ctx) {
      const A = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!A) return;
      ctx = new A();
      out = ctx.createDynamicsCompressor();
      const all = ctx.createGain();
      all.gain.value = 0.7;
      out.connect(all).connect(ctx.destination);
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      let s = 1;
      for (let i = 0; i < d.length; i++) {
        s = (s * 16807) % 2147483647;
        d[i] = (s / 2147483647) * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  const play = (name) => {
    if (!ctx || !isOn() || ctx.state !== 'running') return;
    for (const r of SOUNDS[name] ?? []) {
      const t = ctx.currentTime + r.at,
        g = ctx.createGain();
      g.gain.setValueAtTime(r.gain, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + r.time);
      g.connect(out);
      if (r.wave === 'noise') {
        const s = ctx.createBufferSource(),
          f = ctx.createBiquadFilter();
        s.buffer = hiss;
        f.type = 'bandpass';
        f.Q.value = 0.8;
        f.frequency.setValueAtTime(r.from, t);
        f.frequency.exponentialRampToValueAtTime(r.to, t + r.time);
        s.connect(f).connect(g);
        s.start(t, (r.from % 7) / 10);
        s.stop(t + r.time);
      } else {
        const o = ctx.createOscillator();
        o.type = r.wave;
        o.frequency.setValueAtTime(r.from, t);
        o.frequency.exponentialRampToValueAtTime(r.to, t + r.time);
        o.connect(g);
        o.start(t);
        o.stop(t + r.time);
      }
    }
  };
  return Object.freeze({ wake, play });
}
