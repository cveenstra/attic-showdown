// One time: turns the picture (1200 x 1600, one art dot = 6.25 screen dots) into its real 192 x 256 dots, without the wall and floor.
//   node art/import-picture.mjs      needs ffmpeg; writes art/homeowner.png
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { box, draw, get, solid, toPng, whole } from './raster.mjs';
const here = import.meta.dirname,
  W = 1200,
  SIZE = 6.25,
  raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', join(here, 'homeowner.jpg'), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: 1e8 },
  );
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const small = draw(192, 256, (x, y) => {
  const near = [1.6, 2.4, 3.1, 3.8, 4.6],
    spots = near.flatMap((dy) =>
      near.map((dx) => (Math.floor(y * SIZE + dy) * W + Math.floor(x * SIZE + dx)) * 3),
    );
  return [0, 1, 2].map((c) => middle(spots.map((s) => raw[s + c])));
});
// Everything that can be reached from the edge without crossing the dark outline is wall or floor.
const light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b,
  wall = (x, y) => {
    const c = get(small, x, y),
      l = light(c);
    return y < 200 ? l > 150 && Math.max(...c) - Math.min(...c) < 60 : l > 84 && c[0] - c[2] < 72;
  };
const out = new Set(),
  todo = [];
const visit = (x, y) => {
  const k = y * 192 + x;
  if (x < 0 || y < 0 || x > 191 || y > 255 || out.has(k) || !wall(x, y)) return;
  out.add(k);
  todo.push([x, y]);
};
for (let x = 0; x < 192; x++) {
  visit(x, 0);
  visit(x, 255);
}
for (let y = 0; y < 256; y++) {
  visit(0, y);
  visit(191, y);
}
while (todo.length) {
  const [x, y] = todo.pop();
  visit(x + 1, y);
  visit(x - 1, y);
  visit(x, y + 1);
  visit(x, y - 1);
}
const cut = whole(
  draw(192, 256, (x, y) => (out.has(y * 192 + x) ? null : get(small, x, y))),
  400,
);
// Light dots of wall that the outline shut in at the rim go too.
const clean = draw(192, 256, (x, y) => {
  const c = get(cut, x, y),
    rim = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([a, b]) => !solid(cut, x + a, y + b));
  return !c[3] || (rim && light(c) > 150) ? null : c;
});
writeFileSync(join(here, 'homeowner.png'), toPng(clean));
console.log('box', box(clean));
