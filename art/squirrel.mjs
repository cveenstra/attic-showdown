// The Giant Squirrel, painted by code in the size and light of the Homeowner's picture. It wears the Christmas lights from the attic.
import { draw, get, inside, solid, stack } from './raster.mjs';
import { clay, egg, rope, tube } from './clay.mjs';
import { add, carry, far, lowerShare, mix, plan, step, turn } from './rig.mjs';

const W = 192,
  H = 256,
  INK = [38, 20, 16, 255];
const FUR = [
    [70, 27, 20],
    [104, 40, 24],
    [140, 57, 28],
    [172, 78, 35],
    [200, 103, 48],
    [224, 136, 74],
    [242, 174, 112],
  ],
  CREAM = [
    [128, 84, 60],
    [168, 122, 88],
    [204, 164, 122],
    [230, 200, 158],
    [246, 226, 194],
  ],
  SKIN = [
    [92, 48, 42],
    [132, 74, 62],
    [170, 102, 84],
    [202, 134, 110],
  ],
  CLAW = [
    [60, 48, 44],
    [110, 94, 84],
    [176, 160, 142],
  ];
const REST = {
  hip: [84, 186],
  neck: [100, 122],
  shN: [80, 134],
  elN: [66, 160],
  haN: [98, 156],
  shF: [116, 132],
  elF: [134, 154],
  haF: [152, 130],
  hiN: [78, 194],
  knN: [88, 212],
  anN: [70, 230],
  hiF: [106, 192],
  knF: [128, 208],
  anF: [118, 230],
  t0: [64, 208],
  t1: [14, 192],
  t2: [8, 134],
  t3: [24, 66],
  l0: [80, 118],
  l1: [58, 138],
  l2: [54, 160],
};

const OX = 40,
  clayAt = (parts, more) => clay(W + OX, H, parts, { ox: OX, ramp: FUR, ...more });
const paw = (x, y, deg, more = {}) => {
  const a = (deg * Math.PI) / 180,
    at = (r, s) => [x + Math.cos(a) * r - Math.sin(a) * s, y + Math.sin(a) * r + Math.cos(a) * s];
  return [
    egg(x, y, 11.5, 11, deg, { ramp: SKIN, fur: [0, 0.05, 5], ...more }),
    ...[-7.4, -2.5, 2.5, 7.4].flatMap((s) => [
      tube([...at(15, s * 1.12), 2.1], [...at(20.5, s), 0.8], { ramp: CLAW, lift: 2, fur: [0, 0, 5] }),
      tube([...at(7, s), 4], [...at(13.5, s * 1.1), 3.5], { ramp: SKIN, lift: 6, fur: [0, 0.05, 5] }),
    ]),
  ];
};
const foot = (x, y, long, more = {}) => [
  tube([x, y, 8.6], [x + long, y + 4.6, 6.8], { ramp: SKIN, fur: [0, 0.06, 6], ...more }),
  ...[0, 1, 2].flatMap((i) => [
    tube([x + long + 7, y + 2.6 + i * 3.4, 2.1], [x + long + 13, y + 4.4 + i * 3.2, 0.8], {
      ramp: CLAW,
      lift: 6,
      fur: [0, 0, 5],
    }),
    tube([x + long - 3, y + 0.6 + i * 3.4, 4], [x + long + 5, y + 1.8 + i * 3.5, 3.3], {
      ramp: SKIN,
      lift: 8,
      fur: [0, 0.05, 5],
    }),
  ]),
];

