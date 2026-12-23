// Paints round shapes as if they were clay lit from the upper left, in few colours, with fur. Used for everything the picture does not show.
import { draw, whole } from './raster.mjs';
const { cos, sin, hypot, sqrt, max, min, floor, PI } = Math;

export const noise = (x, y = 0) => {
  const s = sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - floor(s);
};
/** Noise without steps, 0 to 1. */
export const cloud = (x, y) => {
  const [i, j] = [floor(x), floor(y)],
    [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t)),
    mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(noise(i, j), noise(i + 1, j), u), mix(noise(i, j + 1), noise(i + 1, j + 1), u), v);
};

/** An egg shape: centre, half width, half height, turned by `deg`. `lift` brings it toward us. */
export const egg = (x, y, rx, ry = rx, deg = 0, more = {}) => {
  const a = (deg * PI) / 180,
    c = cos(a),
    s = sin(a),
    r = min(rx, ry);
  return {
    lift: 0,
    ...more,
    height: (px, py) => {
      const dx = px - x,
        dy = py - y,
        k = 1 - ((dx * c + dy * s) / rx) ** 2 - ((-dx * s + dy * c) / ry) ** 2;
      return k > 0 ? sqrt(k) * r : -1e9;
    },
  };
};
/** A tube from a to b, each [x, y, radius]. */
export const tube = ([ax, ay, ra], [bx, by, rb], more = {}) => {
  const L = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
  return {
    lift: 0,
    ...more,
    height: (px, py) => {
      const t = max(0, min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / L)),
        r = ra + (rb - ra) * t,
        d = hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
      return d < r ? sqrt(r * r - d * d) : -1e9;
    },
  };
};
/** A chain of tubes through points [x, y, radius]. */
export const rope = (points, more = {}) => points.slice(1).map((p, i) => tube(points[i], p, more));

const LIGHT = [-0.48, -0.66, 0.58];
/**
 * parts: shapes, each may carry { ramp, fur: [degrees, strength, length], flat }. Later shapes win where the height is the same.
 * Gives a picture with dark lines where one shape stands in front of another. `ox` moves everything to the right.
 */
export function clay(
  w,
  h,
  parts,
  { ramp, ink = [36, 22, 18], fur = [0, 0, 6], rim = 0, grain = 2.6, line = 5, ox = 0 } = {},
) {
  const top = (x, y) =>
    parts.reduce(
      (best, p, i) => {
        const z = p.height(x, y);
        return z > -1e8 && z + p.lift >= best[0] ? [z + p.lift, i] : best;
      },
      [-1e9, -1],
    );
  const calm = new Array(w * h),
    cell = new Array(w * h);
  // The rim is moved a little by noise, so that fur does not end in a clean curve; the light still falls on the calm shape.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X = x - ox + 0.5,
        Y = y + 0.5,
        f = (cloud(X / grain, Y / grain) - 0.5) * rim,
        g = (cloud(X / grain + 40, Y / grain) - 0.5) * rim;
      calm[y * w + x] = top(X, Y);
      cell[y * w + x] = rim ? top(X + f, Y + g) : calm[y * w + x];
    }
  const from = (map) => (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? [-1e9, -1] : map[y * w + x]),
    at = from(cell),
    soft = from(calm);
  return whole(
    draw(w, h, (x, y) => {
      const [z, i] = at(x, y);
      if (i < 0) return null;
      const p = parts[i],
        sides = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
      if (
        sides.some(([a, b]) => {
          const [v, j] = at(x + a, y + b);
          return v < -1e8 || (j !== i && v - z > line);
        })
      )
        return ink;
      const [c] = soft(x, y),
        base = c < -1e8 ? z : c,
        near = sides.map(([a, b]) => {
          const [v, j] = soft(x + a * 2, y + b * 2);
          return j === i ? v : -1e9;
        }),
        slope = (a, b) =>
          a < -1e8 && b < -1e8 ? 0 : a < -1e8 ? (base - b) / 2 : b < -1e8 ? (a - base) / 2 : (a - b) / 4;
      const nx = -slope(near[0], near[1]),
        ny = -slope(near[2], near[3]),
        n = hypot(nx, ny, 1),
        X = x - ox;
      const [deg, strong, long] = p.fur ?? fur,
        a = ((typeof deg === 'function' ? deg(X, y) : deg) * PI) / 180,
        u = (X * cos(a) + y * sin(a)) / long,
        v = (-X * sin(a) + y * cos(a)) / 1.9;
      const light = max(0, (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / n),
        shade = min(
          0.999,
          max(
            0,
            0.02 +
              (p.flat ? 0.6 : light) * 0.92 +
              (cloud(u + 9, v + 5) - 0.5) * strong +
              (cloud(X / 9, y / 9) - 0.5) * strong * 0.5,
          ),
        );
      const r = p.ramp ?? ramp;
      return r[floor(shade * r.length)];
    }),
  );
}
