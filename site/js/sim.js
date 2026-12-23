// The fight as plain functions: `step` takes a match and what both players hold down, and gives the next match. Nothing here is changed in place,
// nothing reads a clock or rolls real dice, so the same inputs always give the same fight.
import { FIGHTERS, FULL, STAGE, TIMES, part } from './rules.js';
const { abs, max, min, sign, sin } = Math,
  clamp = (v, a, b) => max(a, min(b, v));

export const NOTHING = Object.freeze({
  left: false,
  right: false,
  up: false,
  down: false,
  light: false,
  heavy: false,
  special: false,
});
export const rules = (f) => FIGHTERS[f.who];
export const moveOf = (f) => rules(f).moves[f.move];

const fighter = (who, side, wins = 0, meter = 0) => ({
  who,
  side,
  x: side ? 660 : 380,
  y: 0,
  vx: 0,
  vy: 0,
  face: side ? -1 : 1,
  health: FIGHTERS[who].health,
  meter,
  guard: FULL,
  wins,
  act: 'idle',
  t: 0,
  move: null,
  landed: false,
  row: 0,
  combo: 0,
  gut: false,
  stun: 0,
  safe: 0,
  rest: 0,
  held: NOTHING,
  asked: null,
});
const round = (whos, wins, meters, n) => ({
  phase: 'ready',
  t: 0,
  round: n,
  clock: TIMES.clock,
  fighters: whos.map((who, i) => fighter(who, i, wins[i], meters[i])),
  shots: [],
  marks: [],
  freeze: 0,
  shake: 0,
  swing: [0, 0],
  cam: (STAGE.world - STAGE.view) / 2,
  winner: null,
  by: null,
  events: [{ type: 'round', n }],
});
export const newMatch = (who1 = 'homeowner', who2 = 'squirrel') => ({
  tick: 0,
  ...round([who1, who2], [0, 0], [30, 30], 1),
});

const start = (f, act, more = {}) => ({ ...f, act, t: 0, ...more });
const FREE = ['idle', 'walk', 'back', 'block'],
  onFloor = (f) => f.y <= 0;
export const canBeHit = (f) => f.safe <= 0 && !['fly', 'down', 'up', 'win'].includes(f.act);
const ready = (f, name) => {
  const m = rules(f).moves[name];
  return !m.cost || f.meter >= m.cost;
};

/** Begins a move, or gives the fighter back as it is when the meter is not full. */
function attack(f, name, events) {
  const air = !onFloor(f),
    move = air ? (name === 'light' ? 'airLight' : 'airHeavy') : name;
  if (!ready(f, move)) {
    events.push({ type: 'empty', side: f.side });
    return { ...f, asked: null };
  }
  const m = rules(f).moves[move];
  if (m.cost) events.push({ type: 'special', side: f.side, who: f.who });
  return start(f, 'attack', {
    move,
    landed: false,
    asked: null,
    meter: f.meter - (m.cost ?? 0),
    row: f.act === 'attack' && f.move === move ? f.row + 1 : 1,
    vx: air ? f.vx : 0,
  });
}

