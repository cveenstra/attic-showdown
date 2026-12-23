// Plays the game the way people do: keys, two players, thumbs, menu, closing and coming back.
import assert from 'node:assert/strict';
import { house } from './browser.mjs';
const h = await house(),
  peek = (page) =>
    page.evaluate(async () => {
      const { peek } = await import('./js/main.js'),
        { ui, match, codes, touch } = peek();
      return {
        ui,
        phase: match.phase,
        tick: match.tick,
        codes: [...codes],
        touch: [...touch.values()],
        fighters: match.fighters.map(({ who, x, act, health, meter }) => ({ who, x, act, health, meter })),
      };
    }),
  until = async (page, ok, ms = 9000) => {
    const end = Date.now() + ms;
    for (;;) {
      const s = await peek(page);
      if (ok(s)) return s;
      if (Date.now() > end) throw new Error(`waited too long: ${JSON.stringify(s)}`);
      await page.waitForTimeout(40);
    }
  };
const done = [],
  story = async (name, size, tell, more) => {
    const { page, faults, context } = await h.open(size, more);
    try {
      await tell(page, context);
      assert.deepEqual(faults, []);
      done.push(`ok   ${name}`);
    } catch (e) {
      done.push(`FAIL ${name}: ${e.message}`);
      process.exitCode = 1;
    }
    await context.close();
  };