/** The tail: a plume along this line of [x, y, radius]. Its hair leans outward, away from the line. */
const plume = [
  [66, 208, 13],
  [48, 212, 17],
  [28, 206, 21],
  [12, 190, 24],
  [4, 168, 26],
  [4, 144, 28],
  [12, 120, 30],
  [22, 97, 31],
  [26, 74, 28],
  [18, 54, 22],
  [2, 42, 15],
  [-14, 42, 8],
];
const lean = (x, y) => {
  const [k] = plume.slice(1).reduce(
      ([best, d], p, i) => {
        const m = Math.hypot(x - (p[0] + plume[i][0]) / 2, y - (p[1] + plume[i][1]) / 2);
        return m < d ? [i, m] : [best, d];
      },
      [0, 1e9],
    ),
    [a, b] = [plume[k], plume[k + 1]],
    way = Math.atan2(b[1] - a[1], b[0] - a[0]),
    off = ((x - a[0]) * -Math.sin(way) + (y - a[1]) * Math.cos(way)) / a[2];
  return (way * 180) / Math.PI + off * 46;
};
const tail = clayAt(rope(plume, { fur: [lean, 0.44, 11] }), { rim: 9, grain: 4.2, line: 60 });
const armN = clayAt(
  [
    tube([80, 134, 15], [64, 160, 12], { fur: [118, 0.26, 7] }),
    tube([64, 160, 12], [90, 157, 9.5], { fur: [0, 0.26, 7], lift: 4 }),
    ...paw(98, 156, -14, { lift: 8 }),
  ],
  { rim: 2 },
);
const armF = clayAt(
  [
    tube([116, 132, 13], [134, 154, 11], { fur: [55, 0.26, 7] }),
    tube([134, 154, 11], [148, 136, 9], { fur: [-50, 0.26, 7], lift: 3 }),
    ...paw(152, 130, -52, { lift: 7 }),
  ],
  { ramp: FUR.slice(0, 6), rim: 2 },
);
const legN = clayAt(
  [
    tube([90, 212, 13], [70, 229, 9.5], { fur: [130, 0.24, 7] }),
    egg(80, 200, 28, 25, 24, { fur: [70, 0.28, 8], lift: 5 }),
    ...foot(68, 231, 34, { lift: 6 }),
  ],
  { rim: 2.4 },
);
const legF = clayAt(
  [
    egg(112, 200, 21, 22, -20, { fur: [70, 0.28, 8] }),
    tube([126, 208, 11], [118, 230, 8], { fur: [110, 0.24, 7] }),
    ...foot(116, 231, 30, { lift: 5 }),
  ],
  { ramp: FUR.slice(0, 6), rim: 2.4 },
);
const body = clayAt(
  [
    egg(88, 178, 35, 36, 10, { fur: [80, 0.28, 8] }),
    egg(100, 142, 31, 34, 14, { fur: [80, 0.28, 8], lift: 4 }),
    egg(107, 174, 25, 34, 10, { ramp: CREAM, fur: [84, 0.24, 9], lift: 13 }),
    egg(112, 142, 21, 27, 12, { ramp: CREAM, fur: [84, 0.24, 9], lift: 16 }),
  ],
  { rim: 2.6, line: 60 },
);

