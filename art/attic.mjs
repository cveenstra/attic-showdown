// The attic, painted by code: things are listed front to back, each says what colour it has at a dot; moon and bulb light them.
// Three layers move at different speeds: the gable wall with the window, the floor, and the rafters with the things people store.
import { blank, draw, inside } from './raster.mjs';
import { cloud, noise } from './clay.mjs';
import { fewColours } from './colours.mjs';
const { floor, hypot, max, min, abs, sin, cos, atan2, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const LETTERS = {
  A: '01110100011000111111100011000110001',
  D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101110',
  I: '11111001000010000100001000010011111',
  L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001',
  N: '10001110011010110011100011000110001',
  O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000',
  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100',
  X: '10001100010101000100010101000110001',
  "'": '00100001000010000000000000000000000',
  ' ': '0'.repeat(35),
};
const wrote =
  (text, x0, y0, k = 1) =>
  (x, y) => {
    const X = floor((x - x0) / k),
      Y = floor((y - y0) / k),
      n = floor(X / 6);
    return (
      X >= 0 && Y >= 0 && Y < 7 && X % 6 < 5 && n < text.length && LETTERS[text[n]][Y * 5 + (X % 6)] === '1'
    );
  };

/** Wood grain along x (turn = false) or y. Boards are `wide` dots across, with a dark gap. */
const wood =
  (tone, wide, { turn = false, seed = 0, gap = 1.2, rough = 1 } = {}) =>
  (x, y) => {
    const [along, across] = turn ? [y, x] : [x, y],
      n = floor(across / wide),
      rest = across - n * wide;
    if (rest < gap) return tone.map((v) => v * 0.28);
    const own = 0.82 + 0.3 * noise(n + seed, 7),
      grain =
        cloud(along / 34 + n * 13.7, across / 1.7 + seed) * 0.34 +
        cloud(along / 9 + n * 5, across / 5 + seed) * 0.14,
      knot = cloud(along / 21 + n * 3.1 + seed, across / 9) > 0.86 ? 0.72 : 1;
    return tone.map((v) => v * (own * (0.78 + (grain - 0.24) * rough) * knot));
  };
const poly = (points, paint, more = {}) => {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]),
    [a, b, c, d] = [min(...xs), max(...xs), min(...ys), max(...ys)];
  return {
    ...more,
    at: (x, y) => (x < a || x > b || y < c || y > d || !inside(points, x, y) ? null : paint(x, y)),
  };
};
const rect = (x, y, w, h, paint, more) =>
  poly(
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    paint,
    more,
  );
const disc = (cx, cy, rx, ry, paint, more = {}) => ({
  ...more,
  at: (x, y) =>
    ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 ? paint(x, y, (x - cx) / rx, (y - cy) / ry) : null,
});
/** A beam from a to b, `thick` dots, with its lit upper edge. */
export const beam = ([ax, ay], [bx, by], thick, tone, seed) => {
  const L = hypot(bx - ax, by - ay),
    ux = (bx - ax) / L,
    uy = (by - ay) / L,
    grain = wood(tone, 999, { seed, rough: 1.3 });
  return {
    line: true,
    at: (x, y) => {
      const along = (x - ax) * ux + (y - ay) * uy,
        across = -(x - ax) * uy + (y - ay) * ux;
      if (along < 0 || along > L || abs(across) > thick / 2) return null;
      const e = across / thick + 0.5;
      return grain(along, across + 500).map((v) => v * (e < 0.16 ? 1.5 : e > 0.8 ? 0.55 : 1));
    },
  };
};
const ball = (tone) => (x, y, u, v) =>
  tone.map((c) => c * (0.45 + 0.75 * clamp(0.75 - u * 0.45 - v * 0.6 - (u * u + v * v) * 0.35)));

const CARD = [176, 128, 78],
  PINE = [148, 108, 64],
  OAK = [126, 84, 48],
  DARK = [84, 60, 42];
