// The Homeowner: the picture cut into layers, with the hidden parts painted in, and what a pose does to each layer.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { draw, fromPng, get, inside, solid } from './raster.mjs';
import { add, carry, lowerShare, mix, plan, step, turn } from './rig.mjs';
import { fewColours } from './colours.mjs';

const art = fewColours(fromPng(readFileSync(join(import.meta.dirname, 'homeowner.png'))), 56),
  INK = [36, 22, 18, 255];
// Where the body bends, in dots of the picture. N is the side near us, F the far side.
export const J = {
  hip: [96, 134],
  neck: [96, 62],
  shN: [58, 70],
  elN: [44, 101],
  haN: [81, 90],
  shF: [124, 70],
  elF: [135, 103],
  haF: [157, 90],
  hiN: [82, 136],
  knN: [68, 178],
  anN: [52, 217],
  hiF: [113, 136],
  knF: [130, 176],
  anF: [128, 215],
  tlA: [62, 110],
  tlB: [48, 138],
  tlC: [40, 168],
  trA: [119, 106],
  trB: [134, 134],
  trC: [145, 161],
};

const P = {
  armN: [
    [50, 55],
    [60, 55],
    [66, 60],
    [68, 70],
    [67, 78],
    [66, 88],
    [70, 86],
    [76, 81],
    [80, 77],
    [87, 77],
    [93, 81],
    [95, 87],
    [95, 93],
    [91, 97],
    [89, 101],
    [82, 103],
    [80, 105],
    [74, 110],
    [60, 113],
    [42, 113],
    [33, 107],
    [33, 93],
    [40, 83],
    [44, 75],
    [46, 66],
  ],
  armF: [
    [121, 58],
    [128, 61],
    [131, 68],
    [132, 74],
    [135, 78],
    [139, 86],
    [140, 88],
    [146, 87],
    [146, 80],
    [152, 77],
    [164, 76],
    [170, 84],
    [170, 98],
    [163, 103],
    [161, 108],
    [150, 113],
    [132, 114],
    [126, 109],
    [121, 101],
    [121, 88],
    [120, 74],
    [118, 64],
  ],
  head: [
    [70, 10],
    [128, 10],
    [128, 40],
    [115, 42],
    [115, 52],
    [112, 56],
    [110, 62],
    [107, 65],
    [99, 64],
    [92, 59],
    [88, 53],
    [85, 50],
    [80, 47],
    [76, 40],
    [70, 32],
  ],
  legN: [
    [61, 134],
    [70, 130],
    [74, 129],
    [88, 132],
    [98, 132],
    [98, 146],
    [95, 150],
    [90, 154],
    [90, 180],
    [80, 200],
    [66, 224],
    [60, 246],
    [30, 246],
    [32, 222],
    [40, 200],
    [50, 172],
    [57, 168],
    [59, 150],
  ],
  legF: [
    [97, 132],
    [105, 131],
    [115, 127],
    [118, 128],
    [124, 139],
    [131, 149],
    [138, 158],
    [146, 170],
    [146, 212],
    [160, 224],
    [160, 240],
    [110, 240],
    [114, 176],
    [112, 170],
    [106, 164],
    [100, 158],
    [94, 151],
    [97, 146],
  ],
  tailN: [
    [88, 97],
    [85, 105],
    [83, 111],
    [80, 119],
    [76, 125],
    [72, 129],
    [66, 134],
    [60, 140],
    [55, 148],
    [50, 155],
    [46, 163],
    [43, 170],
    [38, 170],
    [24, 150],
    [26, 142],
    [38, 128],
    [52, 116],
    [53, 111],
    [70, 109],
    [80, 104],
  ],
  tailF: [
    [112, 97],
    [122, 97],
    [122, 104],
    [126, 114],
    [134, 124],
    [148, 140],
    [150, 158],
    [144, 164],
    [141, 156],
    [139, 148],
    [130, 134],
    [122, 123],
    [116, 112],
  ],
};
const cut = (...polys) =>
  draw(art.w, art.h, (x, y) =>
    polys.some((p) => inside(p, x + 0.5, y + 0.5)) && solid(art, x, y) ? get(art, x, y) : null,
  );
