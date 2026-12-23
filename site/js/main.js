// The thin shell: reads keys and touches, keeps the time, asks the plain functions what comes next, and shows it.
import { loadPictures, drawFace, drawFight, drawTitle } from './draw.js';
import { LEVELS, newMind, think } from './ai.js';
import { change, keep, restore } from './app.js';
import { gauges } from './looks.js';
import { inputs, isGameKey } from './keys.js';
import { other } from './rules.js';
import { newMatch, step } from './sim.js';
import { soundOf, speaker } from './sound.js';
import * as view from './view.js';

const SAVED = 'attic-showdown.v1',
  $ = (id) => document.getElementById(id),
  play = $('play'),
  canvas = $('picture'),
  ctx = canvas.getContext('2d');
const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED));
    } catch {
      return null;
    }
  })(),
  calm = matchMedia('(prefers-reduced-motion: reduce)');
let app = Object.freeze({
  ui: restore(saved),
  match: newMatch(),
  mind: newMind(1),
  codes: new Set(),
  touch: new Map(),
  tick: 0,
});
let pictures = null,
  shown = {};
const set = (more) => {
    app = Object.freeze({ ...app, ...more });
  },
  sound = speaker(() => app.ui.sfx);

// ---- screens ----
const show = () => {
  const { ui, match } = app;
  play.dataset.screen = ui.screen;
  play.dataset.mode = ui.mode;
  const html = view.screen(ui, match);
  if (html !== shown.screen) {
    const held = document.activeElement?.closest?.('#screen [data-act]'),
      again =
        held &&
        `[data-act="${held.dataset.act}"]${held.dataset.value ? `[data-value="${held.dataset.value}"]` : ''}`;
    $('screen').innerHTML = html;
    shown = { ...shown, screen: html };
    ($('screen').querySelector(again || '.main, .coin') ?? $('screen').querySelector('.main, .coin'))?.focus({
      preventScroll: true,
    });
  }
  for (const b of $('hud').querySelectorAll('[data-act="sfx"]')) {
    b.textContent = ui.sfx ? 'SFX: ON' : 'SFX: OFF';
    b.setAttribute('aria-pressed', ui.sfx);
  }
};
const act = (type, value) => {
  sound.wake();
  const before = app.ui;
  if (type === 'start') {
    set({
      ui: change(before, { type: 'fight' }),
      match: newMatch(before.pick, other(before.pick)),
      mind: newMind((performance.now() * 1000) | 0),
      codes: new Set(),
      touch: new Map(),
    });
    faces();
    sound.play('coin');
  } else {
    set({ ui: change(before, { type, value }) });
    if (type !== 'result') sound.play('pick');
  }
  try {
    localStorage.setItem(SAVED, JSON.stringify(keep(app.ui)));
  } catch {
    /* a private window keeps nothing */
  }
  show();
  gaugesShown();
};

// ---- bars ----
const text = (el, value) => {
    if (el.textContent !== String(value)) el.textContent = value;
  },
  bar = (el, percent) => {
    const v = `${percent}%`;
    if (el.style.getPropertyValue('--v') !== v) el.style.setProperty('--v', v);
  };
const faces = () =>
  app.match.fighters.forEach((f, i) =>
    drawFace(play.querySelector(`.s${i} .face`).getContext('2d'), pictures, f.who, i ? -1 : 1),
  );
const gaugesShown = () => {
  const g = gauges(app.match);
  text(play.querySelector('.clock'), g.clock);
  g.sides.forEach((s, i) => {
    const box = play.querySelector(`.s${i}`),
      meter = play.querySelector(`.m${i}`);
    text(box.querySelector('.name'), s.name);
    bar(box.querySelector('.now'), s.health);
    bar(box.querySelector('.ghost'), s.health);
    box.classList.toggle('low', s.health < 26);
    bar(box.querySelector('.guard i'), s.guard);
    [...box.querySelectorAll('.wins i')].forEach((pip, n) => pip.classList.toggle('won', n < s.wins));
    text(box.querySelector('.combo'), s.combo > 1 ? `${s.combo} HITS` : '');
    bar(meter.querySelector('i'), s.meter);
    text(meter.querySelector('span'), s.special);
    meter.classList.toggle('full', s.meter >= 100);
  });
  const key = play.querySelector('.key.special');
  bar(key.querySelector('i'), g.sides[0].meter);
  key.classList.toggle('full', g.sides[0].meter >= 100);
};