/** A cardboard box: front with tape and a word, a top seen a little from above, flaps if it stands open. */
const carton = (x, y, w, h, text, { open = false, seed = 1, k = 2, tone = CARD } = {}) => {
  const mark = wrote(text, x + (w - text.length * 6 * k + k) / 2, y + h * 0.42, k),
    face = (X, Y) =>
      mark(X, Y)
        ? [58, 36, 34]
        : abs(Y - y - h * 0.16) < 0
          ? CARD
          : tone.map(
              (v) =>
                v *
                (0.86 +
                  0.16 * cloud(X / 14 + seed, Y / 10) +
                  (abs(X - x - w / 2) < w * 0.07 && Y < y + h * 0.3 ? 0.22 : 0) -
                  (Y > y + h - 4 ? 0.2 : 0) -
                  (X > x + w - 5 ? 0.14 : 0)),
            );
  const lid = open
    ? [
        poly(
          [
            [x + 2, y],
            [x - 14, y - 15],
            [x + w * 0.36, y - 17],
            [x + w * 0.42, y],
          ],
          (X, Y) => tone.map((v) => v * 1.12),
          { line: true },
        ),
        poly(
          [
            [x + w * 0.58, y],
            [x + w * 0.66, y - 14],
            [x + w + 13, y - 11],
            [x + w - 2, y],
          ],
          () => tone.map((v) => v * 0.96),
          { line: true },
        ),
      ]
    : [
        poly(
          [
            [x, y],
            [x + 9, y - 8],
            [x + w - 7, y - 8],
            [x + w, y],
          ],
          (X) => tone.map((v) => v * (abs(X - x - w / 2) < w * 0.08 ? 1.42 : 1.2)),
          { line: true },
        ),
      ];
  return [rect(x, y, w, h, face, { line: true }), ...lid];
};
const acorn = (x, y, r, seed = 0) => [
  disc(
    x,
    y - r * 0.55,
    r * 1.02,
    r * 0.62,
    (X, Y, u, v) => ball([112, 74, 46])(X, Y, u, v).map((c) => c * ((floor(X) + floor(Y)) % 2 ? 1 : 0.76)),
    { line: true },
  ),
  disc(x, y + r * 0.2, r * 0.86, r, ball([196, 122, 54]), { line: true }),
  rect(x - 0.7, y - r * 1.6, 1.6, r * 0.6, () => [70, 46, 32]),
];
const heap = (cx, base, wide, tall, seed) => {
  const spots = Array.from({ length: 46 }, (_, i) => {
    const u = noise(i, seed) * 2 - 1,
      top = 1 - abs(u) ** 1.5,
      v = noise(i, seed + 3);
    return [cx + (u * wide) / 2, base - 4 - v * top * tall];
  });
  return spots.sort((a, b) => b[1] - a[1]).flatMap(([x, y], i) => acorn(x, y, 5 + noise(i, seed + 9) * 1.6));
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
/** Paints things, lights them, and brings the result down to a few colours with a fine dither. */
function scene(
  w,
  h,
  things,
  { bulb, moon, ambient = [0.2, 0.21, 0.36], colours = 40, shade = () => 1, extra = () => 0 },
) {
  const seen = new Int16Array(w * h).fill(-1),
    base = blank(w, h),
    raw = new Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let i = 0; i < things.length; i++) {
        const c = things[i].at(x + 0.5, y + 0.5);
        if (c) {
          seen[y * w + x] = i;
          raw[y * w + x] = c;
          break;
        }
      }
  const lit = draw(w, h, (x, y) => {
    const k = y * w + x,
      i = seen[k];
    if (i < 0) return null;
    const thing = things[i],
      c = raw[k];
    if (thing.glow) return c;
    const rim =
      thing.line &&
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => {
        const X = x + a,
          Y = y + b;
        return X >= 0 && Y >= 0 && X < w && Y < h && (seen[Y * w + X] > i || seen[Y * w + X] < 0);
      });
    const warm = 1 / (1 + (hypot(x - bulb[0], (y - bulb[1]) * 0.86) / bulb[2]) ** 2),
      cool = 1 / (1 + (hypot((x - moon[0]) * 0.9, y - moon[1]) / moon[2]) ** 2),
      s = shade(x, y) * (rim ? 0.34 : 1),
      d = 1 + BAYER[(y & 3) * 4 + (x & 3)] * 0.1;
    return c.map((v, n) =>
      clamp(
        v *
          s *
          d *
          (ambient[n] + warm * [1.18, 0.88, 0.48][n] + (cool + extra(x, y)) * [0.36, 0.52, 0.86][n]),
        0,
        255,
      ),
    );
  });
  return fewColours(lit, colours, 10);
}

