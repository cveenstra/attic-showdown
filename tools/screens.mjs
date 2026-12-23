// Opens every screen at every window size and measures it: nothing scrolls, nothing is cut or covered, everything is big enough to read and to hit.
//   node tools/screens.mjs [part/parts]
import { SIZES, house } from './browser.mjs';
const [part, parts] = (process.argv[2] ?? '1/1').split('/').map(Number),
  sizes = SIZES.filter((_, i) => i % parts === part - 1);

/** Runs in the page: every fault of the screen that is open. */
const measure = (touch) => {
  const out = [],
    W = innerWidth,
    H = innerHeight,
    seen = (el) => {
      const r = el.getBoundingClientRect(),
        s = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !el.closest('.read');
    },
    name = (el) =>
      `${el.tagName.toLowerCase()}.${el.className || el.id} "${(el.textContent ?? '').trim().slice(0, 28)}"`,
    veil = document.querySelector('.panel, .result');
  const root = document.scrollingElement;
  if (root.scrollHeight > H + 1 || root.scrollWidth > W + 1)
    out.push(`the page scrolls: ${root.scrollWidth}x${root.scrollHeight}`);
  const all = [...document.querySelectorAll('#play *')].filter(seen),
    wordy = all.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  for (const el of wordy) {
    const r = document.createRange();
    r.selectNodeContents(el);
    const b = r.getBoundingClientRect(),
      size = parseFloat(getComputedStyle(el).fontSize);
    if (b.left < -1 || b.top < -1 || b.right > W + 1 || b.bottom > H + 1)
      out.push(`outside the window: ${name(el)}`);
    if (size < 14.5) out.push(`too small to read (${size}px): ${name(el)}`);
    const box = el.closest('button, .panel, .plate, .meter, kbd');
    if (box) {
      const c = box.getBoundingClientRect();
      if (b.left < c.left - 1 || b.right > c.right + 1 || b.top < c.top - 3 || b.bottom > c.bottom + 3)
        out.push(`runs out of its box: ${name(el)}`);
    }
  }
  const live = all.filter((el) => el.matches('button') && (!veil || veil.contains(el))),
    rects = live.map((el) => el.getBoundingClientRect());
  live.forEach((el, i) => {
    const r = rects[i],
      least = touch ? 38 : 30;
    if (r.width < least || r.height < least)
      out.push(`too small to hit (${Math.round(r.width)}x${Math.round(r.height)}): ${name(el)}`);
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !(el.contains(hit) || hit.contains(el)))
      out.push(`covered: ${name(el)} by ${hit ? name(hit) : 'nothing'}`);
    rects.forEach((q, j) => {
      if (
        j > i &&
        r.left < q.right - 1 &&
        r.right > q.left + 1 &&
        r.top < q.bottom - 1 &&
        r.bottom > q.top + 1
      )
        out.push(`on top of each other: ${name(el)} and ${name(live[j])}`);
    });
  });
  if (!veil) {
    const texts = wordy.filter((el) => !el.closest('.pad'));
    texts.forEach((a, i) =>
      texts.forEach((b, j) => {
        if (j <= i || a.contains(b) || b.contains(a)) return;
        const [p, q] = [a, b].map((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect();
        });
        if (p.left < q.right - 2 && p.right > q.left + 2 && p.top < q.bottom - 4 && p.bottom > q.top + 4)
          out.push(`words on words: ${name(a)} and ${name(b)}`);
      }),
    );
  }
  return out;
};
const h = await house(),
  faults = [];
let looks = 0;
await Promise.all(
  sizes.map(async (size) => {
    const { page, faults: errors, context } = await h.open(size),
      at = `${size[0]}x${size[1]}`,
      check = async (what) => {
        await page.waitForTimeout(60);
        looks++;
        for (const f of await page.evaluate(measure, !!size[2])) faults.push(`${at} ${what}: ${f}`);
      },
      act = (a, v) =>
        page.evaluate(
          ([a, v]) =>
            [...document.querySelectorAll(`[data-act="${a}"]${v ? `[data-value="${v}"]` : ''}`)]
              .filter((el) => el.offsetParent)
              .at(-1)
              .click(),
          [a, v],
        );
    await check('select');
    await act('mode', '2p');
    await check('select for two');
    await act('mode', '1p');
    await act('pick', 'squirrel');
    await check('select, squirrel');
    await act('pick', 'homeowner');
    await act('controls');
    await check('controls');
    await act('close');
    await act('start');
    await page.waitForTimeout(150);
    await check('fight');
    // A crowded moment: long string of hits, full special bar, one round won each.
    await page.evaluate(async () => {
      const { peek, put } = await import('./js/main.js'),
        { match } = peek();
      put({
        match: {
          ...match,
          phase: 'fight',
          t: 30,
          freeze: 900,
          fighters: match.fighters.map((f) => ({
            ...f,
            wins: 1,
            meter: 100,
            act: 'hurt',
            stun: 900,
            combo: 12,
          })),
        },
      });
    });
    await check('fight, crowded');
    await act('menu');
    await check('menu');
    await act('controls');
    await check('controls from the menu');
    await act('close');
    await act('resume');
    for (const winner of [0, 1]) {
      await page.evaluate(async (w) => {
        const { peek, put } = await import('./js/main.js'),
          { match, ui } = peek();
        put({
          ui: { ...ui, screen: 'fight' },
          match: {
            ...match,
            phase: 'over',
            t: 39,
            freeze: 0,
            winner: w,
            fighters: match.fighters.map((f, i) => ({
              ...f,
              act: i === w ? 'win' : 'down',
              t: 0,
              combo: 0,
              wins: i === w ? 2 : 1,
            })),
          },
        });
      }, winner);
      await page.waitForSelector('.result');
      await check(`result ${winner}`);
    }
    await act('select');
    await check('back to select');
    faults.push(...errors.map((e) => `${at}: ${e}`));
    await context.close();
  }),
);
await h.close();
console.log(
  faults.length ? [...new Set(faults)].join('\n') : 'every screen fits',
  `\n${looks} looks at ${sizes.length} sizes, ${faults.length} faults`,
);
process.exit(faults.length ? 1 : 0);
