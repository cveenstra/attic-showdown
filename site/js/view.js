// The words and buttons around the picture, as text of HTML. Plain functions of what the game knows.
import { FIGHTERS } from './rules.js';
import { LEVELS } from './ai.js';

const safe = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const button = (act, text, { value, kind = '', on, label } = {}) =>
  `<button type="button" class="b ${kind}" data-act="${act}"${value === undefined ? '' : ` data-value="${value}"`}${on === undefined ? '' : ` aria-pressed="${on}"`}${label ? ` aria-label="${safe(label)}"` : ''}>${text}</button>`;
const group = (label, act, options, now) =>
  `<div class="group" role="group" aria-label="${label}">${options.map(([value, text]) => button(act, text, { value, kind: 'opt', on: value === now })).join('')}</div>`;
const sfx = (ui) =>
  button('sfx', `SFX: ${ui.sfx ? 'ON' : 'OFF'}`, { kind: 'plain', on: ui.sfx, label: 'Sound effects' });

const plate = (who, ui) => {
  const F = FIGHTERS[who],
    mine = ui.pick === who;
  return `<button type="button" class="plate ${who}" data-act="pick" data-value="${who}" aria-pressed="${mine}"><span class="seat">${mine ? 'P1' : ui.mode === '2p' ? 'P2' : 'AI'}</span><span class="kind">${F.style}</span><b>${F.title}</b><span class="about">${safe(F.about)}</span></button>`;
};
const select = (ui) =>
  `<div class="select"><h1 class="read">Attic Showdown</h1><p class="tag">MAN VS. SQUIRREL <span>•</span> NO MERCY IN THE RAFTERS</p>${plate('homeowner', ui)}<div class="middle">${group(
    'Players',
    'mode',
    [
      ['1p', '1P VS AI'],
      ['2p', '2P LOCAL'],
    ],
    ui.mode,
  )}${
    ui.mode === '1p'
      ? group(
          'How hard',
          'level',
          Object.entries(LEVELS).map(([k, l]) => [k, l.name]),
          ui.level,
        )
      : '<p class="note">Best of 3 on one keyboard</p>'
  }${button('start', 'INSERT COIN &amp; FIGHT!', { kind: 'coin' })}<div class="row">${button('controls', 'CONTROLS', { kind: 'plain' })}${sfx(ui)}</div></div>${plate('squirrel', ui)}</div>`;

const HELP = [
  ['Move', 'A/D', '←/→', 'L/R'],
  ['Jump', 'W', '↑', 'UP'],
  ['Block', 'S', '↓', 'BLK'],
  ['Light', 'J', '1', 'LIGHT'],
  ['Heavy', 'K', '2', 'HEAVY'],
  ['Special', 'L', '3', 'SPECIAL'],
];
const controls = () =>
  `<div class="panel wide" role="dialog" aria-label="Controls"><h2>CONTROLS</h2><table><thead><tr><td></td><th scope="col">PLAYER 1</th><th scope="col">PLAYER 2 <span>(2P MODE)</span></th><th scope="col">TOUCH</th></tr></thead><tbody>${HELP.map(
    ([what, a, b, c]) =>
      `<tr><th scope="row">${what}</th>${[a, b, c]
        .map(
          (k) =>
            `<td>${k
              .split('/')
              .map((x) => `<kbd>${x}</kbd>`)
              .join(' ')}</td>`,
        )
        .join('')}</tr>`,
  ).join(
    '',
  )}</tbody></table><p>Your special needs a full bar. It fills with time, with hits you land and hits you take. Blocking wears your guard down: when it breaks, you are dizzy.</p>${button('close', 'BACK', { kind: 'main' })}</div>`;
const menu = (ui) =>
  `<div class="panel" role="dialog" aria-label="Menu"><h2>MENU</h2>${button('resume', 'BACK TO THE FIGHT', { kind: 'main' })}${button('start', 'START OVER')}${button('select', 'CHAR SELECT')}<div class="row">${button('controls', 'CONTROLS', { kind: 'plain' })}${sfx(ui)}</div></div>`;
const result = (ui, match) => {
  const champion = match.fighters[match.winner],
    F = FIGHTERS[champion.who];
  return `<div class="result" role="dialog" aria-label="Result"><h2>${F.name} WINS!</h2><p class="quote">“${F.quote}”</p><div class="row">${button('start', 'REMATCH', { kind: 'main' })}${button('select', 'CHAR SELECT')}</div></div>`;
};
export const screen = (ui, match) =>
  ({
    select: () => select(ui),
    controls,
    menu: () => menu(ui),
    result: () => result(ui, match),
    fight: () => '',
  })[ui.screen]();

const side = (i) =>
  `<div class="side s${i}"><canvas class="face" width="48" height="48"></canvas><div class="bars"><div class="life"><i class="ghost"></i><i class="now"></i></div><div class="under"><span class="name"></span><span class="wins"><i></i><i></i></span><span class="guard"><i></i></span></div></div><span class="combo"></span></div>`;
export const hud = () =>
  `${side(0)}<div class="mid">${button('sfx', 'SFX', { kind: 'plain', label: 'Sound effects' })}<div class="time"><b class="clock">60</b><span>BEST OF 3</span></div>${button('menu', 'MENU', { kind: 'plain' })}</div>${side(1)}<div class="meter m0"><i></i><span></span></div><div class="meter m1"><i></i><span></span></div>`;
export const pad = () => {
  const key = (k, text, label) =>
    `<button type="button" class="key ${k}" data-key="${k}" aria-label="${label}">${k === 'special' ? '<i></i>' : ''}<span>${text}</span></button>`;
  return `<div class="steer">${key('up', 'UP', 'Jump')}${key('left', 'L', 'Move left')}${key('down', 'BLK', 'Block')}${key('right', 'R', 'Move right')}</div><div class="hits">${key('special', 'SPECIAL', 'Special')}${key('light', 'LIGHT', 'Light attack')}${key('heavy', 'HEAVY', 'Heavy attack')}</div>`;
};
/** One line for people who listen instead of look. */
export const news = (match) => {
  const [a, b] = match.fighters,
    F = (f) => FIGHTERS[f.who].name;
  return match.phase === 'over'
    ? `${F(match.fighters[match.winner])} wins the match.`
    : match.phase === 'ko'
      ? match.winner === 'draw'
        ? 'The round is a draw.'
        : `${F(match.fighters[match.winner])} wins round ${match.round}. ${F(a)} ${a.wins}, ${F(b)} ${b.wins}.`
      : '';
};