/** The back wall with the big round window. */
export function wall() {
  const w = 920,
    h = 366,
    cx = 460,
    cy = 158,
    R = 78,
    twig = [];
  const grow = (x, y, a, len, wide, depth) => {
    if (!depth) return;
    const [X, Y] = [x + cos(a) * len, y + sin(a) * len];
    twig.push([x, y, X, Y, wide]);
    grow(X, Y, a - 0.42 - noise(depth, x) * 0.3, len * 0.74, wide * 0.66, depth - 1);
    grow(X, Y, a + 0.3 + noise(depth, y) * 0.4, len * 0.7, wide * 0.62, depth - 1);
  };
  grow(cx - 84, cy + 60, -0.62, 42, 5.4, 6);
  grow(cx + 92, cy + 74, -2.36, 34, 4.2, 5);
  const onTwig = (x, y) =>
    twig.some(([ax, ay, bx, by, r]) => {
      const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
      return hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < r / 2;
    });
  const sky = (x, y) => {
    const d = hypot(x - cx - 26, y - cy + 22);
    if (onTwig(x, y)) return [16, 18, 34];
    if (d < 27) {
      const crater = [
        [-8, -6, 7],
        [7, 5, 5],
        [-3, 11, 4],
        [10, -10, 3.4],
      ].some(([a, b, r]) => hypot(x - cx - 26 - a, y - cy + 22 - b) < r);
      return crater ? [214, 214, 206] : [246, 243, 226];
    }
    if (noise(floor(x), floor(y)) > 0.9965 && d > 50) return [220, 230, 250];
    return blend([146, 172, 214], [30, 42, 84], clamp((d - 26) / 74));
  };
  const planks = wood([116, 92, 82], 27, { turn: true, seed: 3 }),
    roof = (x, y) => wood([98, 74, 62], 19, { seed: 9 })(x, y + abs(x - cx) * 0.62 - 40).map((v) => v * 0.8);
  const things = [
    rect(cx - 3.5, cy - R, 7, R * 2, (x) => PINE.map((v) => v * (x < cx - 1 ? 1.1 : 0.7)), { line: true }),
    rect(cx - R, cy - 3.5, R * 2, 7, (x, y) => PINE.map((v) => v * (y < cy ? 1.2 : 0.7)), { line: true }),
    disc(cx, cy, R, R, sky, { glow: true }),
    disc(
      cx,
      cy,
      R + 13,
      R + 13,
      (x, y, u, v) =>
        PINE.map(
          (c) => c * (0.7 + 0.42 * clamp(-v * 0.8 - u * 0.4 + 0.2) + 0.12 * cloud(atan2(v, u) * 9, 3)),
        ),
      { line: true },
    ),
    ...[
      [196, 214, 128],
      [628, 214, 128],
    ].flatMap(([x, y, len], n) => [
      ...(n
        ? [
            [0, 16, 40, 3],
            [18, 12, 34, 5],
            [32, 20, 46, 6],
            [54, 14, 30, 8],
            [86, 30, 26, 4],
          ]
        : [
            [4, 13, 38, 2],
            [19, 17, 44, 9],
            [38, 11, 32, 7],
            [62, 36, 24, 1],
            [102, 14, 40, 5],
          ]
      ).map(([a, b, t, s]) =>
        rect(
          x + a,
          y - t,
          b,
          t,
          (X, Y) =>
            [
              [132, 62, 58],
              [66, 92, 112],
              [146, 118, 70],
              [86, 104, 74],
              [116, 76, 104],
            ][s % 5].map(
              (v) =>
                v *
                (0.8 +
                  0.3 * cloud(X / 3, Y / 12 + s) +
                  (X < x + a + 2 ? 0.2 : 0) -
                  (abs(Y - y + t - 6) < 1.4 ? 0.3 : 0)),
            ),
          { line: true },
        ),
      ),
      rect(x - 8, y, len + 16, 7, wood(OAK, 99, { seed: 21 + n }), { line: true }),
      rect(x + 6, y + 7, 6, 18, () => DARK, { line: true }),
      rect(x + len - 12, y + 7, 6, 18, () => DARK, { line: true }),
    ]),
    poly(
      [
        [cx, -230],
        [w - 46, 170],
        [w - 46, h],
        [46, h],
        [46, 170],
      ],
      planks,
    ),
    rect(0, 0, w, h, roof),
  ];
  return scene(w, h, things, {
    bulb: [cx, 70, 150],
    moon: [cx, cy, 128],
    ambient: [0.19, 0.2, 0.33],
    colours: 44,
    shade: (x, y) => 0.92 - 0.42 * clamp((y - 220) / 130),
  });
}

