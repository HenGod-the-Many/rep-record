import type { Page } from '@playwright/test';
import { expect, test, type App } from './app';
import { screens } from './screens';

/**
 * What an iPhone does and no desktop browser does by itself, acted out here
 * (W-37). The sizes are from Taylor's phone: 440 x 956 points, a 62 point
 * status bar, 34 points for the home bar.
 */
const STATUS_BAR = 62;
/** iOS 26 blurs the top of a home-screen app down to about here. */
const BLUR_ENDS = STATUS_BAR + 36;

async function notch(page: Page, height = 956) {
  await page.setViewportSize({ width: 440, height });
  const cdp = await page.context().newCDPSession(page);
  const insets = { top: STATUS_BAR, topMax: STATUS_BAR, bottom: 34, bottomMax: 34 };
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets } as never);
}

/** The highest thing you can see: words, an icon, or a box with its own colour. */
const highest = (app: App, inside = '.content') =>
  app.page.locator(inside).evaluate((root) => {
    let best = { y: Infinity, what: '' };
    const see = (r: DOMRect, what: string) => {
      if (r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < best.y) best = { y: r.top, what };
    };
    const page = getComputedStyle(document.body).backgroundColor;
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('.visually-hidden') || !el.checkVisibility({ opacityProperty: true })) continue;
      const colour = getComputedStyle(el).backgroundColor;
      if (el.tagName === 'svg' || el.tagName === 'IMG' || (colour !== page && !/, 0\)$/.test(colour))) see(el.getBoundingClientRect(), el.outerHTML.slice(0, 80));
      for (const n of el.childNodes) {
        if (n.nodeType !== Node.TEXT_NODE || !n.textContent!.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        see(range.getBoundingClientRect(), n.textContent!.trim().slice(0, 40));
      }
    }
    return best;
  });

test.describe('under the notch', () => {
  // Only Chromium can pretend to have a notch.
  test.skip(({ browserName }) => browserName !== 'chromium');

  test('no screen opens with anything in the blur at the top', async ({ app, page }) => {
    test.setTimeout(60_000);
    await notch(page);
    await app.addHistory();
    await app.addTheRest();
    const bad: string[] = [];
    for (const [screen, path] of Object.entries(await screens(app))) {
      await app.go(path);
      await page.waitForTimeout(250);
      const { y, what } = await highest(app);
      if (y < BLUR_ENDS - 1) bad.push(`${screen}: ${what} at ${Math.round(y)}`);
    }
    expect(bad).toEqual([]);
  });

  test('nor does a workout, one set at a time', async ({ app, page }) => {
    await notch(page);
    await app.addHistory();
    const clear = async () => expect((await highest(app)).y).toBeGreaterThanOrEqual(BLUR_ENDS - 1);
    await app.button('Start workout').click();
    await expect(app.button('Skip warm-up')).toBeVisible();
    await clear();
    await app.button('Skip warm-up').click();
    await expect(app.focus.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
    await clear();
    await app.done(1);
    await expect(app.button("I'm ready")).toBeVisible();
    await clear();
  });

  test('what stays at the top while you scroll is clear of the blur, and covers what goes past', async ({ app, page }) => {
    await notch(page);
    await app.addHistory();
    const session = (await app.rows<{ id: string; date: string }>('sessions')).filter((x) => !x.id.startsWith('s-c-'))[0].id;
    for (const [path, bar, words] of [
      ['/body?p=strength', '.progress-switch', '.progress-switch button'],
      [`/log/${session}`, '.workout-timer', '.timer-label'],
    ]) {
      await app.go(path);
      await expect(page.locator(bar)).toBeVisible();
      await page.waitForTimeout(400);
      await app.content.evaluate((c) => { c.scrollTop = 420; });
      const top = () => page.locator(words).first().evaluate((e) => e.getBoundingClientRect().top);
      await expect.poll(top).toBeGreaterThanOrEqual(BLUR_ENDS - 1);
      expect(await top()).toBeLessThan(BLUR_ENDS + 16);
      // Nothing shows through above it, from the clock down.
      const above = await page.locator(bar).evaluate((e) => {
        const to = e.getBoundingClientRect().top;
        const seen = [];
        for (let y = 2; y < to; y += 12) for (const x of [30, 220, 410]) if (!e.contains(document.elementFromPoint(x, y))) seen.push(`${x},${y}`);
        return seen;
      });
      expect(above).toEqual([]);
    }
  });

  test('the words under the tabs stay above the line where an iPhone stops drawing', async ({ app, page }) => {
    // The page is short by the status bar and only lvh knows the full height.
    const line = 956 - STATUS_BAR;
    await page.route('**/*.css', async (route) => {
      const css = await (await route.fetch()).text();
      await route.fulfill({ contentType: 'text/css', body: css.replaceAll('(display-mode:standalone)', '(min-width:1px)').replaceAll('100lvh', '956px') });
    });
    await notch(page, line);
    await page.reload();
    await app.addHistory();
    for (const label of await page.locator('.tabbar button span').all()) {
      const box = (await label.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(line);
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(956);
    // The same for the buttons at the bottom of a workout.
    await app.startPlanned();
    const list = (await app.button('Full list').boundingBox())!;
    expect(list.y + list.height).toBeLessThanOrEqual(line);
  });
});

test('no screen can be pushed sideways, with date boxes the way an iPhone draws them', async ({ app, page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await app.addHistory();
  await app.addTheRest();
  const bad: string[] = [];
  const check = async (screen: string, box = '.content') => {
    await page.waitForTimeout(200);
    const wide = await page.locator(box).evaluate((c) => {
      // Left to itself, an iPhone adds the padding of a date or time box to its width.
      for (const el of document.querySelectorAll<HTMLElement>('input[type="date"], input[type="time"]')) if (getComputedStyle(el).appearance !== 'none') el.style.boxSizing = 'content-box';
      return { by: c.scrollWidth - c.clientWidth, moves: getComputedStyle(c).overflowX };
    });
    if (wide.by > 1) bad.push(`${screen}: ${wide.by} px too wide`);
    if (box === '.content' && wide.moves !== 'hidden') bad.push(`${screen}: slides sideways`);
  };
  const all = await screens(app);
  for (const [screen, path] of Object.entries(all)) {
    await app.go(path);
    await check(screen);
  }
  // A program with a clock time, and with the form for one more workout open.
  await app.go(all.program);
  await page.getByLabel(/^Time for/).first().selectOption('custom');
  await app.button('Add a workout to day 6').click();
  await check('program, being changed');
  // The sheets with a date in them.
  await app.go('/today');
  await app.button('Add something').click();
  for (const name of ['Bodyweight', 'Cardio']) {
    await app.sheet.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await check(name, '.ui-sheet-body');
    await app.sheet.getByRole('button', { name: 'Cancel' }).click();
    if (name === 'Bodyweight') await app.button('Add something').click();
  }
  expect(bad).toEqual([]);
});
