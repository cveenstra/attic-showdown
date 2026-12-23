// A headless browser with the game in it, for the checks.
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';
export const SIZES = [
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [2560, 1080],
  [768, 1024],
  [900, 900],
  [844, 390, true],
  [667, 375, true],
  [568, 320, true],
  [932, 430, true],
  [390, 844, true],
  [360, 640, true],
  [320, 568, true],
  [820, 1180, true],
];
export async function house() {
  const site = await serve(),
    browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async ([width, height, touch = false], more = {}) => {
    const context = await browser.newContext({
        viewport: { width, height },
        hasTouch: touch,
        isMobile: touch,
        deviceScaleFactor: touch ? 2 : 1,
        ...more,
      }),
      page = await context.newPage(),
      faults = [];
    page.on('pageerror', (e) => faults.push(`error: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && faults.push(`console: ${m.text()}`));
    page.on('requestfailed', (r) => faults.push(`not loaded: ${r.url()}`));
    page.on(
      'request',
      (r) =>
        !r.url().startsWith(site.url) &&
        !r.url().startsWith('data:') &&
        faults.push(`asks another place: ${r.url()}`),
    );
    await page.goto(site.url);
    await page.waitForSelector('.coin', { timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    return { page, faults, context, url: site.url };
  };
  return {
    open,
    close: async () => {
      await browser.close();
      site.close();
    },
  };
}