/** What a fighter does by itself in one tick: reads the buttons, moves on in its act. New shots, marks and events go into `out`. */
function live(f0, foe, input, out) {
  const R = rules(f0),
    pressed = ['special', 'heavy', 'light'].find((k) => input[k] && !f0.held[k]),
    toward = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const asked = pressed
    ? { move: pressed, left: TIMES.ask }
    : f0.asked && f0.asked.left > 1
      ? { ...f0.asked, left: f0.asked.left - 1 }
      : null;
  const f = {
    ...f0,
    t: f0.t + 1,
    held: input,
    asked,
    safe: max(0, f0.safe - 1),
    rest: max(0, f0.rest - 1),
    guard:
      f0.act !== 'block' && f0.act !== 'guarded' && f0.act !== 'dizzy' && f0.rest === 0
        ? min(FULL, f0.guard + 0.4)
        : f0.guard,
    meter: min(FULL, f0.meter + 0.1),
  };
  const slide = (k) => (abs(f.vx * k) < 0.1 ? 0 : f.vx * k);
  const free = () => {
    const g = { ...f, face: sign(foe.x - f.x) || f.face, combo: 0 };
    if (asked) return attack(g, asked.move, out.events);
    if (input.up) return start(g, 'crouch', { vx: 0, drift: toward });
    if (input.down) return g.act === 'block' ? { ...g, vx: slide(0.7) } : start(g, 'block', { vx: 0 });
    if (toward) {
      const act = toward === g.face ? 'walk' : 'back',
        vx = toward * (act === 'walk' ? R.ahead : R.back);
      return g.act === act ? { ...g, vx } : start(g, act, { vx });
    }
    return g.act === 'idle' ? { ...g, vx: slide(0.6) } : start(g, 'idle', { vx: slide(0.6) });
  };
  const fallen = (g) => g.y <= 0 && g.vy <= 0,
    flying = { ...f, vy: f.vy - R.fall };
  const puff = (n = 1) => out.marks.push({ kind: 'dust', x: f.x, y: 0, t: 0, n });
  switch (f.act) {
    case 'idle':
    case 'walk':
    case 'back':
    case 'block':
      return free();
    case 'land':
      return f.t >= TIMES.land || asked ? free() : { ...f, vx: slide(0.5) };
    case 'crouch':
      if (f.t < TIMES.crouch) return f;
      out.events.push({ type: 'jump', who: f.who });
      puff();
      return start(f, 'air', { vy: R.leap, vx: f.drift * R.drift });
    case 'air':
      if (fallen(flying)) {
        out.events.push({ type: 'land' });
        puff();
        return start(f, 'land', { y: 0, vy: 0, vx: 0 });
      }
      return asked && f.y > 26 ? attack(flying, asked.move, out.events) : flying;
    case 'attack': {
      const m = moveOf(f),
        now = part(m, f.t),
        air = f.move.startsWith('air');
      if (
        f.landed &&
        asked &&
        m.then.includes(asked.move) &&
        (asked.move !== f.move || f.row < m.row) &&
        ready(f, asked.move)
      )
        return attack(f, asked.move, out.events);
      if (f.t === max(1, m.wind - 2)) out.events.push({ type: 'swing', who: f.who, move: f.move });
      if (air) {
        if (fallen(flying)) {
          out.events.push({ type: 'land' });
          puff();
          return start(f, 'land', { y: 0, vy: 0, vx: 0 });
        }
        return m.dive && f.t === m.wind ? { ...flying, vx: m.dive[0] * f.face, vy: m.dive[1] } : flying;
      }
      if (m.shots && now === 'hit' && (f.t - m.wind) % m.shots.every === 0) {
        const n = (f.t - m.wind) / m.shots.every;
        out.shots.push({
          side: f.side,
          who: f.who,
          x: f.x + m.shots.from[0] * f.face,
          y: m.shots.from[1] + (n % 2 ? -10 : 6),
          vx: m.shots.speed * f.face,
          vy: [1, -0.2, 1.6, 0.2, 0.8][n % 5],
          t: 0,
        });
        out.events.push({ type: 'spit' });
      }
      if (f.t >= m.wind + m.hit + m.back) return free();
      return { ...f, vx: now === 'back' ? slide(0.72) : m.step[now === 'wind' ? 0 : 1] * f.face };
    }
    case 'hurt':
    case 'guarded':
      return f.t < f.stun
        ? { ...f, vx: slide(0.86) }
        : f.act === 'guarded' && input.down
          ? start(f, 'block', { vx: 0 })
          : free();
    case 'dizzy':
      return f.t < TIMES.dizzy ? { ...f, vx: slide(0.86) } : { ...free(), guard: FULL };
    case 'fly':
      if (!fallen(flying)) return flying;
      out.events.push({ type: 'thud' });
      puff(2);
      return start(f, 'down', { y: 0, vy: 0, vx: f.vx * 0.5 });
    case 'down':
      return f.t < TIMES.down || f.health <= 0 ? { ...f, vx: slide(0.84) } : start(f, 'up', { vx: 0 });
    case 'up':
      return f.t < TIMES.up ? f : { ...free(), safe: TIMES.safe };
    default:
      return { ...f, vx: slide(0.8) };
  }
}

