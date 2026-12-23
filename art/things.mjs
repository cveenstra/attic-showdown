// The small things: flying acorn, bursts, dust, the light bulb, and the title nailed together from boards.
import { blank, draw, get, solid, stack, whole } from './raster.mjs';
import { clay, cloud, egg, noise, tube } from './clay.mjs';
import { beam } from './attic.mjs';
const { sin, cos, hypot, atan2, PI, abs, floor, max, min } = Math;

const NUT = [
    [86, 44, 22],
    [130, 72, 30],
    [178, 106, 42],
    [216, 144, 66],
    [244, 190, 112],
  ],
  CAP = [
    [46, 30, 22],
    [78, 52, 34],
    [110, 78, 50],
    [146, 108, 70],
  ];
/** An acorn on its way, eight turns. */
export const acorns = Array.from({ length: 8 }, (_, i) => {
  const a = (i * PI) / 4,
    at = (r) => [14 + cos(a) * r, 14 + sin(a) * r],
    d = (a * 180) / PI;
  return clay(
    28,
    28,
    [
      egg(...at(3), 9.5, 7.2, d, { ramp: NUT, fur: [d, 0.12, 6] }),
      egg(...at(-4.6), 5, 8.2, d, { ramp: CAP, fur: [d + 45, 0.4, 2.4], lift: 4 }),
      tube([...at(-8), 1.4], [...at(-12), 1.1], { ramp: CAP, lift: 5 }),
    ],
    { ramp: NUT },
  );
});

/** A burst: spikes that shoot out and grow thin. k runs from 0 to 1. */
const burst = (size, spikes, colours) => (k, n) => {
  const c = size / 2,
    R = c * (0.42 + 0.58 * Math.sqrt(k + 0.12));
  return draw(size, size, (x, y) => {
    const dx = x + 0.5 - c,
      dy = y + 0.5 - c,
      d = hypot(dx, dy) / R,
      a = ((atan2(dy, dx) / PI + 1) / 2) * spikes + n * 0.31,
      i = floor(a),
      f = abs(a - i - 0.5) * 2,
      long = 0.55 + 0.45 * noise(i % spikes, spikes),
      edge = (1 - f) ** 1.6 * long + 0.2 * (1 - k);
    const core = k * 1.02 - 0.16;
    if (d > edge || d < core) return null;
    const heat = d / edge;
    return colours[min(colours.length - 1, floor(heat * colours.length * (0.7 + k * 0.6)))];
  });
};
const FIRE = [
    [255, 253, 236],
    [255, 236, 150],
    [255, 190, 72],
    [236, 106, 40],
  ],
  ICE = [
    [250, 254, 255],
    [190, 226, 255],
    [110, 164, 236],
    [58, 92, 178],
  ];
export const bursts = {
  hit: [0, 0.3, 0.62, 0.9].map((k, i) => burst(72, 9, FIRE)(k, i)),
  slam: [0, 0.22, 0.46, 0.7, 0.92].map((k, i) => burst(136, 13, FIRE)(k, i)),
  guard: [0, 0.3, 0.62, 0.9].map((k, i) => burst(76, 7, ICE)(k, i)),
};

const DUST = [
  [92, 78, 74],
  [134, 116, 106],
  [176, 158, 142],
  [208, 194, 176],
];
/** Dust kicked up from the boards: puffs that rise, spread and thin out. */
export const dust = [0, 1, 2, 3, 4].map((n) => {
  const k = n / 4,
    puffs = Array.from({ length: 7 }, (_, i) => {
      const u = (i / 6) * 2 - 1,
        r = (4 + 7 * Math.sqrt(k + 0.05)) * (1 - abs(u) * 0.35) * (0.8 + 0.4 * noise(i, 4));
      return egg(38 + u * (12 + 20 * k), 30 - r * 0.6 - k * 7 * (1 - abs(u)), r, r * 0.8, 0, {
        lift: noise(i, 8) * 4,
      });
    });
  const im = clay(76, 34, puffs, { ramp: DUST, ink: DUST[0], line: 99 });
  return whole(
    draw(im.w, im.h, (x, y) =>
      solid(im, x, y) && cloud(x / 3.4, y / 3.4 + n) > k * 0.72 - 0.05 ? get(im, x, y) : null,
    ),
    4,
  );
});

/** The bulb on its socket. The cord is drawn in the game, because it swings. */
export const bulb = clay(
  20,
  30,
  [
    egg(10, 19, 7.6, 8.4, 0, {
      ramp: [
        [214, 150, 58],
        [244, 196, 96],
        [255, 232, 160],
        [255, 250, 226],
      ],
    }),
    tube([10, 6, 3.4], [10, 11, 4], {
      ramp: [
        [52, 48, 52],
        [92, 88, 92],
        [140, 136, 138],
      ],
      lift: 6,
    }),
    tube([10, 1, 2.4], [10, 6, 3], {
      ramp: [
        [34, 30, 34],
        [58, 54, 58],
      ],
      lift: 7,
    }),
  ],
  { ramp: NUT },
);

