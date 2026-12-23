import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { change, FRESH, keep, restore } from '../site/js/app.js';
import * as view from '../site/js/view.js';
import { FIGHTERS } from '../site/js/rules.js';
import { bits, gauges, tremble, words } from '../site/js/looks.js';
import { inputs, isGameKey, KEYS } from '../site/js/keys.js';
import { SOUNDS, soundOf } from '../site/js/sound.js';
import { newMatch } from '../site/js/sim.js';
import { begun, deep, duel } from './helpers.mjs';
const site = join(import.meta.dirname, '..', 'site'),
  plain = (html) =>
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ');

test('every word of the first game is still there', () => {
  const over = { ...begun({ wins: 2 }, {}), phase: 'over', winner: 0 },
    all = plain(
      [
        view.screen(FRESH, over),
        view.screen({ ...FRESH, screen: 'menu' }, over),
        view.screen({ ...FRESH, screen: 'controls' }, over),
        view.screen({ ...FRESH, screen: 'result' }, over),
        view.hud(),
        view.pad(),
      ].join(' '),
    ).replace(/’/g, "'");
  for (const s of [
    'BEST OF 3',
    'SFX: ON',
    'MENU',
    'Attic Showdown',
    'MAN VS. SQUIRREL • NO MERCY IN THE RAFTERS',
    '1P VS AI',
    '2P LOCAL',
    'P1',
    'BALANCED',
    'THE HOMEOWNER',
    'Trench-coat brawler. Heavy punch & Attic Eviction.',
    'RUSHDOWN',
    'GIANT SQUIRREL',
    'Fast & furious. Tail whip & Acorn Barrage.',
    'INSERT COIN & FIGHT!',
    'HOMEOWNER WINS!',
    "YOU'VE LIVED IN MY ATTIC LONG ENOUGH!",
    'REMATCH',
    'CHAR SELECT',
    'UP',
    'BLK',
    'LIGHT',
    'HEAVY',
    'SPECIAL',
    'PLAYER 1',
    'PLAYER 2 (2P MODE)',
    'Move A D ← → L R',
    'Jump W ↑ UP',
    'Block S ↓ BLK',
    'Light J 1',
    'Heavy K 2',
    'Special L 3',
  ])
    assert.ok(
      all.includes(s) ||
        all
          .replace(/ ([!.,?”])/g, '$1')
          .replace(/“ /g, '“')
          .includes(s),
      `missing: ${s}`,
    );
});
test('the screens follow each other and nothing else opens them', () => {
  const go = (ui, ...types) => types.reduce((u, type) => deep(change(u, { type })), ui);
  assert.equal(go(FRESH, 'fight', 'menu', 'controls', 'close', 'resume').screen, 'fight');
  assert.equal(go(FRESH, 'controls', 'close').screen, 'select');
  assert.equal(go(FRESH, 'menu').screen, 'select');
  assert.equal(go(FRESH, 'fight', 'result', 'menu').screen, 'result');
  assert.equal(change(FRESH, { type: 'pick', value: 'raccoon' }), FRESH);
});
test('what was saved comes back, and rubbish does not', () => {
  const ui = { ...FRESH, mode: '2p', level: 'hard', pick: 'squirrel', sfx: false, screen: 'menu' };
  assert.deepEqual(restore(JSON.parse(JSON.stringify(keep(ui)))), { ...ui, screen: 'select' });
  for (const bad of [null, 3, 'x', [], { pick: 'constructor', level: '__proto__', sfx: 'yes' }])
    assert.deepEqual(restore(bad), FRESH);
});
test('the two halves of the keyboard do not share a key; alone you may use both', () => {
  const [a, b] = KEYS;
  assert.ok(Object.keys(a).every((k) => !(k in b)));
  for (const map of KEYS)
    assert.deepEqual([...new Set(Object.values(map))].sort(), [
      'down',
      'heavy',
      'left',
      'light',
      'right',
      'special',
      'up',
    ]);
  assert.ok(isGameKey('KeyJ') && !isGameKey('KeyQ'));
  assert.ok(inputs(['ArrowLeft'], [], '1p')[0].left);
  const [one, two] = inputs(['ArrowLeft', 'KeyD'], ['light'], '2p');
  assert.ok(one.right && one.light && !one.left && two.left && !two.light);
});
test('every event of a fight has a sound that exists, and every recipe can be played', () => {
  const kinds = new Map();
  for (const s of [1, 2, 3, 4, 5, 6])
    duel(s, ['normal', 'normal'], ['homeowner', 'squirrel'], (m) =>
      m.events.forEach((e) => kinds.set(`${e.type} ${e.who ?? ''} ${e.move ?? ''} ${e.big ?? ''}`, e)),
    );
  assert.ok(kinds.size > 14);
  for (const e of kinds.values()) assert.ok(SOUNDS[soundOf(e)], `no sound for ${JSON.stringify(e)}`);
  for (const [name, list] of Object.entries(SOUNDS))
    for (const r of list)
      assert.ok(
        r.from > 0 && r.to > 0 && r.time > 0.02 && r.time < 1.2 && r.gain > 0 && r.gain <= 1 && r.at >= 0,
        name,
      );
});
test('the big words say what happened', () => {
  const at = (more) => words({ ...newMatch(), ...more })?.text;
  assert.equal(at({ t: 3 }), 'ROUND 1');
  assert.equal(at({ t: 80 }), 'FIGHT!');
  assert.equal(at({ phase: 'fight', t: 100 }), undefined);
  const ko = begun({ health: 50 }, { health: 0 });
  assert.equal(words({ ...ko, phase: 'ko', t: 5, winner: 0, by: 'eviction' }).text, 'EVICTED!');
  assert.equal(words({ ...ko, phase: 'ko', t: 120, winner: 0, by: 'blow' }).text, 'HOMEOWNER WINS');
  assert.equal(
    words({ ...begun({}, { health: 0 }), phase: 'ko', t: 120, winner: 0, by: 'blow' }).text,
    'PERFECT!',
  );
  assert.equal(words({ ...ko, phase: 'ko', t: 120, winner: 'draw', by: 'time' }).text, 'DRAW!');
  const last = begun({ wins: 1 }, { wins: 1 });
  assert.equal(words({ ...last, phase: 'ready', t: 3 }).text, 'FINAL ROUND');
});
test('the bars show whole percent, and hits are counted for the one who lands them', () => {
  const g = gauges(begun({ health: FIGHTERS.homeowner.health / 2, meter: 99.9, combo: 3, act: 'hurt' }, {}));
  assert.equal(g.sides[0].health, 50);
  assert.equal(g.sides[0].meter, 99);
  assert.equal(g.sides[1].combo, 3);
  assert.equal(g.sides[0].combo, 0);
});
test('shaking dies away and loose bits stay near', () => {
  assert.deepEqual(tremble({ shake: 0, tick: 5 }).map(Math.abs), [0, 0]);
  for (const kind of ['fur', 'lint', 'crumbs'])
    for (let t = 1; t < 44; t++)
      for (const [dx, up] of bits({ kind, t, n: 77 }))
        assert.ok(Math.abs(dx) < 200 && up < 160, `${kind} at ${t}: ${dx} ${up}`);
});
test('the page asks for nothing outside its own folder, and every file it names is there', () => {
  const html = readFileSync(join(site, 'index.html'), 'utf8'),
    css = readFileSync(join(site, 'style.css'), 'utf8'),
    named = [...html.matchAll(/(?:src|href)="([^"]+)"/g), ...css.matchAll(/url\(['"]([^'"]+)['"]\)/g)].map(
      (m) => m[1],
    );
  assert.ok(named.length >= 6);
  for (const n of named) {
    assert.ok(!/^(https?:)?\/\//.test(n) && !n.startsWith('/'), n);
    assert.ok(existsSync(join(site, n)), n);
  }
});