const headWith = (face) => {
  const base = clayAt(
    [
      tube([122, 66, 10], [125, 48, 6], { fur: [280, 0.3, 7], lift: -12 }),
      tube([125, 49, 5.5], [130, 34, 1], { fur: [280, 0.3, 7], lift: -13 }),
      egg(107, 92, 35, 32, 6, { fur: [(x, y) => 20 + (y - 90) * 1.2, 0.26, 8] }),
      egg(102, 109, 26, 18, 6, { fur: [20, 0.22, 8], lift: 9, ramp: CREAM }),
      egg(133, 115, 13, 7, 8, { fur: [10, 0.12, 6], lift: 12, ramp: CREAM }),
      egg(134, 98, 20, 14, 14, { fur: [10, 0.2, 7], lift: 14 }),
      egg(137, 105, 15, 8, 12, { fur: [10, 0.14, 6], lift: 18, ramp: CREAM }),
      tube([91, 70, 12], [87, 50, 7.5], { fur: [265, 0.3, 7], lift: 14 }),
      tube([87, 50, 6.5], [81, 33, 1], { fur: [262, 0.3, 7], lift: 13 }),
      egg(92, 62, 5, 12, -10, { ramp: SKIN, lift: 24, fur: [90, 0.1, 5] }),
    ],
    { rim: 2.2, line: 9 },
  );
  const flat = (poly, colour) => (x, y) => (inside(poly, x, y) ? colour : null),
    oval = (cx, cy, rx, ry, colour) => (x, y) =>
      ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 ? colour : null,
    hair = (ax, ay, bx, by) => (x, y) => {
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
      );
      return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay) - Math.sin(t * Math.PI) * 2) < 0.62
        ? INK
        : null;
    };
  const stroke = (ax, ay, bx, by, r) => (x, y) => {
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
    );
    return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < r ? INK : null;
  };
  const eye =
    face === 'hurt'
      ? [stroke(110, 80, 124, 87, 1.5), stroke(124, 87, 111, 93, 1.5)]
      : [
          oval(118, 86, 12.6, 11, INK),
          oval(118.6, 86.4, 11, 9.6, [206, 194, 172]),
          oval(118.8, 87.6, 10.4, 8.4, [246, 240, 220]),
          oval(123.4, 88, 6.4, 7, [112, 54, 22]),
          oval(124.4, 88.4, 4.6, 5.4, [22, 12, 12]),
          oval(122, 85, 1.8, 1.8, [255, 255, 250]),
        ];
  const marks = [
    ...eye,
    flat(
      [
        [101, 70],
        [107, 67.6],
        [122, 74],
        [135, 84],
        [134, 88],
        [128, 86.4],
        [116, 80],
        [102, 76],
      ],
      INK,
    ),
    flat(
      [
        [103, 71.4],
        [107.4, 69.4],
        [121, 75.4],
        [131, 83],
        [118, 78.4],
        [104, 74.4],
      ],
      [104, 40, 24],
    ),
    oval(152, 94, 6, 4.8, INK),
    oval(150.6, 92.4, 2.8, 1.6, [128, 92, 86]),
    flat(
      [
        [126, 110],
        [150, 104],
        [152, 108],
        [147, 115],
        [130, 117],
      ],
      [54, 18, 20],
    ),
    flat(
      [
        [136, 107.4],
        [151.6, 103],
        [152, 117.6],
        [137, 121.6],
      ],
      INK,
    ),
    flat(
      [
        [137.2, 108],
        [143.6, 106.2],
        [143.8, 118.8],
        [138, 120.4],
      ],
      [250, 244, 226],
    ),
    flat(
      [
        [144.8, 106],
        [150.6, 104.2],
        [150.8, 116.8],
        [145, 118.4],
      ],
      [232, 222, 198],
    ),
    hair(128, 103, 110, 100),
    hair(128, 106, 109, 108),
    hair(130, 109, 114, 116),
  ];
  return draw(W + OX, H, (x, y) => {
    const c = marks.reduce((at, m) => m(x - OX + 0.5, y + 0.5) ?? at, null);
    return c ?? (solid(base, x, y) ? get(base, x, y) : null);
  });
};

/** The string of lights: once round the neck, and a loose end that flies behind. */
const BULBS = [
    [214, 44, 44],
    [252, 202, 64],
    [72, 152, 224],
    [86, 180, 86],
  ],
  WIRE = [
    [24, 48, 32],
    [38, 74, 46],
    [54, 98, 62],
  ];
