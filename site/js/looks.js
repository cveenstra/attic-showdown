// What the picture shows for a match: which frame of which fighter, which words, which numbers in the bars. Plain functions, no canvas.
import { FIGHTERS, FULL, TIMES, part } from './rules.js';
import { moveOf } from './sim.js';
const { floor, min, max, ceil } = Math;

const WAIT = { homeowner: 9, squirrel: 6 },
  STEP = { homeowner: 5, squirrel: 4 };
/** [act, number]: the frame a fighter shows now. */
export function look(f, count = (act) => ({ idle: 8, walk: 8, dizzy: 6, win: 6 })[act] ?? 1) {
  const cycle = (act, ticks, back = false) => {
    const n = count(act),
      i = floor(f.t / ticks) % n;
    return [act, back ? n - 1 - i : i];
  };
  switch (f.act) {
    case 'walk':
      return cycle('walk', STEP[f.who]);
    case 'back':
      return cycle('walk', STEP[f.who] + 1, true);
    case 'crouch':
    case 'land':
      return ['crouch', 0];
    case 'air':
      return f.vy > 5 ? ['rise', 0] : f.vy > -4 ? ['top', 0] : ['fall', 0];
    case 'block':
      return ['block', 0];
    case 'guarded':
      return ['block', f.t < 7 ? 1 : 0];
    case 'attack': {
      const m = moveOf(f),
        now = part(m, f.t),
        at = f.t - (now === 'wind' ? 0 : now === 'hit' ? m.wind : m.wind + m.hit),
        long = now === 'back' && f.move.startsWith('air') ? 40 : m[now];
      const act = f.move + { wind: 'Wind', hit: 'Hit', back: 'Back' }[now],
        n = count(act);
      if (m.shots && now === 'hit') return [act, at % m.shots.every < 5 ? 0 : n - 1];
      return [act, min(n - 1, floor((at / long) * n))];
    }
    case 'hurt': {
      const act = f.gut ? 'gut' : 'hurt';
      return [act, f.t < f.stun * 0.6 ? 0 : count(act) - 1];
    }
    case 'dizzy':
      return cycle('dizzy', 8);
    case 'fly':
      return ['fly', f.vy > 1 ? 0 : count('fly') - 1];
    case 'down':
      return ['down', 0];
    case 'up':
      return ['up', f.t < TIMES.up / 2 ? 0 : count('up') - 1];
    case 'win':
      return cycle('win', 7);
    default:
      return cycle('idle', WAIT[f.who]);
  }
}

/** The big words over the picture: { text, age, style }, or nothing. */
export function words(match) {
  const { phase, t, winner, by, fighters } = match,
    last = fighters.every((f) => f.wins === 1);
  if (phase === 'ready')
    return t < TIMES.round
      ? { text: last ? 'FINAL ROUND' : `ROUND ${match.round}`, age: t, style: 'round' }
      : { text: 'FIGHT!', age: t - TIMES.round, style: 'fight' };
  if (phase === 'fight')
    return t < 14 ? { text: 'FIGHT!', age: t + TIMES.fight - TIMES.round, style: 'fight' } : null;
  if (phase !== 'ko') return null;
  if (t < 96)
    return {
      text: by === 'time' ? 'TIME!' : by === 'eviction' ? 'EVICTED!' : by === 'acorns' ? 'STASHED!' : 'K.O.!',
      age: t,
      style: by === 'eviction' ? 'stamp' : 'ko',
    };
  if (winner === 'draw') return { text: 'DRAW!', age: t - 96, style: 'round' };
  return fighters[winner].health >= FIGHTERS[fighters[winner].who].health
    ? { text: 'PERFECT!', age: t - 96, style: 'fight' }
    : { text: `${FIGHTERS[fighters[winner].who].name} WINS`, age: t - 96, style: 'round' };
}
/** The numbers of the bars, 0 to 100, for both players, and the seconds left. */
export const gauges = (match) => ({
  clock: ceil(match.clock / 60),
  sides: match.fighters.map((f) => ({
    who: f.who,
    name: FIGHTERS[f.who].name,
    special: FIGHTERS[f.who].special,
    health: max(0, Math.round((f.health / FIGHTERS[f.who].health) * 1000) / 10),
    guard: Math.round((f.guard / FULL) * 100),
    meter: floor((f.meter / FULL) * 100),
    wins: f.wins,
    combo: [match.fighters[1 - f.side]].map((foe) =>
      foe.act === 'hurt' || foe.act === 'fly' ? foe.combo : 0,
    )[0],
  })),
});

/** The picture shakes a few dots, less and less. */
export const tremble = ({ shake, tick }) => [
  Math.round(shake * (tick % 2 ? 1 : -1) * 0.7),
  Math.round(shake * (tick % 4 < 2 ? 0.45 : -0.45)),
];
/** Loose bits (fur, lint, crumbs) of one mark at its age: [right, up, size, tone]. */
export const bits = ({ kind, t, n }, count = kind === 'crumbs' ? 7 : 9) =>
  Array.from({ length: count }, (_, i) => {
    const r = (k) => {
        const s = Math.sin((n % 977) * 12.9 + i * 78.2 + k * 37.7) * 43758.5;
        return s - floor(s);
      },
      a = r(1) * Math.PI * 2,
      v = 1.4 + r(2) * 3,
      drag = kind === 'crumbs' ? 1 : (1 - 0.93 ** t) / 0.07 / Math.max(1, t);
    return [
      Math.cos(a) * v * t * drag,
      (Math.sin(a) * v + 1.6) * t * drag - (kind === 'crumbs' ? 0.16 : 0.035) * t * t,
      2 + floor(r(3) * 3),
      floor(r(4) * 3),
    ];
  });