// Letters as boards: each is a list of [from, to] in a box 0..w by 0..10.
const BOARDS = {
  A: [
    8,
    [
      [0.6, 10],
      [3.6, 0],
    ],
    [
      [7.4, 10],
      [4.4, 0],
    ],
    [
      [1.8, 6.6],
      [6.2, 6.6],
    ],
  ],
  T: [
    7.4,
    [
      [3.7, 0],
      [3.7, 10],
    ],
    [
      [0, 1],
      [7.4, 1],
    ],
  ],
  I: [
    2.4,
    [
      [1.2, 0],
      [1.2, 10],
    ],
  ],
  C: [
    6.6,
    [
      [1.1, 0.2],
      [1.1, 9.8],
    ],
    [
      [0.4, 9],
      [6.6, 9],
    ],
    [
      [0.4, 1],
      [6.6, 1],
    ],
  ],
  S: [
    6.6,
    [
      [5.5, 4.4],
      [5.5, 9.6],
    ],
    [
      [1.1, 0.4],
      [1.1, 5.6],
    ],
    [
      [0, 9],
      [6.3, 9],
    ],
    [
      [0.3, 5],
      [6.3, 5],
    ],
    [
      [0.3, 1],
      [6.6, 1],
    ],
  ],
  H: [
    7,
    [
      [1.1, 0],
      [1.1, 10],
    ],
    [
      [5.9, 0],
      [5.9, 10],
    ],
    [
      [0.2, 5],
      [6.8, 5],
    ],
  ],
  O: [
    7,
    [
      [1.1, 0.4],
      [1.1, 9.6],
    ],
    [
      [5.9, 0.4],
      [5.9, 9.6],
    ],
    [
      [0.2, 9],
      [6.8, 9],
    ],
    [
      [0.2, 1],
      [6.8, 1],
    ],
  ],
  W: [
    10.4,
    [
      [1, 0],
      [2.9, 10],
    ],
    [
      [5.2, 2],
      [2.9, 10],
    ],
    [
      [5.2, 2],
      [7.5, 10],
    ],
    [
      [9.4, 0],
      [7.5, 10],
    ],
  ],
  D: [
    7,
    [
      [1.1, 0],
      [1.1, 10],
    ],
    [
      [5.8, 1.6],
      [5.8, 8.4],
    ],
    [
      [0.2, 9],
      [5.6, 9],
    ],
    [
      [0.2, 1],
      [5.6, 1],
    ],
  ],
  N: [
    7.4,
    [
      [1.1, 0],
      [1.1, 10],
    ],
    [
      [6.3, 0],
      [6.3, 10],
    ],
    [
      [1.3, 0.8],
      [6.1, 9.2],
    ],
  ],
};
/** A word nailed together from boards, `k` dots per unit. */
function nailed(text, k, seed) {
  const pad = 14,
    wide = [...text].reduce((n, c) => n + BOARDS[c][0] + 1.5, -1.5) * k + pad * 2,
    tall = 10 * k + pad * 2,
    layers = [];
  let x = pad;
  [...text].forEach((c, i) => {
    const [w, ...boards] = BOARDS[c],
      tilt = (noise(i, seed) - 0.5) * 3,
      at = ([a, b]) => [x + a * k, pad + b * k + tilt * (a / w - 0.5) * 2];
    boards.forEach(([p, q], j) => {
      const [P, Q] = [at(p), at(q)],
        L = hypot(Q[0] - P[0], Q[1] - P[1]),
        b = beam(P, Q, 2.1 * k, [206, 142, 78], seed * 40 + i * 7 + j),
        nails = [
          [0.08, -0.45],
          [0.08, 0.45],
          [0.92, -0.45],
          [0.92, 0.45],
        ].map(([t, s]) => [
          P[0] + (Q[0] - P[0]) * t - ((Q[1] - P[1]) / L) * s * k,
          P[1] + (Q[1] - P[1]) * t + ((Q[0] - P[0]) / L) * s * k,
        ]);
      layers.push((X, Y) => {
        const v = b.at(X, Y);
        if (!v) return null;
        const nail = nails.some(([a, d]) => hypot(X - a, Y - d) < 1.15);
        return nail ? [44, 36, 40] : v.map((n) => min(255, n * 1.12));
      });
    });
    x += (w + 1.5) * k;
  });
  const W = Math.ceil(wide),
    H = Math.ceil(tall),
    hit = new Int16Array(W * H).fill(-1),
    px = draw(W, H, (X, Y) => {
      for (let i = layers.length - 1; i >= 0; i--) {
        const v = layers[i](X + 0.5, Y + 0.5);
        if (v) {
          hit[Y * W + X] = i;
          return v;
        }
      }
      return null;
    });
  const INK = [26, 14, 18],
    id = (X, Y) => (X < 0 || Y < 0 || X >= W || Y >= H ? -1 : hit[Y * W + X]);
  // A dark line round every board, then the depth of the wood below, then a rim that keeps it readable on any wall.
  const lined = draw(W, H, (X, Y) => {
    const i = id(X, Y);
    if (i < 0) return null;
    return [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([a, b]) => id(X + a, Y + b) !== i && id(X + a, Y + b) < i)
      ? INK
      : get(px, X, Y);
  });
  const deep = draw(W, H, (X, Y) => {
    if (id(X, Y) >= 0) return null;
    for (let d = 1; d <= 6; d++)
      if (id(X - floor(d / 3), Y - d) >= 0) return d > 5 ? INK : [92 - d * 6, 50 - d * 4, 34 - d * 2];
    return null;
  });
  const both = stack(W, H, [
      [deep, 0, 0],
      [lined, 0, 0],
    ]),
    rim = draw(W, H, (X, Y) => {
      if (solid(both, X, Y)) return null;
      for (let b = -3; b <= 3; b++)
        for (let a = -3; a <= 3; a++) if (a * a + b * b <= 9.5 && solid(both, X + a, Y + b)) return INK;
      return null;
    });
  return stack(W, H, [
    [rim, 0, 0],
    [both, 0, 0],
  ]);
}
export const title = (() => {
  const a = nailed('ATTIC', 5.6, 1),
    b = nailed('SHOWDOWN', 5.6, 2),
    w = max(a.w, b.w);
  return stack(w, a.h + b.h - 22, [
    [a, (w - a.w) >> 1, 0],
    [b, (w - b.w) >> 1, a.h - 22],
  ]);
})();
export { blank };
