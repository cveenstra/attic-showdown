import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS, FULL, STAGE, TIMES, other, part } from '../site/js/rules.js';
import { newMatch, step } from '../site/js/sim.js';
import { ATLAS } from '../site/js/atlas.js';
import { look } from '../site/js/looks.js';
import { begun, deep, duel, press, run } from './helpers.mjs';

const close = (gap) => [{ x: 500 }, { x: 500 + gap }],
  events = (m, parts) => {
    const all = [];
    let now = m;
    for (const [n, a = [], b = []] of parts)
      for (let i = 0; i < n; i++) {
        now = step(deep(now), [press(...a), press(...b)]);
        all.push(...now.events);
      }
    return [now, all];
  };

test('the same start and the same buttons give the same fight, and no match is changed in place', () => {
  const a = duel(5),
    b = duel(5);
  assert.deepEqual(a, b);
  const m = deep(begun(...close(100))),
    before = JSON.stringify(m);
  step(m, [press('light'), press('right')]);
  assert.equal(JSON.stringify(m), before);
});
test('nobody can act before the bell, everybody can after it', () => {
  const m = run(newMatch(), [TIMES.fight - 1, ['right', 'light'], ['left']]);
  assert.equal(m.phase, 'ready');
  assert.deepEqual(
    m.fighters.map((f) => f.x),
    [380, 660],
  );
  const n = run(m, [6, ['right'], ['left']]);
  assert.equal(n.phase, 'fight');
  assert.ok(n.fighters[0].x > 380 && n.fighters[1].x < 660);
});
test('forty fights between computers keep every number in its limits and always show a picture that exists', () => {
  for (let s = 1; s <= 40; s++) {
    const end = duel(
      s,
      [['easy', 'normal', 'hard'][s % 3], 'normal'],
      s % 2 ? ['homeowner', 'squirrel'] : ['squirrel', 'homeowner'],
      (m) => {
        const [a, b] = m.fighters;
        for (const f of m.fighters) {
          const R = FIGHTERS[f.who];
          if (!(
            f.x >= STAGE.edge &&
            f.x <= STAGE.world - STAGE.edge &&
            f.y >= 0 &&
            f.y < 330 &&
            f.health >= 0 &&
            f.health <= R.health &&
            f.guard >= 0 &&
            f.guard <= FULL &&
            f.meter >= 0 &&
            f.meter <= FULL
          ))
            assert.fail(`out of its limits at tick ${m.tick}: ${JSON.stringify(f)}`);
          const [act, i] = look(f, (n) => ATLAS[f.who][n].length);
          if (!ATLAS[f.who][act]?.[i])
            assert.fail(`no picture ${f.who} ${act} ${i} for ${f.act} ${f.move} at ${f.t}`);
        }
        const standing = (f) => f.y === 0 && !['fly', 'down', 'up'].includes(f.act);
        if (
          standing(a) &&
          standing(b) &&
          m.phase === 'fight' &&
          Math.abs(a.x - b.x) < FIGHTERS[a.who].wide + FIGHTERS[b.who].wide - 14
        )
          assert.fail(`they stand in each other at tick ${m.tick}: ${a.x} ${b.x}`);
        if (
          Math.abs(a.x - b.x) > STAGE.view - 90 ||
          m.cam < 0 ||
          m.cam > STAGE.world - STAGE.view ||
          m.marks.length > 60 ||
          m.shots.length > 10
        )
          assert.fail(`the picture cannot hold this at tick ${m.tick}`);
      },
    );
    assert.equal(end.phase, 'over');
    assert.equal(end.fighters[end.winner].wins, 2);
  }
});
test('a jab lands within its reach and misses just beyond it', () => {
  const at = (gap) => run(begun(...close(gap)), [12, ['light']]).fighters[1].health,
    full = FIGHTERS.squirrel.health;
  assert.ok(at(140) < full);
  assert.equal(at(190), full);
});
test('one press is one blow: holding the button does not repeat it', () => {
  const [, all] = events(begun(...close(100)), [[90, ['light']]]);
  assert.equal(all.filter((e) => e.type === 'swing').length, 1);
});
test('a press just before a move ends still counts', () => {
  const m = FIGHTERS.homeowner.moves.light,
    all = m.wind + m.hit + m.back,
    [, seen] = events(begun({ x: 300 }, { x: 700 }), [[1, ['light']], [all - 5], [1, ['light']], [20]]);
  assert.equal(seen.filter((e) => e.type === 'swing').length, 2);
});
test('who blocks keeps the health but loses guard; without a break the guard comes back', () => {
  const m = run(begun(...close(100)), [14, ['light'], ['down']]),
    foe = m.fighters[1];
  assert.equal(foe.health, FIGHTERS.squirrel.health);
  assert.equal(foe.act, 'guarded');
  assert.equal(foe.guard, FULL - FIGHTERS.homeowner.moves.light.guard);
  assert.equal(run(m, [120]).fighters[1].guard, FULL);
});
test('blocking for ever breaks the guard and leaves you dizzy', () => {
  const [m, all] = events(begun({ ...close(100)[0] }, { ...close(100)[1], guard: 20 }), [
    [24, ['heavy'], ['down']],
  ]);
  assert.ok(all.some((e) => e.type === 'break'));
  assert.equal(m.fighters[1].act, 'dizzy');
  assert.ok(run(m, [TIMES.dizzy + 12]).fighters[1].guard > 90);
});
test('a special needs a full bar, uses it up, and says so when it is not full', () => {
  const [poor, a] = events(begun({ x: 500, meter: 50 }, { x: 640 }), [[4, ['special']]]);
  assert.ok(a.some((e) => e.type === 'empty'));
  assert.notEqual(poor.fighters[0].act, 'attack');
  const [rich, b] = events(begun({ x: 500, meter: FULL }, { x: 640 }), [[4, ['special']]]);
  assert.ok(b.some((e) => e.type === 'special'));
  assert.ok(rich.fighters[0].meter < 5);
});
test('Attic Eviction throws the squirrel across the room', () => {
  const [m, all] = events(begun({ x: 420, meter: FULL }, { x: 600 }), [[1, ['special']], [90]]);
  assert.ok(all.some((e) => e.type === 'evicted'));
  assert.ok(m.fighters[1].x > 700);
  assert.ok(m.fighters[1].health < FIGHTERS.squirrel.health - 20);
});
test('Acorn Barrage sends five acorns, and all five can be blocked', () => {
  const start = begun({ x: 200 }, { x: 760, meter: FULL }),
    [, all] = events(start, [[1, [], ['special']], [110]]);
  assert.equal(all.filter((e) => e.type === 'spit').length, 5);
  const [m, seen] = events(start, [
    [1, ['down'], ['special']],
    [130, ['down']],
  ]);
  assert.equal(seen.filter((e) => e.type === 'block').length, 5);
  assert.equal(
    m.fighters[0].health,
    FIGHTERS.homeowner.health - 5 * FIGHTERS.squirrel.moves.special.shots.chip,
  );
});
test('a blocked acorn costs a little health but never the last bit', () => {
  const [m] = events(begun({ x: 200, health: 1.2 }, { x: 760, meter: FULL }), [
    [1, ['down'], ['special']],
    [130, ['down']],
  ]);
  assert.equal(m.fighters[0].health, 1);
  assert.equal(m.phase, 'fight');
});
test('you can jump over an acorn, if you jump in time', () => {
  const fly = (wait) =>
    events(
      {
        ...begun({ x: 400 }, { x: 900 }),
        shots: [{ side: 1, who: 'squirrel', x: 700, y: 126, vx: -11.5, vy: 1, t: 0 }],
      },
      [[wait], [4, ['up']], [50]],
    )[0].fighters[0].health;
  assert.equal(fly(1), FIGHTERS.homeowner.health);
  assert.ok(fly(17) < FIGHTERS.homeowner.health);
});
test('an acorn flies through most of the attic', () => {
  const [m] = events(begun({ x: 200 }, { x: 760, meter: FULL }), [[1, [], ['special']], [120]]);
  assert.ok(m.fighters[0].health < FIGHTERS.homeowner.health - 10);
});
test('three quick claws in a row, never four', () => {
  const [, all] = events(begun({ x: 560 }, { x: 640 }), [
    ...Array.from({ length: 14 }, () => [[2, [], ['light']], [3]]).flat(),
  ]);
  const first = all.findIndex((e) => e.type === 'swing'),
    hits = all
      .slice(first)
      .filter((e) => e.type === 'hit')
      .map((e) => e.combo);
  assert.deepEqual(hits.slice(0, 3), [1, 2, 3]);
});
test('no string of hits goes on for ever: the seventh throws the other down', () => {
  const m = run(begun({ x: 500 }, { x: 590, combo: 6, act: 'hurt', stun: 40, t: 1 }), [10, ['light']]);
  assert.ok(['fly', 'down'].includes(m.fighters[1].act));
});
test('someone on the floor cannot be hit', () => {
  const down = begun({ x: 500 }, { x: 590, act: 'down', t: 1 });
  assert.equal(run(down, [14, ['heavy']]).fighters[1].health, FIGHTERS.squirrel.health);
});
test('two fists can land in the same tick, and both falling is a draw that is fought again', () => {
  const m = run(begun({ x: 500, health: 1 }, { x: 600, health: 1 }, ['homeowner', 'homeowner']), [
    8,
    ['light'],
    ['light'],
  ]);
  assert.equal(m.phase, 'ko');
  assert.equal(m.winner, 'draw');
  assert.deepEqual(
    m.fighters.map((f) => f.wins),
    [0, 0],
  );
  const next = run(m, [TIMES.ko + 20]);
  assert.equal(next.phase, 'ready');
  assert.equal(next.round, 2);
});
test('when the clock runs out, more health wins; equal health is a draw', () => {
  const late = (a, b) => run({ ...begun({ health: a, x: 300 }, { health: b, x: 800 }), clock: 2 }, [4]);
  assert.equal(late(60, 90).winner, 1);
  assert.equal(late(100, 20).winner, 0);
  assert.equal(late(100, 20).by, 'time');
  assert.equal(late(FIGHTERS.homeowner.health / 2, FIGHTERS.squirrel.health / 2).winner, 'draw');
});
test('best of three: two rounds won end the match, the bars start fresh, the special bar stays', () => {
  const m = run(begun({ x: 500, meter: 80 }, { x: 590, health: 1 }), [12, ['light']], [TIMES.ko + 30]);
  assert.equal(m.phase, 'ready');
  assert.deepEqual(
    m.fighters.map((f) => f.wins),
    [1, 0],
  );
  assert.equal(m.fighters[1].health, FIGHTERS.squirrel.health);
  assert.ok(m.fighters[0].meter >= 80);
  const over = run(begun({ x: 500, wins: 1 }, { x: 590, health: 1 }), [12, ['light']], [TIMES.ko + 30]);
  assert.equal(over.phase, 'over');
  assert.equal(over.winner, 0);
  assert.equal(over.fighters[0].act, 'win');
});
test('nobody walks out of the picture, however hard both try', () => {
  const m = run(begun({ x: 420 }, { x: 620 }), [260, ['left'], ['right']]),
    [a, b] = m.fighters;
  assert.ok(b.x - a.x <= STAGE.apart + 1, `${b.x - a.x} apart`);
  assert.ok(a.x - m.cam > 40 && b.x - m.cam < STAGE.view - 40, `at ${a.x - m.cam} and ${b.x - m.cam}`);
});
test('with the back to the wall the one who hits is pushed away', () => {
  const x = STAGE.world - STAGE.edge,
    m = run(begun({ x: x - 90 }, { x }), [14, ['light']]);
  assert.ok(m.fighters[1].x > x - 2 && m.fighters[0].x < x - 90);
});
test('both always look at each other when they are free to move', () => {
  const m = run(begun({ x: 400 }, { x: 470 }), [3], [4, ['up', 'right']], [70, ['right']], [30]);
  const [a, b] = m.fighters;
  assert.equal(a.face, Math.sign(b.x - a.x));
  assert.equal(b.face, Math.sign(a.x - b.x));
});
test('every move is a whole one', () => {
  for (const [who, R] of Object.entries(FIGHTERS)) {
    assert.equal(other(other(who)), who);
    for (const [name, m] of Object.entries(R.moves)) {
      assert.ok(m.wind > 0 && m.hit > 0 && m.back > 0, `${who} ${name}`);
      assert.equal(part(m, m.wind - 1), 'wind');
      assert.equal(part(m, m.wind), 'hit');
      assert.equal(part(m, m.wind + m.hit), 'back');
      assert.ok(
        m.then.every((n) => R.moves[n]),
        `${who} ${name} leads to a move that is not there`,
      );
      if (!m.shots) assert.ok(m.reach[0] < m.reach[1] && m.span[0] < m.span[1] && m.damage > 0);
    }
  }
});
test('what hits is what you see: every hit box ends where the fist, boot, claw or tail ends in the picture', () => {
  for (const [who, R] of Object.entries(FIGHTERS))
    for (const [name, m] of Object.entries(R.moves)) {
      if (m.shots) continue;
      const ends = ATLAS[who][`${name}Hit`].map(([, , w, , dx]) => dx + w),
        far = Math.max(...ends);
      assert.ok(
        Math.abs(far - m.reach[1]) <= 26,
        `${who} ${name}: the box ends at ${m.reach[1]}, the picture at ${far}`,
      );
    }
});
