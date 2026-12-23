// Puts a match on a canvas. Reads the match, changes nothing in it.
import { ATLAS } from './atlas.js';
import { STAGE } from './rules.js';
import { bits, look, tremble, words } from './looks.js';
const { round, floor, sin, cos, min, max, PI, sqrt } = Math;

const SHEETS = ['homeowner', 'squirrel', 'bits', 'wall', 'storage', 'ground', 'title'];
const load = (name) =>
  new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => ok([name, im]);
    im.onerror = () => no(new Error(`The picture ${name} did not load.`));
    im.src = `art/${name}.png`;
  });
/** The same sheet in one flat colour, for flashes and shade. */
const flat = (im, colour) => {
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = colour;
  x.fillRect(0, 0, c.width, c.height);
  return c;
};
export async function loadPictures() {
  const all = Object.fromEntries(await Promise.all(SHEETS.map(load)));
  return Object.freeze({
    ...all,
    white: { homeowner: flat(all.homeowner, '#fff6dc'), squirrel: flat(all.squirrel, '#fff6dc') },
    night: { homeowner: flat(all.homeowner, '#0d0c1c'), squirrel: flat(all.squirrel, '#0d0c1c') },
  });
}
const count = (who) => (act) => ATLAS[who][act].length;

/** One frame of a sheet at a point on the stage, mirrored when it looks left. */
function sprite(ctx, sheet, [sx, sy, w, h, dx, dy], x, y, face = 1) {
  const X = round(x),
    Y = round(y) + dy;
  if (face > 0) return ctx.drawImage(sheet, sx, sy, w, h, X + dx, Y, w, h);
  ctx.save();
  ctx.translate(X, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(sheet, sx, sy, w, h, dx, Y, w, h);
  ctx.restore();
}

const FLOOR = STAGE.high - ATLAS.scenery.ground[1];
/** The attic. The farther a thing is, the less it moves when the view does. */
function attic(ctx, P, cam) {
  const { wall, storage, ground } = ATLAS.scenery,
    off = cam - (STAGE.world - STAGE.view) / 2,
    at = (w, k) => round(-(w - STAGE.view) / 2 - off * k);
  ctx.drawImage(P.wall, at(wall[0], 0.5), 0);
  for (let y = 0; y < ground[1]; y += 4)
    ctx.drawImage(
      P.ground,
      0,
      y,
      ground[0],
      4,
      at(ground[0], 0.5 + (y / (STAGE.floor - FLOOR)) * 0.5),
      FLOOR + y,
      ground[0],
      4,
    );
  ctx.drawImage(P.storage, at(storage[0], 0.64), 0);
}
const shadow = (ctx, x, up, wide, floorAt) => {
  const r = wide * max(0.45, 1 - up / 420);
  ctx.fillStyle = 'rgba(12, 8, 16, 0.42)';
  for (let d = -6; d <= 6; d += 2) {
    const w = round(r * sqrt(1 - (d / 7) ** 2));
    ctx.fillRect(round(x) - w, floorAt + d - 1, w * 2, 2);
  }
};
/** The bulb on its cord, and its light over everything. */
function bulb(ctx, P, angle, tick, calm) {
  const a = calm ? 0 : angle + sin(tick / 95) * 0.045,
    [x0, y0, L] = [STAGE.view / 2, 57, 26],
    x = x0 + sin(a) * L,
    y = y0 + cos(a) * L;
  ctx.strokeStyle = '#1b1418';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-a);
  sprite(ctx, P.bits, ATLAS.bits.bulb[0], 0, -2);
  ctx.restore();
  const [lx, ly] = [x + sin(a) * 20, y + cos(a) * 20];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 330);
  g.addColorStop(0, 'rgba(255, 190, 96, 0.34)');
  g.addColorStop(0.18, 'rgba(255, 160, 74, 0.13)');
  g.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, STAGE.view, STAGE.high);
  ctx.restore();
}
/** Dust that floats in the moonlight. */
const motes = (ctx, tick) => {
  ctx.fillStyle = 'rgba(206, 222, 250, 0.55)';
  for (let i = 0; i < 22; i++) {
    const s = (i * 0.618) % 1,
      x = 230 + ((s * 340 + tick * (0.05 + s * 0.07) + sin(tick / 90 + i) * 14) % 340),
      y = 130 + ((((i * 0.383) % 1) * 230 + tick * 0.05 * (1 + s)) % 230);
    if (sin(tick / 40 + i * 2.4) > -0.2) ctx.fillRect(round(x), round(y), 1, 1);
  }
};

const TONES = {
    fur: ['#e0783a', '#f2ae70', '#8c391c'],
    lint: ['#a8713f', '#7d4f28', '#d8b48a'],
    crumbs: ['#d89042', '#6e4e32', '#f4be70'],
  },
  STAGES = { hit: 14, slam: 20, guard: 14, dust: 25 };
function mark(ctx, P, m, cam) {
  const x = m.x - cam,
    y = STAGE.floor - m.y;
  if (TONES[m.kind]) {
    for (const [dx, up, size, tone] of bits(m)) {
      ctx.fillStyle = TONES[m.kind][tone];
      ctx.fillRect(round(x + dx), round(min(STAGE.floor + 8, y - up)), size, max(1, size - 1));
    }
    return;
  }
  const frames = ATLAS.bits[m.kind];
  sprite(
    ctx,
    P.bits,
    frames[min(frames.length - 1, floor((m.t / STAGES[m.kind]) * frames.length))],
    x,
    y + (m.kind === 'dust' ? 5 : 0),
  );
}