const noise = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const BROWN = [
    [58, 33, 20],
    [84, 50, 27],
    [106, 66, 33],
    [128, 82, 42],
  ],
  RED = [
    [74, 24, 30],
    [98, 32, 38],
    [118, 40, 46],
  ],
  GREEN = [
    [34, 44, 38],
    [44, 58, 46],
    [58, 74, 58],
  ],
  LINING = [
    [44, 26, 20],
    [54, 31, 23],
    [66, 36, 27],
  ];
const tone = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))];

/** The trunk: coat, shirt and coat skirts, with coat and shirt painted where the arm and the head hide them. */
const trunk = draw(art.w, art.h, (x, y) => {
  const p = [x + 0.5, y + 0.5],
    hidden = inside(P.armN, ...p),
    farArm = inside(P.armF, ...p) && x > 120 + Math.max(0, 14 - Math.abs(y - 70)),
    legs = (inside(P.legN, ...p) || inside(P.legF, ...p)) && !inside(P.tailN, ...p) && !inside(P.tailF, ...p);
  if (farArm || (legs && y > 131)) return null;
  if (inside(P.head, ...p))
    return y > 46 && y < 66 && x > 86 && x < 110
      ? tone(
          [
            [104, 56, 38],
            [140, 80, 54],
          ],
          noise(x, y) * 0.6 + (y - 46) / 50,
        )
      : null;
  if (hidden && !(Math.hypot(x - J.shN[0] - 4, y - J.shN[1]) < 13 && x < 68)) {
    const edge = 88 - Math.max(0, y - 98) * 0.55,
      side = 60 + Math.max(0, 84 - y) * 0.2;
    if (x < side) return null;
    if (Math.abs(x - edge) < 1) return [40, 24, 18];
    return x < edge
      ? tone(BROWN, 0.25 + ((x - 62) / 26) * 0.5 + (noise(Math.floor(x / 2), Math.floor(y / 5)) - 0.5) * 0.4)
      : tone(RED, 0.55 + (noise(Math.floor(x / 3), Math.floor((y + x) / 3)) - 0.5) * 0.7);
  }
  return y < 134 || inside(P.tailN, ...p) || inside(P.tailF, ...p)
    ? solid(art, x, y)
      ? get(art, x, y)
      : null
    : null;
});
/** The back of the coat, seen between and beside the legs. */
const back = draw(art.w, art.h, (x, y) => {
  const skirt = [
    [60, 112],
    [122, 108],
    [138, 138],
    [141, 150],
    [124, 158],
    [104, 163],
    [86, 163],
    [66, 161],
    [48, 156],
    [52, 140],
  ];
  return inside(skirt, x + 0.5, y + 0.5)
    ? tone(LINING, 0.45 + (noise(Math.floor(x / 4), Math.floor(y / 9)) - 0.5) * 0.9)
    : null;
});
/** Trousers go on under the shirt, so that no gap opens when the trunk moves. */
const leg = (poly, foot) =>
  draw(art.w, art.h, (x, y) => {
    const p = [x + 0.5, y + 0.5];
    if (y >= 120 && y < 133 && x > poly[0] && x < poly[1])
      return tone(GREEN, 0.4 + (noise(Math.floor(x / 3), Math.floor(y / 2)) - 0.5) * 0.6);
    return inside(P[foot], ...p) &&
      !inside(P.tailN, ...p) &&
      !(foot === 'legF' && inside(P.tailF, ...p)) &&
      y >= 128 &&
      solid(art, x, y)
      ? get(art, x, y)
      : null;
  });

