// Moves a cut-up picture like a puppet with soft joints. A fighter is a set of layers in rest position plus its joints;
// a pose says where the hips, hands and feet go. Everything here is a plain function of its input.
import { blank, draw, get, solid } from './raster.mjs';

const { PI, atan2, cos, sin, hypot, min, max, sqrt, floor, ceil } = Math;
export const add = ([ax, ay], [bx, by] = [0, 0]) => [ax + bx, ay + by];
export const turn = ([x, y], deg, [ox, oy] = [0, 0]) => {
  const a = (deg * PI) / 180,
    c = cos(a),
    s = sin(a),
    dx = x - ox,
    dy = y - oy;
  return [ox + dx * c - dy * s, oy + dx * s + dy * c];
};
const far = ([ax, ay], [bx, by]) => hypot(bx - ax, by - ay);
const step = (t) => {
  const k = max(0, min(1, t));
  return k * k * (3 - 2 * k);
};

/** The map that carries the stick a-b onto the stick c-d. It stretches along the stick and keeps its width. */
export function carry(a, b, c, d) {
  const from = atan2(b[1] - a[1], b[0] - a[0]),
    to = atan2(d[1] - c[1], d[0] - c[0]),
    k = far(c, d) / far(a, b);
  const [cf, sf, ct, st] = [cos(from), sin(from), cos(to), sin(to)];
  return ([x, y]) => {
    const dx = x - a[0],
      dy = y - a[1],
      along = (dx * cf + dy * sf) * k,
      across = -dx * sf + dy * cf;
    return [c[0] + along * ct - across * st, c[1] + along * st + across * ct];
  };
}
/** Where the elbow or knee is, for a limb of two sticks from `s` toward `h`. Gives [joint, end]: the end stays within reach. */
export function bend(s, h, upper, lower, side, stretch = 1.12) {
  const want = far(s, h) || 1,
    reach = (upper + lower) * stretch,
    d = min(want, reach),
    end = [s[0] + ((h[0] - s[0]) * d) / want, s[1] + ((h[1] - s[1]) * d) / want],
    k = max(1, d / (upper + lower) + 1e-6),
    u = upper * k,
    l = lower * k;
  const along = max(-u, min(u, (u * u - l * l + d * d) / (2 * d))),
    off = sqrt(max(0, u * u - along * along)) * side,
    ux = (end[0] - s[0]) / d,
    uy = (end[1] - s[1]) / d;
  return [[s[0] + ux * along - uy * off, s[1] + uy * along + ux * off], end];
}
/** How much a dot belongs to the lower stick of a limb s-e-h: 0 near s, 1 near h, a soft step around the joint e. */
export function lowerShare(p, s, e, h, soft) {
  const to = (a, b) => {
    const t = max(
      0,
      min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / far(a, b) ** 2),
    );
    return hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]));
  };
  return step(0.5 + (to(s, e) - to(e, h)) / (2 * soft));
}
/** Mixes maps: [[map, weight], ...] at the dot p. */
export const mix = (p, parts) => {
  const all = parts.reduce((n, [, w]) => n + w, 0);
  return parts.reduce(
    ([x, y], [map, w]) => {
      if (!w) return [x, y];
      const [mx, my] = map(p);
      return [x + (mx * w) / all, y + (my * w) / all];
    },
    [0, 0],
  );
};
export { step, far };

/** A limb s-e-h that hangs on `top`: what lies behind its root stays with the body. */
export const limb = (s, e, h, top, S, E, H, soft, rootSoft) => {
  const up = carry(s, e, S, E),
    low = carry(e, h, E, H),
    len = far(s, e);
  return (p) => {
    const w = lowerShare(p, s, e, h, soft),
      along = ((p[0] - s[0]) * (e[0] - s[0]) + (p[1] - s[1]) * (e[1] - s[1])) / len,
      root = (1 - step((along + 3) / rootSoft)) * (1 - w);
    return mix(p, [
      [top, root],
      [up, (1 - root) * (1 - w)],
      [low, (1 - root) * w],
    ]);
  };
};
/** On which side of the straight line s-h the joint e lies in the picture. */
const sideOf = (s, e, h) => Math.sign((e[1] - s[1]) * (h[0] - s[0]) - (e[0] - s[0]) * (h[1] - s[1])) || 1;