/** Moves both, keeps them on the stage, out of each other and within one picture. */
function place(before, after) {
  const lo = STAGE.edge,
    hi = STAGE.world - STAGE.edge,
    moved = after.map((f) => ({
      ...f,
      x: clamp(f.x + f.vx, lo, hi),
      y: max(0, f.y + f.vy * (onFloor(f) && f.vy <= 0 ? 0 : 1)),
    })),
    [a, b] = moved;
  const solid = (f) => f.act !== 'down' && f.act !== 'fly',
    room = rules(a).wide + rules(b).wide,
    dx = b.x - a.x,
    over = room - abs(dx);
  const split =
    over > 0 && solid(a) && solid(b) && abs(a.y - b.y) < 110
      ? (() => {
          const way = sign(dx) || 1,
            ax = clamp(a.x - (way * over) / 2, lo, hi),
            bx = clamp(b.x + (way * over) / 2, lo, hi),
            left = room - abs(bx - ax);
          return left > 0.01
            ? [
                ax === a.x - (way * over) / 2 ? ax - way * left : ax,
                bx === b.x + (way * over) / 2 ? bx + way * left : bx,
              ]
            : [ax, bx];
        })()
      : [a.x, b.x];
  const wide = abs(split[1] - split[0]) > STAGE.apart,
    held = wide
      ? split.map((x, i) => (abs(x - split[1 - i]) > abs(before[i].x - split[1 - i]) ? before[i].x : x))
      : split;
  return moved.map((f, i) => ({ ...f, x: clamp(held[i], lo, hi) }));
}

const boxOf = (f, m) => ({
  x0: f.face > 0 ? f.x + m.reach[0] : f.x - m.reach[1],
  x1: f.face > 0 ? f.x + m.reach[1] : f.x - m.reach[0],
  y0: f.y + m.span[0],
  y1: f.y + m.span[1],
});
const bodyOf = (f) => ({
  x0: f.x - rules(f).wide,
  x1: f.x + rules(f).wide,
  y0: f.y,
  y1: f.y + rules(f).tall,
});
const meet = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
/** The move that lands on `foe` in this tick, if any: from a fist, a boot or a tail. */
export const strike = (f, foe) => {
  if (f.act !== 'attack' || f.landed) return null;
  const m = moveOf(f);
  return part(m, f.t) === 'hit' && !m.shots && canBeHit(foe) && meet(boxOf(f, m), bodyOf(foe)) ? m : null;
};

/** What a hit does to the one who takes it. */
function take(f, m, way, out, at) {
  const blocks = (f.act === 'block' || f.act === 'guarded') && f.face === -way,
    spot = { x: clamp(at[0], f.x - 30, f.x + 30), y: clamp(at[1], f.y + 30, f.y + rules(f).tall - 20) };
  if (blocks) {
    const guard = f.guard - m.guard,
      health = max(1, f.health - (m.chip ?? 0));
    out.marks.push({ kind: 'guard', ...spot, t: 0, n: 0 });
    if (guard <= 0) {
      out.events.push({ type: 'break', side: f.side });
      out.marks.push({ kind: 'slam', ...spot, t: 0, n: 0 });
      return start(f, 'dizzy', { guard: 0, health, vx: way * m.push, combo: 0 });
    }
    out.events.push({ type: 'block' });
    return start(f, 'guarded', { guard, health, stun: m.hold, vx: way * m.push * 0.8, rest: 50 });
  }
  const combo = f.combo + 1,
    damage = m.damage * max(0.5, 1 - 0.1 * (combo - 1)),
    health = max(0, f.health - damage),
    big = m.knock || m.stop >= 7,
    down = health <= 0 || m.knock || !onFloor(f) || combo >= 7;
  out.events.push({ type: 'hit', big: !!big, who: f.who, side: f.side, damage, combo });
  out.marks.push(
    { kind: big ? 'slam' : 'hit', ...spot, t: 0, n: 0 },
    { kind: f.who === 'squirrel' ? 'fur' : 'lint', ...spot, t: 0, n: out.tick },
  );
  const hurt = { health, combo, meter: min(FULL, f.meter + damage * 0.8), face: -way, rest: 40, asked: null };
  return down
    ? start(f, 'fly', {
        ...hurt,
        vx: way * (health <= 0 ? 7 : m.knock ? 8.5 : 4.5),
        vy: health <= 0 ? 10.5 : (m.knock ?? 7.5),
        y: max(f.y, 1),
      })
    : start(f, 'hurt', { ...hurt, gut: !!m.low, stun: m.stun, vx: way * m.push });
}

