// Brings a picture down to a few colours (k-means in a space where distance looks like distance). Same input, same result.
import { draw, get } from './raster.mjs';
const lin = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lab = ([r, g, b]) => {
  const [R, G, B] = [lin(r), lin(g), lin(b)],
    l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0515 * B),
    m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B),
    s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ];
};
const gap = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
export function fewColours(im, count, rounds = 14) {
  const dots = [];
  for (let i = 0; i < im.px.length; i += 4)
    if (im.px[i + 3]) {
      const rgb = [im.px[i], im.px[i + 1], im.px[i + 2]];
      dots.push({ rgb, lab: lab(rgb) });
    }
  // The first centre is the darkest dot; each next one is the dot farthest from all centres so far.
  let centres = [dots.reduce((a, d) => (d.lab[0] < a.lab[0] ? d : a)).lab];
  const near = dots.map((d) => gap(d.lab, centres[0]));
  while (centres.length < count) {
    const i = near.reduce((best, v, k) => (v > near[best] ? k : best), 0);
    centres = [...centres, dots[i].lab];
    dots.forEach((d, k) => {
      near[k] = Math.min(near[k], gap(d.lab, dots[i].lab));
    });
  }
  const closest = (p) => centres.reduce((best, c, i) => (gap(p, c) < gap(p, centres[best]) ? i : best), 0);
  let colour = [];
  for (let r = 0; r < rounds; r++) {
    const sums = centres.map(() => [0, 0, 0, 0, 0, 0, 0]);
    for (const d of dots) {
      const s = sums[closest(d.lab)];
      for (let c = 0; c < 3; c++) {
        s[c] += d.lab[c];
        s[c + 3] += d.rgb[c];
      }
      s[6]++;
    }
    centres = centres.map((c, i) => (sums[i][6] ? [0, 1, 2].map((k) => sums[i][k] / sums[i][6]) : c));
    colour = sums.map((s) => [3, 4, 5].map((k) => Math.round(s[k] / Math.max(1, s[6]))));
  }
  return draw(im.w, im.h, (x, y) => {
    const c = get(im, x, y);
    return c[3] ? colour[closest(lab(c))] : null;
  });
}