/**
 * What a pose does to a body with joints J. Numbers are dots and degrees away from the rest stance; clockwise is positive.
 * hip, lean, head, squash: the trunk. shN, shF, haN, haF: shoulders and hands, N near us, F far. ftN, ftF: [x, y, turn] of the feet.
 * whole: turns everything about the hips. flip and thin: shows it from the back or edge on, as in a spin.
 */
export function plan(
  J,
  middle,
  {
    hip = [0, 0],
    lean = 0,
    head = 0,
    squash = 1,
    shN = [0, 0],
    shF = [0, 0],
    haN = [0, 0],
    haF = [0, 0],
    elN = 1,
    elF = 1,
    ftN = [0, 0, 0],
    ftF = [0, 0, 0],
    knN = 1,
    knF = 1,
    whole = 0,
    flip = false,
    thin = 1,
  } = {},
) {
  const H = add(J.hip, hip),
    pelvis = (q) => add(q, hip),
    chest = (q) => turn([H[0] + q[0] - J.hip[0], H[1] + (q[1] - J.hip[1]) * squash], lean, H),
    neck = chest(J.neck);
  const arm = (sh, el, ha, dSh, dHa, side) => {
    const S = add(chest(sh), dSh),
      [E, end] = bend(S, add(add(chest(ha), dSh), dHa), far(sh, el), far(el, ha), side * sideOf(sh, el, ha));
    return [S, E, end];
  };
  const leg = (hi, kn, an, ft, side) => {
    const S = pelvis(hi),
      [K, A] = bend(S, add(an, ft), far(hi, kn), far(kn, an), side * sideOf(hi, kn, an), 1.06),
      main = limb(hi, kn, an, pelvis, S, K, A, 9, 26),
      foot = (q) => turn(add(q, [A[0] - an[0], A[1] - an[1]]), ft[2] ?? 0, A);
    return (q) => {
      const w = step((q[1] - an[1] + 5) / 9);
      return mix(q, [
        [main, 1 - w],
        [foot, w],
      ]);
    };
  };
  const shoulders = (q) => {
    const near = (s) => Math.exp(-((far(q, s) / 17) ** 2)),
      a = near(J.shN),
      b = near(J.shF);
    return add(chest(q), [shN[0] * a + shF[0] * b, shN[1] * a + shF[1] * b]);
  };
  return {
    H,
    pelvis,
    chest,
    shoulders,
    lean,
    skull: (q) => turn(add(q, [neck[0] - J.neck[0], neck[1] - J.neck[1]]), lean * 0.4 + head, neck),
    armN: limb(J.shN, J.elN, J.haN, shoulders, ...arm(J.shN, J.elN, J.haN, shN, haN, elN), 8, 14),
    armF: limb(J.shF, J.elF, J.haF, shoulders, ...arm(J.shF, J.elF, J.haF, shF, haF, elF), 7, 14),
    legN: leg(J.hiN, J.knN, J.anN, ftN, knN),
    legF: leg(J.hiF, J.knF, J.anF, ftF, knF),
    place: (map) => (q) => {
      const m = map(q),
        [x, y] = whole ? turn(m, whole, H) : m;
      return [middle + (x - middle) * (flip ? -thin : thin), y];
    },
  };
}

/** Enlarges a picture four times and rounds its stairs (the Scale2x rule, twice), so that turning it leaves clean edges. */
function smooth(im) {
  const twice = ({ w, h, px }) => {
    const from = new Uint32Array(px.buffer, px.byteOffset, w * h),
      out = blank(w * 2, h * 2),
      to = new Uint32Array(out.px.buffer),
      at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : from[y * w + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = from[y * w + x],
          up = at(x, y - 1),
          dn = at(x, y + 1),
          lf = at(x - 1, y),
          rt = at(x + 1, y),
          plain = up === dn || lf === rt;
        for (const [X, Y] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          const a = Y ? dn : up,
            b = X ? rt : lf;
          to[(y * 2 + Y) * w * 2 + x * 2 + X] = !plain && a === b ? a : c;
        }
      }
    return out;
  };
  return twice(twice(im));
}
const big = new WeakMap(),
  enlarged = (im) => {
    if (!big.has(im)) big.set(im, smooth(im));
    return big.get(im);
  };

