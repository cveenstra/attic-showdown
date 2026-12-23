import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { make, stale } from '../art/build.mjs';
import { ATLAS } from '../site/js/atlas.js';
import { fromPng } from '../art/raster.mjs';
const site = join(import.meta.dirname, '..', 'site');
test('the pictures on disk are exactly what the code draws', () => {
  assert.deepEqual(stale(make()), [], 'out of date: run npm run art');
});
test('whoever stands has both feet on the floor', () => {
  const stand = [
    'idle',
    'walk',
    'crouch',
    'block',
    'lightWind',
    'lightHit',
    'lightBack',
    'heavyWind',
    'heavyHit',
    'heavyBack',
    'specialWind',
    'specialHit',
    'specialBack',
    'hurt',
    'gut',
    'dizzy',
    'down',
    'up',
  ];
  for (const who of ['homeowner', 'squirrel'])
    for (const act of stand)
      ATLAS[who][act].forEach(([, , , h, , dy], i) =>
        assert.ok(
          Math.abs(dy + h - 2) <= 9,
          `${who} ${act} ${i}: its lowest dot is ${dy + h} from the floor`,
        ),
      );
});
test('every frame is one figure without loose crumbs, and no frame is empty', () => {
  for (const who of ['homeowner', 'squirrel']) {
    const sheet = fromPng(readFileSync(join(site, 'art', `${who}.png`)));
    for (const [act, frames] of Object.entries(ATLAS[who]))
      frames.forEach(([x, y, w, h], n) => {
        const seen = new Uint8Array(w * h),
          on = (i) => sheet.px[((y + Math.floor(i / w)) * sheet.w + x + (i % w)) * 4 + 3] > 0,
          lands = [];
        for (let i = 0; i < seen.length; i++) {
          if (seen[i] || !on(i)) continue;
          const land = [i];
          seen[i] = 1;
          for (let k = 0; k < land.length; k++) {
            const c = land[k],
              cx = c % w,
              cy = Math.floor(c / w);
            for (let b = -1; b <= 1; b++)
              for (let a = -1; a <= 1; a++) {
                const X = cx + a,
                  Y = cy + b,
                  j = Y * w + X;
                if (X >= 0 && Y >= 0 && X < w && Y < h && !seen[j] && on(j)) {
                  seen[j] = 1;
                  land.push(j);
                }
              }
          }
          lands.push(land.length);
        }
        const big = Math.max(...lands),
          rest = lands.reduce((a, b) => a + b, 0) - big;
        assert.ok(big > 4000, `${who} ${act} ${n} is nearly empty`);
        assert.ok(rest < 60, `${who} ${act} ${n} has ${rest} loose dots in ${lands.length - 1} pieces`);
      });
  }
});