const along = (line, t) => {
  const k = Math.min(line.length - 2, Math.floor(t)),
    f = t - k;
  return [0, 1].map((c) => line[k][c] + (line[k + 1][c] - line[k][c]) * f);
};
const string = (line, count, first) => [
  ...rope(
    line.map(([x, y]) => [x, y, 2]),
    { ramp: WIRE },
  ),
  ...Array.from({ length: count }, (_, i) => {
    const [x, y] = along(line, ((i + 0.5) / count) * (line.length - 1)),
      c = BULBS[(i + first) % 4];
    return [
      tube([x, y + 1, 1.8], [x, y + 3, 1.8], { lift: 4, ramp: WIRE }),
      egg(x, y + 7, 3.8, 5.4, 0, {
        lift: 6,
        ramp: [c.map((v) => v * 0.55), c.map((v) => v * 0.8), c, c, c.map((v) => v + (255 - v) * 0.6)],
      }),
    ];
  }).flat(),
];
export const COLLAR = [
    [80, 118],
    [88, 127],
    [100, 132],
    [114, 132],
    [126, 126],
  ],
  LOOSE = [
    [80, 118],
    [68, 126],
    [58, 138],
    [54, 152],
  ];
const lights = clayAt(string(COLLAR, 5, 0), { line: 40 }),
  loose = clayAt(string(LOOSE, 3, 2), { line: 40 });

export const J = Object.fromEntries(Object.entries(REST).map(([name, [x, y]]) => [name, [x + OX, y]]));
export const squirrel = {
  name: 'squirrel',
  ink: INK,
  joints: J,
  floor: 243,
  middle: 92 + OX,
  layers: [
    ['tail', tail],
    ['legF', legF],
    ['armF', armF],
    ['body', body],
    ['loose', loose],
    ['lights', lights],
    ['legN', legN],
    ['head', headWith('calm')],
    ['hurt', headWith('hurt')],
    ['armN', armN],
  ].map(([name, im]) => ({ name, im })),
  /** Where every layer goes in a pose (see `plan`), with the tail: three bends in degrees, and `puff` for full cheeks. */
  pose(p = {}) {
    const { pelvis, chest, shoulders, lean, skull, armN, armF, legN, legF, place } = plan(J, 92 + OX, p),
      { tail: bends = [0, 0, 0], loose: fly = [0, 0], face, puff = 1 } = p;
    const chain = (points, root, turns) =>
      points.slice(1).reduce(
        ({ at, sum, maps }, q, i) => {
          const a = points[i],
            turned = sum + turns[i],
            next = add(at, turn([q[0] - a[0], q[1] - a[1]], turned));
          return { at: next, sum: turned, maps: [...maps, carry(a, q, at, next)] };
        },
        { at: root, sum: lean * 0.5, maps: [] },
      ).maps;
    const [a, b, c] = chain([J.t0, J.t1, J.t2, J.t3], pelvis(J.t0), bends),
      [d, e] = chain([J.l0, J.l1, J.l2], chest(J.l0), fly);
    const tailMap = (q) => {
        const v = lowerShare(q, J.t0, J.t1, J.t2, 20),
          w = v * lowerShare(q, J.t1, J.t2, J.t3, 24);
        return mix(q, [
          [a, 1 - v],
          [b, v - w],
          [c, w],
        ]);
      },
      looseMap = (q) => {
        const w = lowerShare(q, J.l0, J.l1, J.l2, 6);
        return mix(q, [
          [d, 1 - w],
          [e, w],
        ]);
      };
    const trunk = (q) => {
        const w = step((q[1] - 148) / 40);
        return mix(q, [
          [shoulders, 1 - w],
          [pelvis, w],
        ]);
      },
      mid = [104 + OX, 100],
      cheeks = (q) =>
        skull(
          puff === 1
            ? q
            : add(q, [
                (q[0] - mid[0]) * (puff - 1) * Math.exp(-((far(q, mid) / 34) ** 2)),
                (q[1] - mid[1]) * (puff - 1) * Math.exp(-((far(q, mid) / 34) ** 2)),
              ]),
        );
    return Object.fromEntries(
      Object.entries({
        tail: tailMap,
        legF,
        armF,
        body: trunk,
        loose: looseMap,
        lights: shoulders,
        legN,
        [face === 'hurt' ? 'hurt' : 'head']: cheeks,
        armN,
      }).map(([name, map]) => [name, place(map)]),
    );
  },
};
