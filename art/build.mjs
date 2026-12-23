// Draws every picture of the game and writes it into site/art, with the list of frames in site/js/atlas.js. Same code, same dots.
//   node art/build.mjs          writes
//   node art/build.mjs --check  only tells whether what is on disk is what this code makes
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { box, crop, draw, fromPng, get, scale, stack, toPng } from './raster.mjs';
import { frame } from './rig.mjs';
import { homeowner } from './homeowner.mjs';
import { squirrel } from './squirrel.mjs';
import * as acts from './acts.mjs';
import { ground, storage, wall } from './attic.mjs';
import { acorns, bulb, bursts, dust, title } from './things.mjs';

const VIEW = { w: 640, h: 500, at: [320, 90] };
/** One pose as a cropped picture, and where its corner lies from the point between the feet. */
function shot(fighter, pose) {
  const [ax, ay] = [VIEW.at[0] - fighter.middle, VIEW.at[1]],
    im = frame(fighter, pose, { ...VIEW, at: [ax, ay] }),
    b = box(im),
    low = b.y + b.h;
  if (b.x < 2 || b.y < 2 || b.x + b.w > VIEW.w - 2 || low > VIEW.h - 2)
    throw new Error(`${fighter.name}: a pose does not fit the drawing board: ${JSON.stringify(b)}`);
  return {
    im: crop(im, b.x, b.y, b.w, b.h),
    dx: b.x - VIEW.at[0],
    dy: pose.ground ? 3 - b.h : b.y - ay - fighter.floor,
  };
}
/** Puts pictures on one sheet, tallest first, in rows. Gives the sheet and [x, y, w, h, dx, dy] for each. */
function pack(shots, width) {
  const order = shots.map((s, i) => i).sort((a, b) => shots[b].im.h - shots[a].im.h || a - b),
    spots = [];
  let [x, y, row] = [0, 0, 0];
  for (const i of order) {
    const { im } = shots[i];
    if (x + im.w > width) {
      x = 0;
      y += row + 1;
      row = 0;
    }
    spots[i] = [x, y];
    x += im.w + 1;
    row = Math.max(row, im.h);
  }
  return {
    sheet: stack(
      width,
      y + row,
      shots.map((s, i) => [s.im, ...spots[i]]),
    ),
    spots: shots.map((s, i) => [...spots[i], s.im.w, s.im.h, s.dx, s.dy]),
  };
}
const sheetOf = (groups, width) => {
  const names = Object.keys(groups),
    { sheet, spots } = pack(
      names.flatMap((n) => groups[n]),
      width,
    );
  let at = 0;
  return {
    sheet,
    frames: Object.fromEntries(names.map((n) => [n, spots.slice(at, (at += groups[n].length))])),
  };
};
const mirror = (im) => draw(im.w, im.h, (x, y) => get(im, im.w - 1 - x, y));
/** The picture people see when they share the link, and the icon in the tab. */
function covers({ wall, ground, storage, title }) {
  const W = 600,
    H = 315,
    h = shot(homeowner, acts.homeowner.heavyHit[1]),
    s = shot(squirrel, acts.squirrel.gut[0]),
    bang = bursts.slam[1],
    head = shot(squirrel, acts.squirrel.idle[0]),
    face = mirror(head.im);
  const card = scale(
    stack(W, H, [
      [wall, -160, -26],
      [ground, -260, 286 - 74],
      [storage, -180, -26],
      [h.im, 206 + h.dx, 376 + h.dy],
      [mirror(s.im), 396 - s.dx - s.im.w, 376 + s.dy],
      [bang, 332 - 68, 236 - 68],
      [title, (W - title.w) >> 1, -6],
    ]),
    2,
  );
  const icon = stack(96, 96, [
    [
      draw(96, 96, (x, y) =>
        Math.hypot(x - 48, y - 48) < 47
          ? Math.hypot(x - 66, y - 26) < 19
            ? [246, 243, 226]
            : [52, 76, 140]
          : null,
      ),
      0,
      0,
    ],
    [face, 26 + 48 + 2 - (face.w + head.dx), 48 + 166 + head.dy],
  ]);
  return { card, icon: draw(96, 96, (x, y) => (Math.hypot(x - 48, y - 48) < 47 ? get(icon, x, y) : null)) };
}
const centred = (im) => ({ im, dx: -(im.w >> 1), dy: -(im.h >> 1) });

export function make() {
  const people = [homeowner, squirrel].map((f) => [
    f.name,
    sheetOf(
      Object.fromEntries(
        Object.entries(acts[f.name]).map(([act, poses]) => [act, poses.map((p) => shot(f, p))]),
      ),
      1600,
    ),
  ]);
  const bits = sheetOf(
    {
      acorn: acorns.map(centred),
      hit: bursts.hit.map(centred),
      slam: bursts.slam.map(centred),
      guard: bursts.guard.map(centred),
      dust: dust.map((im) => ({ im, dx: -(im.w >> 1), dy: 3 - im.h })),
      bulb: [{ im: bulb, dx: -10, dy: 0 }],
    },
    700,
  );
  const scenery = { wall: wall(), storage: storage(), ground: ground(), title },
    frames = Object.fromEntries([
      ...people.map(([n, s]) => [n, s.frames]),
      ['bits', bits.frames],
      ['scenery', Object.fromEntries(Object.entries(scenery).map(([n, im]) => [n, [im.w, im.h]]))],
    ]);
  const pictures = {
    ...Object.fromEntries(people.map(([n, s]) => [n, s.sheet])),
    bits: bits.sheet,
    ...scenery,
    ...covers(scenery),
  };
  return {
    ...Object.fromEntries(Object.entries(pictures).map(([n, im]) => [`art/${n}.png`, toPng(im)])),
    'js/atlas.js': Buffer.from(
      `// Written by art/build.mjs. Where each frame lies on its sheet: [x, y, width, height, from the feet: right, down].\nexport const ATLAS = Object.freeze(${JSON.stringify(frames)});\n`,
    ),
  };
}

/** Pictures are the same when every dot is: how a file is packed may differ from one computer to the next. */
const same = (name, a, b) => {
  if (!name.endsWith('.png') || a.equals(b)) return a.equals(b);
  const [p, q] = [fromPng(a), fromPng(b)];
  return p.w === q.w && p.h === q.h && Buffer.from(p.px).equals(Buffer.from(q.px));
};
const site = join(import.meta.dirname, '..', 'site');
/** Names of the files on disk that are not what `make` gives. */
export const stale = (made) =>
  Object.keys(made).filter(
    (name) => !existsSync(join(site, name)) || !same(name, readFileSync(join(site, name)), made[name]),
  );

if (process.argv[1] === import.meta.filename) {
  const made = make(),
    check = process.argv.includes('--check'),
    old = stale(made);
  mkdirSync(join(site, 'art'), { recursive: true });
  if (!check) for (const name of old) writeFileSync(join(site, name), made[name]);
  console.log(
    old.length ? `${check ? 'out of date' : 'written'}: ${old.join(', ')}` : 'all pictures are up to date',
    `(${Math.round(Object.values(made).reduce((n, b) => n + b.length, 0) / 1024)} KB)`,
  );
  if (check && old.length) process.exit(1);
}
