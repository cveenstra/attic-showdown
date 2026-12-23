import { NOTHING, newMatch, step } from '../site/js/sim.js';
import { LEVELS, newMind, think } from '../site/js/ai.js';
export const deep = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deep);
  }
  return o;
};
export const press = (...keys) =>
  Object.freeze({ ...NOTHING, ...Object.fromEntries(keys.map((k) => [k, true])) });
/** Runs a match on: each entry is [ticks, keys of player 1, keys of player 2]. */
export const run = (match, ...parts) =>
  parts.reduce((m, [n, a = [], b = []]) => {
    for (let i = 0; i < n; i++) m = step(deep(m), [press(...a), press(...b)]);
    return m;
  }, match);
/** A fight that has begun, with changes to both fighters. */
export const begun = (a = {}, b = {}, whos = ['homeowner', 'squirrel']) => {
  const m = newMatch(...whos);
  return {
    ...m,
    phase: 'fight',
    t: 20,
    events: [],
    fighters: m.fighters.map((f, i) => ({ ...f, ...[a, b][i] })),
  };
};
/** Computer against computer, from a seed. `see` gets every match on the way. */
export function duel(seed, levels = ['normal', 'normal'], whos = ['homeowner', 'squirrel'], see = () => {}) {
  let m = newMatch(...whos),
    minds = [newMind(seed), newMind(seed * 7 + 3)],
    n = 0;
  while (m.phase !== 'over' && n++ < 40000) {
    const [i, x] = think(m, 0, minds[0], LEVELS[levels[0]]),
      [j, y] = think(m, 1, minds[1], LEVELS[levels[1]]);
    minds = [x, y];
    m = step(m, [i, j]);
    see(m);
  }
  return m;
}
