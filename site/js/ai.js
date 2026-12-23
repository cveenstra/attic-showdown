// The computer player: looks at the match like a person would, makes a small plan, and holds buttons for it. Its dice are a number it carries along,
// so the same start always plays the same way.
import { FIGHTERS, FULL, part } from './rules.js';
import { NOTHING, moveOf } from './sim.js';

/** Dice as a plain function: gives a number from 0 to 1 and the next seed. */
export const roll = (seed) => {
  const s = (seed + 0x6d2b79f5) | 0,
    a = Math.imul(s ^ (s >>> 15), 1 | s),
    b = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
  return [((b ^ (b >>> 14)) >>> 0) / 4294967296, s];
};

/** block = how often it sees a blow coming, pause = ticks it dawdles between plans, bold = how often it attacks when it could, special = how often it uses a full meter. */
export const LEVELS = Object.freeze({
  easy: Object.freeze({ name: 'EASY', block: 0.3, late: 8, pause: 20, bold: 0.56, special: 0.5 }),
  normal: Object.freeze({ name: 'NORMAL', block: 0.46, late: 5, pause: 14, bold: 0.68, special: 0.7 }),
  hard: Object.freeze({ name: 'HARD', block: 0.82, late: 2, pause: 3, bold: 0.9, special: 0.95 }),
});
export const newMind = (seed = 1) => ({ seed, plan: 'wait', left: 20, age: 0, saw: null });

/** Plans and how likely each is, by distance: near = arms reach, mid = one step away, far = the rest. */
const CHOICES = {
  homeowner: {
    near: [
      ['light', 30],
      ['jabhook', 24],
      ['heavy', 14],
      ['block', 14],
      ['retreat', 10],
      ['hopback', 8],
    ],
    mid: [
      ['approach', 38],
      ['heavy', 22],
      ['jumpin', 16],
      ['wait', 12],
      ['retreat', 12],
    ],
    far: [
      ['approach', 66],
      ['jumpin', 12],
      ['wait', 22],
    ],
  },
  squirrel: {
    near: [
      ['flurry', 38],
      ['light', 14],
      ['heavy', 14],
      ['block', 10],
      ['retreat', 14],
      ['hopback', 10],
    ],
    mid: [
      ['heavy', 28],
      ['approach', 32],
      ['jumpin', 22],
      ['retreat', 10],
      ['wait', 8],
    ],
    far: [
      ['approach', 60],
      ['jumpin', 24],
      ['wait', 16],
    ],
  },
};
const LASTS = {
  wait: 16,
  approach: 18,
  retreat: 18,
  block: 26,
  light: 12,
  jabhook: 30,
  flurry: 34,
  heavy: 30,
  special: 40,
  jumpin: 44,
  hopback: 40,
  duck: 16,
};

const pick = (list, n) => {
  const all = list.reduce((s, [, w]) => s + w, 0);
  return (
    list.reduce(
      ([at, found], [name, w]) => (found ? [at, found] : at + w > n * all ? [at, name] : [at + w, null]),
      [0, null],
    )[1] ?? list[0][0]
  );
};
/** The buttons of a plan at its age in ticks. `ahead` and `away` are the keys toward and away from the other. */
const hold = (plan, age, ahead, away, gap) => {
  const press = (key, ...at) => (at.some((t) => age >= t && age < t + 3) ? { [key]: true } : {});
  switch (plan) {
    case 'approach':
      return { [ahead]: gap > 84 };
    case 'retreat':
      return { [away]: true };
    case 'block':
    case 'duck':
      return { down: true };
    case 'light':
      return press('light', 0);
    case 'jabhook':
      return { ...press('light', 0), ...press('heavy', 8) };
    case 'flurry':
      return { ...press('light', 0, 8, 16), ...press('heavy', 25) };
    case 'heavy':
      return press('heavy', 0);
    case 'special':
      return press('special', 0);
    case 'jumpin':
      return { [ahead]: age < 8, ...press('up', 0), ...press(gap < 150 ? 'light' : 'heavy', 24) };
    case 'hopback':
      return { [away]: age < 8, ...press('up', 0) };
    default:
      return {};
  }
};

/** What the computer presses in this tick, and its mind for the next one. */
export function think(match, side, mind, level = LEVELS.normal) {
  const me = match.fighters[side],
    foe = match.fighters[1 - side],
    gap = Math.abs(foe.x - me.x),
    ahead = foe.x > me.x ? 'right' : 'left',
    away = ahead === 'right' ? 'left' : 'right';
  if (match.phase !== 'fight') return [NOTHING, { ...mind, plan: 'wait', left: 10, age: 0 }];
  const act = (m) => [
    { ...NOTHING, ...hold(m.plan, m.age, ahead, away, gap) },
    { ...m, age: m.age + 1, left: m.left - 1 },
  ];

  // A blow or an acorn on its way: decide once for each whether it is seen in time.
  const m = foe.act === 'attack' ? moveOf(foe) : null,
    blow =
      m &&
      part(m, foe.t) !== 'back' &&
      gap < (m.shots ? 700 : m.reach[1] + 60 + (m.step?.[1] ?? 0) * m.hit) &&
      foe.t >= Math.min(level.late, m.wind - 1)
        ? `${foe.move}${match.tick - foe.t}`
        : null;
  if (blow && mind.saw !== blow) {
    const [n, seed] = roll(mind.seed),
      saw = { ...mind, seed, saw: blow };
    if (n < level.block)
      return act({ ...saw, plan: 'duck', left: m.shots ? 78 : m.wind + m.hit - foe.t + 8, age: 0 });
    return act(saw);
  }
  if (mind.left > 0 && !(foe.act === 'dizzy' && mind.plan !== 'heavy' && mind.plan !== 'approach'))
    return act(mind);

  const [n, s1] = roll(mind.seed),
    [brave, s2] = roll(s1),
    [bit, seed] = roll(s2),
    mine = FIGHTERS[me.who],
    far = gap > 250,
    near = gap < mine.moves.light.reach[1] + 24;
  const go = (plan) =>
    act({ ...mind, seed, plan, left: Math.round(LASTS[plan] * (0.8 + bit * 0.5)), age: 0 });
  const down = foe.act === 'down' || foe.act === 'up' || foe.act === 'fly';
  if (down) return go(gap < 170 ? 'retreat' : 'wait');
  if (foe.act === 'dizzy') return go(gap > mine.moves.heavy.reach[1] ? 'approach' : 'heavy');
  if (me.meter >= FULL && brave < level.special && (me.who === 'squirrel' ? gap > 200 : gap < 230))
    return go('special');
  if (mind.plan !== 'pause' && brave > level.bold)
    return act({ ...mind, seed, plan: 'pause', left: Math.round(level.pause * (0.6 + bit)), age: 0 });
  const plan = pick(CHOICES[me.who][far ? 'far' : near ? 'near' : 'mid'], n);
  return go(plan === 'heavy' && !near && gap > mine.moves.heavy.reach[1] + 40 ? 'approach' : plan);
}