/** Puts a hard hit in place and counts the dots of the roof beam and of the one who was hit that change from one tick to the next. */
const stir = async (page) => {
  await page.click('.coin');
  await until(page, (x) => x.phase === 'fight');
  return page.evaluate(async () => {
    const { peek, put } = await import('./js/main.js'),
      { match } = peek(),
      ctx = document.querySelector('#picture').getContext('2d'),
      { width, height } = ctx.canvas,
      seen = () => ctx.getImageData(0, 0, width, Math.round(height * 0.16)).data,
      next = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
      body = () => ctx.getImageData(Math.round(width * 0.62), Math.round(height * 0.6), 40, 40).data,
      differ = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);
    put({
      match: {
        ...match,
        t: 30,
        cam: 140,
        swing: [0, 0],
        freeze: 600,
        shake: 13,
        marks: [],
        shots: [],
        fighters: match.fighters.map((f, i) => ({
          ...f,
          x: i ? 640 : 440,
          y: 0,
          vx: 0,
          vy: 0,
          act: i ? 'hurt' : 'attack',
          move: 'heavy',
          landed: true,
          stun: 40,
          t: i ? 0 : 14,
        })),
      },
    });
    const looks = [];
    for (let i = 0; i < 6; i++) {
      await next();
      looks.push([seen(), body()]);
    }
    return {
      moved: looks.slice(1).reduce((n, [a, b], i) => n + differ(a, looks[i][0]) + differ(b, looks[i][1]), 0),
      bar: getComputedStyle(document.querySelector('.meter')).animationName,
    };
  });
};
await Promise.all([
  story(
    'keys: choose with the arrows, start with Enter, walk, hit, wait in the menu',
    [1280, 720],
    async (page) => {
      await page.keyboard.press('ArrowRight');
      assert.equal((await peek(page)).ui.pick, 'squirrel');
      await page.keyboard.press('KeyA');
      assert.equal((await peek(page)).ui.pick, 'homeowner');
      await page.locator('.coin').focus();
      await page.keyboard.press('Enter');
      const s = await until(page, (x) => x.phase === 'fight');
      await page.keyboard.down('KeyD');
      await until(page, (x) => x.fighters[0].x > s.fighters[0].x + 30);
      await page.keyboard.up('KeyD');
      await page.keyboard.down('KeyJ');
      await until(
        page,
        (x) =>
          x.fighters[0].act === 'attack' || x.fighters[0].act === 'hurt' || x.fighters[1].act === 'guarded',
      );
      await page.keyboard.up('KeyJ');
      await page.keyboard.press('Escape');
      const a = await peek(page);
      assert.equal(a.ui.screen, 'menu');
      await page.waitForTimeout(300);
      assert.equal((await peek(page)).tick, a.tick);
      await page.keyboard.press('Escape');
      await until(page, (x) => x.tick > a.tick + 5);
    },
  ),
  story('two players on one keyboard, both at once', [1280, 720], async (page) => {
    await page.click('[data-value="2p"]');
    await page.click('.coin');
    const s = await until(page, (x) => x.phase === 'fight');
    await page.waitForTimeout(400);
    const still = await peek(page);
    assert.deepEqual(
      still.fighters.map((f) => f.x),
      s.fighters.map((f) => f.x),
    );
    await page.keyboard.down('KeyD');
    await page.keyboard.down('ArrowLeft');
    await until(page, (x) => x.fighters[0].x > 420 && x.fighters[1].x < 620);
    await page.keyboard.up('KeyD');
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.press('Digit1', { delay: 60 });
    await until(
      page,
      (x) => x.fighters[0].health < s.fighters[0].health || x.fighters[1].act === 'attack',
      1500,
    );
  }),
  story(
    'thumbs: hold R and tap LIGHT, slide from R to L without letting go',
    [844, 390, true],
    async (page, context) => {
      await page.tap('.coin');
      await until(page, (x) => x.phase === 'fight');
      const cdp = await context.newCDPSession(page),
        mid = async (k) => {
          const b = await page.locator(`.key.${k}`).boundingBox();
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        },
        [R, L, J] = [await mid('right'), await mid('left'), await mid('light')],
        send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ ...R, id: 1 }]);
      await until(page, (x) => x.touch.includes('right'));
      await send('touchStart', [
        { ...R, id: 1 },
        { ...J, id: 2 },
      ]);
      await until(page, (x) => x.touch.includes('right') && x.touch.includes('light'));
      await send('touchEnd', [{ ...J, id: 2 }]);
      await until(page, (x) => x.touch.join() === 'right');
      await send('touchMove', [{ ...L, id: 1 }]);
      await until(page, (x) => x.touch.join() === 'left');
      await send('touchEnd', []);
      await until(page, (x) => x.touch.length === 0);
      assert.equal(await page.evaluate(() => scrollY + scrollX), 0);
    },
  ),
  story(
    'leaving the window lets go of all keys; hiding the page opens the menu',
    [1280, 720],
    async (page) => {
      await page.click('.coin');
      await until(page, (x) => x.phase === 'fight');
      await page.keyboard.down('KeyD');
      await until(page, (x) => x.codes.length === 1);
      await page.evaluate(() => dispatchEvent(new Event('blur')));
      assert.deepEqual((await peek(page)).codes, []);
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      assert.equal((await peek(page)).ui.screen, 'menu');
    },
  ),
  story(
    'what you chose is still there next time, and a broken memory does no harm',
    [1280, 720],
    async (page) => {
      await page.click('[data-act="level"][data-value="hard"]');
      await page.click('.plate.squirrel');
      await page.click('.select [data-act="sfx"]');
      await page.reload();
      await page.waitForSelector('.coin');
      const { ui } = await peek(page);
      assert.deepEqual([ui.level, ui.pick, ui.sfx, ui.screen], ['hard', 'squirrel', false, 'select']);
      await page.evaluate(() => localStorage.setItem('attic-showdown.v1', '{oops'));
      await page.reload();
      await page.waitForSelector('.coin');
      assert.equal((await peek(page)).ui.pick, 'homeowner');
    },
  ),
  story('a whole match to the end, then a rematch and a new choice', [1280, 720], async (page) => {
    await page.click('.coin');
    for (const _ of [1, 2]) {
      await until(page, (x) => x.phase === 'fight', 12000);
      await page.evaluate(async () => {
        const { peek, put } = await import('./js/main.js'),
          { match } = peek();
        put({
          match: {
            ...match,
            fighters: match.fighters.map((f, i) => ({
              ...f,
              y: 0,
              vx: 0,
              vy: 0,
              ...(i
                ? { health: 1, x: 560, act: 'dizzy', t: 0 }
                : { x: 460, act: 'attack', move: 'light', landed: false, t: 0 }),
            })),
          },
        });
      });
      await until(page, (x) => x.phase !== 'fight', 3000);
    }
    await page.waitForSelector('.result', { timeout: 9000 });
    assert.match(await page.textContent('.result'), /HOMEOWNER WINS!.*LONG ENOUGH!/);
    assert.match(await page.textContent('#news'), /Homeowner wins the match/i);
    await page.click('.result [data-act="start"]');
    assert.equal((await until(page, (x) => x.ui.screen === 'fight')).phase, 'ready');
    await page.keyboard.press('Escape');
    await page.click('.panel [data-act="select"]');
    await page.waitForSelector('.coin');
  }),
  story('smooth: twenty seconds against the computer keep the clock', [1280, 720], async (page) => {
    await page.click('.coin');
    const a = await until(page, (x) => x.phase === 'fight'),
      t = Date.now();
    await page.waitForTimeout(6000);
    const b = await peek(page),
      rate = (b.tick - a.tick) / ((Date.now() - t) / 1000);
    assert.ok(rate > 50 && rate < 64, `${rate.toFixed(1)} ticks a second`);
  }),
  story('a hard hit shakes the picture and flashes', [1280, 720], async (page) => {
    assert.ok((await stir(page)).moved > 1000);
  }),
  story(
    'someone who wants less motion gets no shaking, no flash and no blinking bar',
    [1280, 720],
    async (page) => {
      const { moved, bar } = await stir(page);
      assert.equal(moved, 0);
      assert.equal(bar, 'none');
    },
    { reducedMotion: 'reduce' },
  ),
]);
await h.close();
console.log(done.join('\n'));
