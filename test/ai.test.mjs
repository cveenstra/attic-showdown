import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, newMind, roll, think } from '../site/js/ai.js';
import { newMatch } from '../site/js/sim.js';
import { begun, deep, duel, run } from './helpers.mjs';
const wins = (levels, n = 80) =>
  Array.from({ length: n }, (_, i) => duel(i + 1, levels)).filter(
    (m) => m.fighters[m.winner].who === 'homeowner',
  ).length / n;
test('the dice are fair and always the same for the same seed', () => {
  let s = 9,
    sum = 0;
  const seen = Array(10).fill(0);
  for (let i = 0; i < 5000; i++) {
    const [n, next] = roll(s);
    s = next;
    sum += n;
    seen[Math.floor(n * 10)]++;
  }
  assert.ok(Math.abs(sum / 5000 - 0.5) < 0.02);
  assert.ok(seen.every((c) => c > 400 && c < 600));
  assert.deepEqual(roll(3), roll(3));
});
test('the fight is even: neither side wins much more than half', () => {
  const share = wins(['normal', 'normal'], 120);
  assert.ok(share > 0.36 && share < 0.64, `the homeowner wins ${Math.round(share * 100)}%`);
});
test('a harder computer is really harder', () => {
  assert.ok(wins(['hard', 'easy']) > 0.9);
  assert.ok(wins(['easy', 'hard']) < 0.1);
  assert.ok(wins(['hard', 'normal']) > 0.7);
});
test('it does nothing before the bell and never changes the match or its own mind in place', () => {
  const m = deep(newMatch()),
    mind = deep(newMind(4)),
    [input] = think(m, 1, mind);
  assert.ok(Object.values(input).every((v) => !v));
  think(deep(begun({ x: 400 }, { x: 520 })), 1, mind);
});
test('it does not press against itself: never left and right at once', () => {
  for (let s = 1; s < 6; s++) {
    let mind = newMind(s),
      m = begun({ x: 300 }, { x: 760 });
    for (let i = 0; i < 900; i++) {
      const [input, next] = think(m, 1, mind, LEVELS.hard);
      mind = next;
      assert.ok(!(input.left && input.right));
      m = run(m, [1, [], Object.keys(input).filter((k) => input[k])]);
    }
  }
});