/** Draws one layer: `move` says where each dot of the rest picture goes. The picture is bent in tiles of 4 dots. */
function bendInto(out, im, move, [ox, oy]) {
  const src = enlarged(im),
    T = 4,
    spot = new Map(),
    at = (x, y) => {
      const k = y * 4096 + x;
      if (!spot.has(k)) {
        const [X, Y] = move([x, y]);
        spot.set(k, [X + ox, Y + oy]);
      }
      return spot.get(k);
    };
  const tri = (P, Q, R, p, q, r) => {
    const area = (Q[0] - P[0]) * (R[1] - P[1]) - (R[0] - P[0]) * (Q[1] - P[1]);
    if (Math.abs(area) < 1e-6) return;
    for (let y = max(0, floor(min(P[1], Q[1], R[1]))); y < min(out.h, ceil(max(P[1], Q[1], R[1]))); y++)
      for (let x = max(0, floor(min(P[0], Q[0], R[0]))); x < min(out.w, ceil(max(P[0], Q[0], R[0]))); x++) {
        const cx = x + 0.5,
          cy = y + 0.5,
          b = ((cx - P[0]) * (R[1] - P[1]) - (R[0] - P[0]) * (cy - P[1])) / area,
          c = ((Q[0] - P[0]) * (cy - P[1]) - (cx - P[0]) * (Q[1] - P[1])) / area,
          a = 1 - b - c;
        if (a < -0.02 || b < -0.02 || c < -0.02) continue;
        const u = floor((a * p[0] + b * q[0] + c * r[0]) * 4),
          v = floor((a * p[1] + b * q[1] + c * r[1]) * 4);
        if (solid(src, u, v))
          out.px.set(src.px.subarray((v * src.w + u) * 4, (v * src.w + u) * 4 + 4), (y * out.w + x) * 4);
      }
  };
  for (let y = 0; y < im.h; y += T)
    for (let x = 0; x < im.w; x += T) {
      let any = false;
      for (let j = y; j < min(im.h, y + T) && !any; j++)
        for (let i = x; i < min(im.w, x + T) && !any; i++) any = solid(im, i, j);
      if (!any) continue;
      const c = [
          [x, y],
          [x + T, y],
          [x + T, y + T],
          [x, y + T],
        ],
        d = c.map(([a, b]) => at(a, b));
      tri(d[0], d[1], d[2], c[0], c[1], c[2]);
      tri(d[0], d[2], d[3], c[0], c[2], c[3]);
    }
}
/** Gives every dot on the rim the dark line colour, and drops dots that stand alone. */
function outline(im, ink) {
  const sides = (x, y) =>
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].filter(([dx, dy]) => solid(im, x + dx, y + dy)).length;
  return draw(im.w, im.h, (x, y) => {
    if (!solid(im, x, y)) return null;
    const n = sides(x, y);
    if (n < 1) return null;
    const c = get(im, x, y);
    return n < 4 && c[0] + c[1] + c[2] > 150 ? ink : c;
  });
}
/** One frame: the layers of `fighter` in the order drawn, each bent by its own map for this pose. `top` names a layer that comes to the front. */
export function frame(fighter, pose, { w = 320, h = 300, at = [64, 40] } = {}) {
  const moves = fighter.pose(pose),
    out = blank(w, h),
    first = (n) => (pose.top === n ? 1 : 0);
  for (const { name, im } of [...fighter.layers].sort((a, b) => first(a.name) - first(b.name)))
    if (moves[name]) bendInto(out, im, moves[name], at);
  return outline(out, fighter.ink);
}