/** The same head taking a hit: eyes pressed shut, teeth showing. */
const hurt = (() => {
  const head = cut(P.head),
    skin = [
      [214, 148, 102],
      [230, 168, 118],
      [196, 124, 84],
    ],
    ink = [40, 24, 20],
    near = (x, y, ax, ay, bx, by, r) => {
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
      );
      return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < r;
    };
  return draw(head.w, head.h, (x, y) => {
    if (!solid(head, x, y)) return null;
    const X = x + 0.5,
      Y = y + 0.5;
    if (
      near(X, Y, 95, 38.5, 101, 41, 0.9) ||
      near(X, Y, 101, 41, 95.5, 43, 0.9) ||
      near(X, Y, 113.5, 38.5, 108.5, 41, 0.9) ||
      near(X, Y, 108.5, 41, 113, 43, 0.9)
    )
      return ink;
    if (
      ((X - 98.5) / 5.5) ** 2 + ((Y - 41) / 3.4) ** 2 < 1 ||
      ((X - 111) / 3.6) ** 2 + ((Y - 41) / 3.2) ** 2 < 1
    )
      return skin[(x + y) % 5 === 0 ? 2 : Y < 41 ? 1 : 0];
    const mouth = ((X - 105.5) / 6) ** 2 + ((Y - 55) / 3.6) ** 2;
    if (mouth < 1) return mouth > 0.62 ? ink : Y < 54.6 ? [236, 224, 200] : [92, 26, 28];
    return get(head, x, y);
  });
})();

export const homeowner = {
  name: 'homeowner',
  ink: INK,
  joints: J,
  floor: 243,
  middle: 96,
  layers: [
    { name: 'back', im: back },
    { name: 'legF', im: leg([98, 116], 'legF') },
    { name: 'legN', im: leg([72, 99], 'legN') },
    { name: 'trunk', im: trunk },
    { name: 'armF', im: cut(P.armF) },
    { name: 'head', im: cut(P.head) },
    { name: 'hurt', im: hurt },
    { name: 'armN', im: cut(P.armN) },
  ],
  /** Where every layer goes in a pose (see `plan`), with the coat: tl and tr swing its near and far skirt, [upper, lower]. */
  pose(p = {}) {
    const { pelvis, chest, shoulders, lean, skull, armN, armF, legN, legF, place } = plan(J, 96, p),
      { tl = [0, 0], tr = [0, 0], face } = p;
    const skirt = (a, b, c, [d1, d2]) => {
      const A = mix(a, [
          [chest, 0.5],
          [pelvis, 0.5],
        ]),
        l = lean * 0.35,
        B = add(A, turn([b[0] - a[0], b[1] - a[1]], l + d1)),
        C = add(B, turn([c[0] - b[0], c[1] - b[1]], l + d1 + d2)),
        up = carry(a, b, A, B),
        low = carry(b, c, B, C);
      return (q) => {
        const w = lowerShare(q, a, b, c, 9);
        return mix(q, [
          [up, 1 - w],
          [low, w],
        ]);
      };
    };
    const sN = skirt(J.tlA, J.tlB, J.tlC, tl),
      sF = skirt(J.trA, J.trB, J.trC, tr);
    const trunk = (q) => {
      const [x, y] = q,
        down = step((y - 104) / 26),
        waist = step((y - 96) / 36),
        near = step((92 - x) / 22),
        side = step((x - 108) / 12),
        tail = down * Math.max(near, side);
      return mix(q, [
        [shoulders, (1 - tail) * (1 - waist)],
        [pelvis, (1 - tail) * waist],
        [near > side ? sN : sF, tail],
      ]);
    };
    const back = (q) => {
      const w = step((q[1] - 112) / 40),
        k = step((q[0] - 56) / 80);
      return mix(q, [
        [pelvis, 1 - w * 0.8],
        [sN, w * 0.8 * (1 - k)],
        [sF, w * 0.8 * k],
      ]);
    };
    return Object.fromEntries(
      Object.entries({ back, legF, legN, trunk, armF, [face === 'hurt' ? 'hurt' : 'head']: skull, armN }).map(
        ([name, map]) => [name, place(map)],
      ),
    );
  },
};