const STYLES = {
  round: { size: 76, fill: ['#fff6dc', '#f0b24a'], line: '#1d0f16' },
  fight: { size: 112, fill: ['#fff3a8', '#f0572c'], line: '#1d0f16' },
  ko: { size: 124, fill: ['#ffd9a0', '#d8302a'], line: '#1d0f16' },
  stamp: { size: 100, fill: ['#ff5a48', '#d32c2a'], line: '#1d0f16' },
};
/** Big words: they slam in from large to their size. "EVICTED!" comes down like a stamp. */
function shout(ctx, { text, age, style }, calm) {
  const S = STYLES[style],
    k = calm ? 1 : 1 + max(0, 1 - age / 7) * 1.1,
    size = min(S.size, (S.size * 640) / max(640, text.length * S.size * 0.46));
  ctx.save();
  ctx.translate(STAGE.view / 2, 214);
  if (style === 'stamp') ctx.rotate(-0.12);
  ctx.scale(k, k);
  ctx.globalAlpha = calm ? 1 : min(1, (age + 2) / 5);
  ctx.font = `${size}px "Jersey 10", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3;
  const w = ctx.measureText(text).width;
  if (style === 'stamp') {
    const [bw, bh] = [w / 2 + 26, size * 0.46];
    for (const [grow, colour] of [
      [6, S.line],
      [0, S.fill[1]],
      [-6, S.line],
    ]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = grow === 0 ? 8 : 4;
      ctx.strokeRect(-bw - grow, -bh - grow, (bw + grow) * 2, (bh + grow) * 2);
    }
  }
  const g = ctx.createLinearGradient(0, -size * 0.32, 0, size * 0.3);
  g.addColorStop(0.35, S.fill[0]);
  g.addColorStop(0.6, S.fill[1]);
  ctx.strokeStyle = S.line;
  ctx.lineWidth = size * 0.17;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = S.line;
  ctx.fillText(text, 0, size * 0.07);
  ctx.strokeText(text, 0, size * 0.05);
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

const person = (ctx, P, f, cam, floorAt, sheet = P[f.who]) => {
  const [act, i] = look(f, count(f.who));
  sprite(ctx, sheet, ATLAS[f.who][act][i], f.x - cam, floorAt - f.y, f.face);
};
/** The whole picture of a fight. `calm` leaves out shaking, flashes and the swinging light. */
export function drawFight(ctx, P, match, { calm = false } = {}) {
  const { cam, fighters, tick } = match,
    [sx, sy] = calm ? [0, 0] : tremble(match);
  ctx.save();
  ctx.translate(sx, sy);
  attic(ctx, P, cam);
  motes(ctx, calm ? 0 : tick);
  for (const f of fighters) shadow(ctx, f.x - cam, f.y, f.act === 'down' ? 92 : 58, STAGE.floor);
  for (const f of [...fighters].sort((a, b) => (a.act === 'attack') - (b.act === 'attack'))) {
    const struck =
      !calm && match.freeze > 0 && f.t === 0 && (f.act === 'hurt' || f.act === 'fly') && match.freeze % 4 > 1;
    if (f.safe > 0 && tick % 4 < 2 && !calm) ctx.globalAlpha = 0.6;
    person(ctx, P, f, cam, STAGE.floor, struck ? P.white[f.who] : P[f.who]);
    ctx.globalAlpha = 1;
  }
  for (const s of match.shots)
    sprite(
      ctx,
      P.bits,
      ATLAS.bits.acorn[(floor(s.t / 2) * (s.vx > 0 ? 1 : 7)) % 8],
      s.x - cam,
      STAGE.floor - s.y,
    );
  for (const m of match.marks) mark(ctx, P, m, cam);
  bulb(ctx, P, match.swing[0], tick, calm);
  ctx.restore();
  const say = words(match);
  if (say) shout(ctx, say, calm);
}
/** The title: both stand ready under the bulb, the chosen one in the light. */
export function drawTitle(ctx, P, tick, picked, { calm = false } = {}) {
  const cam = (STAGE.world - STAGE.view) / 2,
    floorAt = 384,
    t = calm ? 0 : tick;
  attic(ctx, P, cam);
  motes(ctx, t);
  for (const [who, x, face] of [
    ['homeowner', 146, 1],
    ['squirrel', 640, -1],
  ]) {
    const f = { who, act: 'idle', t, x: x + cam, y: 0, face };
    shadow(ctx, x, 0, 60, floorAt);
    person(ctx, P, f, cam, floorAt);
    if (who !== picked) {
      ctx.globalAlpha = 0.52;
      person(ctx, P, f, cam, floorAt, P.night[who]);
      ctx.globalAlpha = 1;
    }
  }
  bulb(ctx, P, 0, t, calm);
  ctx.drawImage(P.title, (STAGE.view - P.title.width) >> 1, 14);
}
/** A face for the bars: the head of a fighter on a small canvas. */
export function drawFace(ctx, P, who, face) {
  const { width: w, height: h } = ctx.canvas,
    [sx, sy, sw, sh, dx, dy] = ATLAS[who].idle[0],
    [cx, cy, k] = who === 'homeowner' ? [6, -206, w / 66] : [26, -166, w / 92];
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (face < 0) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.translate(w / 2, h / 2);
  ctx.scale(k, k);
  ctx.drawImage(P[who], sx, sy, sw, sh, dx - cx, dy - cy, sw, sh);
  ctx.restore();
}