/** Rafters above, things people keep to the left and right. Everything else is see-through. */
export function storage() {
  const w = 960,
    h = 380,
    cx = 480,
    T = [118, 82, 50];
  const web = (x0, y0, r, side) => ({
    at: (x, y) => {
      const dx = (x - x0) * side,
        dy = y - y0,
        d = hypot(dx, dy);
      if (dx < 0 || dy < 0 || d > r) return null;
      const a = (atan2(dy, dx) / PI) * 2 * 6,
        spoke = abs(a - Math.round(a)) * d < 3.4,
        sag = 1 - 0.1 * abs(sin(a * PI)),
        ring = abs(((d / sag) % 11) - 5) < 0.6;
      return spoke || ring ? [188, 192, 210] : null;
    },
  });
  const trunk = (x, y, L, H) => [
    rect(
      x + L / 2 - 6,
      y + 20,
      12,
      15,
      (X, Y) => (hypot(X - x - L / 2, Y - y - 27) < 2.6 ? [40, 30, 24] : [214, 172, 84]),
      { line: true },
    ),
    ...[0.16, 0.78].map((f) =>
      rect(x + L * f, y, 9, H, (X) => [110, 70, 40].map((v) => v * (X < x + L * f + 3 ? 1.4 : 0.9)), {
        line: true,
      }),
    ),
    rect(x, y + 22, L, 5, () => [176, 136, 66], { line: true }),
    poly(
      [
        [x, y + 24],
        [x + 3, y + 8],
        [x + 16, y],
        [x + L - 16, y],
        [x + L - 3, y + 8],
        [x + L, y + 24],
      ],
      wood([92, 108, 104], 12, { seed: 31 }),
      { line: true },
    ),
    rect(x, y + 24, L, H - 24, wood([78, 94, 92], 15, { seed: 33 }), { line: true }),
  ];
  const dummy = (x, y) => [
    disc(x, y - 8, 6, 5, ball([150, 100, 60]), { line: true }),
    rect(x - 4, y - 4, 8, 12, () => [206, 180, 140], { line: true }),
    {
      line: true,
      at: (X, Y) => {
        const v = (Y - y - 6) / 82;
        if (v < 0 || v > 1) return null;
        const half =
            13 +
            11 * sin(min(1, v * 2.6) * PI * 0.5) -
            13 * Math.exp(-(((v - 0.56) / 0.17) ** 2)) +
            9 * max(0, v - 0.6),
          u = (X - x) / half;
        return abs(u) > 1
          ? null
          : [196, 168, 132].map((c) => c * (1.02 - 0.42 * (u + 0.35) ** 2 - (abs(X - x) < 0.8 ? 0.24 : 0)));
      },
    },
    rect(x - 2, y + 86, 5, 62, () => OAK, { line: true }),
    poly(
      [
        [x - 22, y + 156],
        [x, y + 140],
        [x + 22, y + 156],
        [x + 16, y + 157],
        [x, y + 147],
        [x - 16, y + 157],
      ],
      () => OAK,
      { line: true },
    ),
  ];
  const lamp = (x, y) => [
    poly(
      [
        [x - 12, y],
        [x + 12, y],
        [x + 25, y + 34],
        [x - 25, y + 34],
      ],
      (X, Y) =>
        [176, 110, 98].map((c) => c * (0.72 + 0.4 * clamp(1 - abs(X - x + 6) / 20) - (Y > y + 30 ? 0.3 : 0))),
      { line: true },
    ),
    rect(x - 2, y + 34, 4, 84, () => [160, 130, 70], { line: true }),
    disc(x, y + 120, 16, 5, ball([150, 120, 64]), { line: true }),
  ];
  const things = [
    web(0, 58, 74, 1),
    web(w, 50, 60, -1),
    beam([cx, -30], [w + 40, 372], 30, T, 5),
    beam([cx, -30], [-40, 372], 30, T, 6),
    beam([-10, 46], [w + 10, 46], 24, [130, 92, 56], 7),
    beam([cx - 214, 58], [cx - 214, 140], 15, T, 8),
    beam([cx + 214, 58], [cx + 214, 140], 15, T, 9),
    ...heap(196, 372, 104, 30, 4),
    ...carton(118, 294, 104, 76, 'XMAS', { open: true, seed: 2, k: 3 }),
    ...carton(24, 280, 86, 92, 'TAXES', { seed: 5, tone: [160, 122, 84] }),
    ...carton(34, 226, 68, 46, 'DAD', { seed: 8, tone: [186, 146, 96] }),
    ...trunk(724, 304, 128, 68),
    ...carton(744, 250, 86, 46, 'FRAGILE', { seed: 11, k: 1, tone: [184, 142, 92] }),
    ...dummy(690, 214),
    ...lamp(890, 246),
  ];
  return scene(w, h, things, {
    bulb: [cx, 84, 220],
    moon: [cx, 170, 150],
    ambient: [0.24, 0.24, 0.36],
    colours: 48,
  });
}