// ---- time ----
const tick = () => {
  const { ui, match, mind, codes, touch } = app;
  set({ tick: app.tick + 1 });
  if (ui.screen !== 'fight' && ui.screen !== 'result') return;
  const [one, two] = inputs(codes, new Set(touch.values()), ui.mode),
    [their, next] = ui.mode === '1p' ? think(match, 1, mind, LEVELS[ui.level]) : [two, mind],
    now = step(match, [one, their]);
  set({ match: now, mind: next });
  for (const e of now.events) {
    const s = soundOf(e);
    if (s) sound.play(s);
  }
  if (now.phase !== match.phase) text($('news'), view.news(now));
  if (now.phase === 'over' && now.t === 40) act('result');
};
const paint = () => {
  const k = Math.max(1, Math.min(3, Math.ceil((canvas.clientWidth * devicePixelRatio) / 800 - 0.05)));
  if (canvas.width !== 800 * k) {
    canvas.width = 800 * k;
    canvas.height = 450 * k;
  }
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const title = app.ui.screen === 'select' || (app.ui.screen === 'controls' && app.ui.from === 'select');
  if (title) drawTitle(ctx, pictures, app.tick, app.ui.pick, { calm: calm.matches });
  else {
    drawFight(ctx, pictures, app.match, { calm: calm.matches });
    gaugesShown();
  }
};
const run = (last) => (now) => {
  const due = Math.min(5, Math.floor((now - last) * 0.06 + 0.02)),
    then = now - last > 200 ? now : last + due / 0.06;
  for (let i = 0; i < due; i++) tick();
  if (due) paint();
  requestAnimationFrame(run(due ? then : last));
};

// ---- keys, touches, clicks ----
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const { screen } = app.ui;
  play.dataset.touch = 'no';
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (screen === 'fight') act('menu');
    else if (screen === 'menu') act('resume');
    else if (screen === 'controls') act('close');
    else return;
    e.preventDefault();
    return;
  }
  if (screen === 'fight' && isGameKey(e.code)) {
    e.preventDefault();
    if (!app.codes.has(e.code)) {
      sound.wake();
      set({ codes: new Set([...app.codes, e.code]) });
    }
  } else if (
    screen === 'select' &&
    !e.repeat &&
    ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)
  ) {
    e.preventDefault();
    act('pick', e.code === 'KeyA' || e.code === 'ArrowLeft' ? 'homeowner' : 'squirrel');
  }
});
addEventListener('keyup', (e) => {
  if (app.codes.has(e.code)) set({ codes: new Set([...app.codes].filter((c) => c !== e.code)) });
});
const letGo = () => {
  set({ codes: new Set(), touch: new Map() });
  lit();
};
const lit = () => {
  const on = new Set(app.touch.values());
  for (const k of $('pad').querySelectorAll('.key')) k.classList.toggle('on', on.has(k.dataset.key));
};
const press = (e) => {
  const key = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.key')?.dataset.key ?? null;
  if (app.touch.get(e.pointerId) === key) return;
  set({
    touch: new Map([
      ...[...app.touch].filter(([id]) => id !== e.pointerId),
      ...(key ? [[e.pointerId, key]] : []),
    ]),
  });
  lit();
};
$('pad').addEventListener('pointerdown', (e) => {
  sound.wake();
  e.preventDefault();
  $('pad').setPointerCapture?.(e.pointerId);
  press(e);
});
$('pad').addEventListener('pointermove', (e) => {
  if (e.buttons || e.pointerType === 'touch') press(e);
});
for (const type of ['pointerup', 'pointercancel'])
  $('pad').addEventListener(type, (e) => {
    set({ touch: new Map([...app.touch].filter(([id]) => id !== e.pointerId)) });
    lit();
  });
$('pad').addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'touch') play.dataset.touch = 'yes';
  },
  { capture: true },
);
play.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) {
    act(b.dataset.act, b.dataset.value);
    if (b.closest('#hud')) b.blur();
  }
});
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    letGo();
    if (app.ui.screen === 'fight') act('menu');
  }
});

// ---- start ----
play.dataset.touch = matchMedia('(pointer: coarse)').matches ? 'yes' : 'no';
$('hud').innerHTML = view.hud();
$('pad').innerHTML = view.pad();
Promise.all([loadPictures(), document.fonts.load('20px "Jersey 10"').catch(() => null)])
  .then(([all]) => {
    pictures = all;
    faces();
    show();
    requestAnimationFrame((now) => run(now)(now));
  })
  .catch((e) => {
    $('screen').innerHTML = `<p class="wait">${e.message} Reload the page to try again.</p>`;
  });
// For the checks in tools/: look at the game, or put a match in place.
export const peek = () => app;
export const put = (more) => {
  set(more);
  show();
  gaugesShown();
};