const LIFE = { hit: 14, slam: 20, guard: 14, dust: 25, fur: 44, lint: 44, crumbs: 30 };
const decay = (marks) => marks.map((m) => ({ ...m, t: m.t + 1 })).filter((m) => m.t < LIFE[m.kind]);
/** The bulb swings on its cord like a pendulum: [angle, speed], pushed by heavy hits. */
const swing = ([a, v], kick) => {
  const w = (v - sin(a) * 0.012 + kick) * 0.992;
  return [clamp(a + w, -1.1, 1.1), w];
};

/** One tick of a match. `inputs` holds what each player presses. */
export function step(match, inputs) {
  const tick = match.tick + 1,
    quiet = {
      ...match,
      tick,
      events: [],
      marks: decay(match.marks),
      shake: max(0, match.shake * 0.88 - 0.05),
      swing: swing(match.swing, 0),
    };
  const remember = (f, i) => {
    const input = inputs[i],
      pressed = ['special', 'heavy', 'light'].find((k) => input[k] && !f.held[k]);
    return { ...f, held: input, asked: pressed ? { move: pressed, left: TIMES.ask } : f.asked };
  };
  if (match.phase === 'over')
    return { ...quiet, t: match.t + 1, fighters: match.fighters.map((f) => ({ ...f, t: f.t + 1 })) };
  if (match.phase === 'ready') {
    const t = match.t + 1,
      go = t >= TIMES.fight;
    return {
      ...quiet,
      t: go ? 0 : t,
      phase: go ? 'fight' : 'ready',
      events: t === TIMES.round ? [{ type: 'fight' }] : [],
      fighters: match.fighters.map((f, i) => ({ ...f, t: f.t + 1, held: inputs[i] })),
    };
  }
  if (match.freeze > 0)
    return {
      ...quiet,
      marks: match.marks.map((m) => ({ ...m, t: m.t + (tick % 2) })).filter((m) => m.t < LIFE[m.kind]),
      freeze: match.freeze - 1,
      fighters: match.fighters.map(remember),
    };

  const done = match.phase === 'ko',
    t = match.t + 1;
  if (done && t < TIMES.slow && t % 3) return { ...quiet, marks: match.marks, t };
  if (done && t > TIMES.ko) return finish(quiet, match);

  const out = { tick, events: [], marks: [], shots: [] },
    hands = done ? [NOTHING, NOTHING] : inputs;
  const acted = match.fighters.map((f, i) => live(f, match.fighters[1 - i], hands[i], out)),
    moved = place(match.fighters, acted);
  // Both strikes are read from the same moment, so two fists can land at once.
  const strikes = done ? [null, null] : moved.map((f, i) => strike(f, moved[1 - i]));
  const flown = [...match.shots, ...out.shots].map((s) => ({
      ...s,
      t: s.t + 1,
      x: s.x + s.vx,
      y: s.y + s.vy,
      vy: s.vy - 0.1,
    })),
    lands = (s) => {
      const foe = moved[1 - s.side];
      return (
        !done && canBeHit(foe) && meet({ x0: s.x - 9, x1: s.x + 9, y0: s.y - 9, y1: s.y + 9 }, bodyOf(foe))
      );
    };
  const [hits, rest] = [flown.filter(lands), flown.filter((s) => !lands(s))],
    gone = rest.filter((s) => s.y < 6 || s.x < 0 || s.x > STAGE.world);
  [...hits, ...gone].forEach((s) => {
    out.marks.push({ kind: 'crumbs', x: s.x, y: max(4, s.y), t: 0, n: s.t + s.side });
    out.events.push({ type: 'crack' });
  });

  const struck = moved.map((f, i) => {
    const foe = moved[1 - i],
      m = strikes[1 - i],
      hurt = m
        ? take(f, m, foe.face, out, [
            foe.x + foe.face * m.reach[1] * 0.86,
            foe.y + (m.span[0] + m.span[1]) / 2,
          ])
        : f;
    return hits
      .filter((s) => s.side !== i)
      .reduce((g, s) => take(g, FIGHTERS[s.who].moves.special.shots, sign(s.vx), out, [s.x, s.y]), hurt);
  });
  // Whoever hits gains meter, and is pushed back when the other stands against the wall.
  const fighters = struck.map((f, i) => {
    const m = strikes[i];
    if (!m) return f;
    const foe = moved[1 - i],
      wall = foe.x <= STAGE.edge + 2 || foe.x >= STAGE.world - STAGE.edge - 2;
    return f.act === 'attack'
      ? {
          ...f,
          landed: true,
          meter: min(FULL, f.meter + (m.cost ? 0 : m.damage * 1.2)),
          x: clamp(f.x - (wall ? f.face * m.push * 2.4 : 0), STAGE.edge, STAGE.world - STAGE.edge),
        }
      : f;
  });

  const big = out.events.some((e) => e.type === 'break' || (e.type === 'hit' && e.big)),
    evicted = strikes.some((m) => m?.knock) && out.events.some((e) => e.type === 'hit'),
    stop = max(0, ...strikes.map((m) => m?.stop ?? 0), hits.length ? 3 : 0),
    clock = done ? match.clock : max(0, match.clock - 1);
  const target = clamp((fighters[0].x + fighters[1].x) / 2 - STAGE.view / 2, 0, STAGE.world - STAGE.view),
    base = {
      ...quiet,
      t,
      clock,
      fighters,
      shots: rest.filter((s) => !gone.includes(s)),
      marks: [...quiet.marks, ...out.marks],
      events: evicted ? [...out.events, { type: 'evicted' }] : out.events,
      freeze: stop,
      shake: max(
        quiet.shake,
        evicted ? 13 : big ? 8 : out.events.some((e) => e.type === 'thud') ? 5 : stop ? 2 : 0,
      ),
      swing: swing(
        match.swing,
        (evicted ? 0.05 : big ? 0.026 : 0) * (fighters[0].x < fighters[1].x ? 1 : -1),
      ),
      cam: match.cam + (target - match.cam) * 0.14,
    };
  if (done)
    return t > 74
      ? {
          ...base,
          fighters: fighters.map((f, i) =>
            match.winner === i && FREE.includes(f.act) ? start(f, 'win', { vx: 0 }) : f,
          ),
        }
      : base;
  const dead = fighters.map((f) => f.health <= 0);
  if (dead[0] || dead[1])
    return end(
      base,
      dead[0] && dead[1] ? 'draw' : dead[0] ? 1 : 0,
      evicted ? 'eviction' : hits.length && !strikes.some(Boolean) ? 'acorns' : 'blow',
    );
  if (clock === 0) {
    const [a, b] = fighters.map((f) => f.health / rules(f).health);
    return end(base, abs(a - b) < 0.001 ? 'draw' : a > b ? 0 : 1, 'time');
  }
  return base;
}

/** The round is decided: `by` tells how. */
const end = (match, winner, by) => ({
  ...match,
  phase: 'ko',
  t: 0,
  winner,
  by,
  events: [...match.events, { type: by === 'time' ? 'time' : 'ko' }],
  fighters: match.fighters.map((f, i) => ({ ...f, wins: f.wins + (winner === i ? 1 : 0) })),
  shake: by === 'time' ? 0 : max(match.shake, 12),
});
/** After the last picture of a round: the next round, or the end of the match. */
function finish(quiet, match) {
  const champion = match.fighters.findIndex((f) => f.wins >= 2);
  if (champion >= 0)
    return {
      ...quiet,
      phase: 'over',
      t: 0,
      winner: champion,
      events: [{ type: 'win', who: match.fighters[champion].who }],
    };
  return {
    ...quiet,
    ...round(
      match.fighters.map((f) => f.who),
      match.fighters.map((f) => f.wins),
      match.fighters.map((f) => f.meter),
      match.round + 1,
    ),
    cam: quiet.cam,
    swing: quiet.swing,
  };
}