/** The floor: boards that run away from us, with nails, worn spots, tufts of insulation, forgotten acorns, and the moon coming in through the window. */
export function ground() {
  const w = 1120,
    h = 104,
    cx = 560,
    far = 190;
  const boards = (x, y) => {
    const z = (y + far) / far,
      u = (x - cx) / z,
      n = floor(u / 46 + 0.5),
      rest = (u / 46 + 0.5 - n) * 46,
      run = (y * y) / 900 + noise(n, 5) * 3,
      own = 0.8 + 0.34 * noise(n, 2);
    if (rest < 1.3 || (run - floor(run) < 1.35 / (y + 14) && y > 4)) return [34, 24, 20];
    const grain = cloud(u / 1.6 + n * 9, y / z / 13 + n) * 0.3 + cloud(u / 5, y / 7) * 0.16,
      nail = abs(rest - 7) < 1.2 && noise(n, floor(y / 24)) > 0.55 && abs((y % 24) - 12) < 1;
    return [150, 106, 64].map((v) => v * (nail ? 0.36 : own * (0.74 + grain)));
  };
  const tuft = (cx0, n, seed) =>
    Array.from({ length: n }, (_, i) =>
      disc(
        cx0 + (noise(i, seed) - 0.5) * n * 5.4,
        5 + noise(i, seed + 1) * 3,
        6 + noise(i, seed + 2) * 5,
        4 + noise(i, seed + 3) * 3.4,
        ball([206, 126, 138]),
      ),
    );
  const things = [
    ...[
      [126, 32, 5],
      [326, 86, 6.4],
      [742, 18, 4.8],
      [958, 72, 6.2],
      [470, 12, 4.4],
    ].flatMap(([x, y, r]) => acorn(x, y, r)),
    ...tuft(250, 13, 3),
    ...tuft(890, 10, 8),
    { at: boards },
  ];
  // The round window falls on the boards as a long oval, with the shadow of its cross.
  const spill = (x, y) => {
    const v = (y - 46) / 27,
      u = (x - cx + 62 + (y - 46) * 1.5) / 128,
      d = u * u + v * v;
    return d > 1 || abs(u) < 0.055 || abs(v) < 0.1 ? 0 : 0.62 * min(1, (1 - d) * 5);
  };
  return scene(w, h, things, {
    bulb: [cx, -190, 230],
    moon: [cx, -20, 160],
    ambient: [0.2, 0.21, 0.33],
    colours: 36,
    shade: (x, y) => (0.62 + 0.3 * clamp(y / 70)) * (y < 5 ? 0.5 + y * 0.1 : 1),
    extra: spill,
  });
}
