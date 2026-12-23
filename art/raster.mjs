// Small pictures as plain data: { w, h, px } with px = RGBA bytes. Every function returns a new picture.
import { deflateSync, inflateSync, crc32 } from 'node:zlib';

export const blank = (w, h) => ({ w, h, px: new Uint8ClampedArray(w * h * 4) });
export const get = (im, x, y) =>
  x < 0 || y < 0 || x >= im.w || y >= im.h
    ? [0, 0, 0, 0]
    : [...im.px.subarray((y * im.w + x) * 4, (y * im.w + x) * 4 + 4)];
export const solid = (im, x, y) =>
  x >= 0 && y >= 0 && x < im.w && y < im.h && im.px[(y * im.w + x) * 4 + 3] > 0;

/** A picture made dot by dot: `at(x, y)` gives [r, g, b, a] or nothing. */
export function draw(w, h, at) {
  const im = blank(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (c) im.px.set([c[0], c[1], c[2], c[3] ?? 255], (y * w + x) * 4);
    }
  return im;
}
export const crop = (im, x0, y0, w, h) => draw(w, h, (x, y) => get(im, x + x0, y + y0));
export const scale = (im, k) =>
  draw(im.w * k, im.h * k, (x, y) => get(im, Math.floor(x / k), Math.floor(y / k)));
/** Lays pictures over each other: [[picture, x, y], ...], the last on top. */
export function stack(w, h, layers) {
  const out = blank(w, h);
  for (const [im, dx, dy] of layers)
    for (let y = 0; y < im.h; y++)
      for (let x = 0; x < im.w; x++) {
        const X = x + dx,
          Y = y + dy,
          a = im.px[(y * im.w + x) * 4 + 3];
        if (!a || X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const from = (y * im.w + x) * 4,
          to = (Y * w + X) * 4,
          k = a / 255;
        for (let c = 0; c < 3; c++) out.px[to + c] = im.px[from + c] * k + out.px[to + c] * (1 - k);
        out.px[to + 3] = Math.max(a, out.px[to + 3]);
      }
  return out;
}
/** The smallest box that holds every dot: { x, y, w, h }. */
export function box(im) {
  let [x0, y0, x1, y1] = [im.w, im.h, -1, -1];
  for (let y = 0; y < im.h; y++)
    for (let x = 0; x < im.w; x++)
      if (solid(im, x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return x1 < 0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** Drops loose dots and small islands. */
export function whole(im, least = 14) {
  const seen = new Uint8Array(im.w * im.h),
    keep = new Uint8Array(im.w * im.h),
    on = (i) => im.px[i * 4 + 3] > 0;
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !on(i)) continue;
    const land = [i];
    seen[i] = 1;
    for (let k = 0; k < land.length; k++) {
      const c = land[k],
        x = c % im.w;
      for (const n of [x ? c - 1 : -1, x < im.w - 1 ? c + 1 : -1, c - im.w, c + im.w])
        if (n >= 0 && n < seen.length && !seen[n] && on(n)) {
          seen[n] = 1;
          land.push(n);
        }
    }
    if (land.length >= least) for (const c of land) keep[c] = 1;
  }
  return draw(im.w, im.h, (x, y) => {
    const i = y * im.w + x;
    return keep[i] ? [...im.px.subarray(i * 4, i * 4 + 4)] : null;
  });
}
export const inside = (poly, x, y) =>
  poly.reduce((on, [ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on;
  }, false);

const chunk = (name, data) => {
  const body = Buffer.concat([Buffer.from(name), data]),
    out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
/** PNG bytes. Up to 256 colours are written as a palette, more as full colour. */
export function toPng(im) {
  const keys = new Uint32Array(im.px.buffer.slice(im.px.byteOffset, im.px.byteOffset + im.px.byteLength)),
    colours = [...new Set(keys)],
    few = colours.length <= 256;
  const head = Buffer.alloc(13);
  head.writeUInt32BE(im.w, 0);
  head.writeUInt32BE(im.h, 4);
  head.set([8, few ? 3 : 6], 8);
  const wide = few ? 1 : 4,
    rows = Buffer.alloc((im.w * wide + 1) * im.h),
    place = new Map(colours.map((c, i) => [c, i]));
  for (let y = 0; y < im.h; y++)
    for (let x = 0; x < im.w; x++) {
      const i = y * im.w + x,
        o = y * (im.w * wide + 1) + 1 + x * wide;
      if (few) rows[o] = place.get(keys[i]);
      else rows.set(im.px.subarray(i * 4, i * 4 + 4), o);
    }
  const parts = (c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255, c >>> 24];
  const table = few
    ? [
        chunk('PLTE', Buffer.from(colours.flatMap((c) => parts(c).slice(0, 3)))),
        chunk('tRNS', Buffer.from(colours.map((c) => parts(c)[3]))),
      ]
    : [];
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    ...table,
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
/** Reads back what `toPng` wrote. */
export function fromPng(bytes) {
  const found = {};
  for (let p = 8; p < bytes.length;) {
    const n = bytes.readUInt32BE(p),
      name = bytes.toString('latin1', p + 4, p + 8);
    found[name] = Buffer.concat([found[name] ?? Buffer.alloc(0), bytes.subarray(p + 8, p + 8 + n)]);
    p += n + 12;
  }
  const w = found.IHDR.readUInt32BE(0),
    h = found.IHDR.readUInt32BE(4),
    few = found.IHDR[9] === 3,
    wide = few ? 1 : 4,
    rows = inflateSync(found.IDAT);
  return draw(w, h, (x, y) => {
    const o = y * (w * wide + 1) + 1 + x * wide;
    if (!few) return [...rows.subarray(o, o + 4)];
    const i = rows[o];
    return [...found.PLTE.subarray(i * 3, i * 3 + 3), found.tRNS[i]];
  });
}
