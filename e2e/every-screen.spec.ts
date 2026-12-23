import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test, type App } from './app';

/**
 * The automatic part of WCAG 2.2 AA. (A calendar day reads "21 Push" and is
 * spoken "Mon 21 Dec: Push, planned", so the check that the two match word for
 * word is off there.)
 */
const checker = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);

/** Every screen, with believable data in it. */
async function screens(app: App): Promise<Record<string, string>> {
  const id = async (table: string, name?: string) => (await app.rows<{ id: string; name?: string }>(table)).find((r) => !name || r.name === name)!.id;
  const push = await id('plans', 'Push');
  const bench = await id('exercises', 'Bench press');
  const sessions = (await app.rows<{ id: string; date: string }>('sessions')).sort((a, b) => (a.date < b.date ? 1 : -1));
  const entry = (await app.rows<{ id: string; planId: string }>('planExercises')).find((e) => e.planId === push)!.id;
  return {
    home: '/today',
    calendar: '/calendar',
    day: '/day/2026-12-08',
    log: `/log/${sessions[0].id}`,
    done: `/done/${sessions[0].id}?back=/workouts`,
    workouts: '/workouts',
    progress: '/body',
    bodyweight: '/body/bodyweight',
    history: `/exercises/${bench}/history`,
    exercise: `/exercises/${bench}`,
    exercises: '/exercises',
    plans: '/plans',
    plan: `/plans/${push}`,
    entry: `/plans/${push}/entry/${entry}`,
    picker: `/pick?mode=add&plan=${push}`,
    programs: '/splits',
    program: `/splits/${await id('splits')}`,
    warmups: '/warmups',
    warmup: `/warmups/${await id('warmups')}`,
    move: '/move/2026-12-22',
    settings: '/settings',
  };
}

for (const [name, size, zoom] of [
  ['a small phone', { width: 320, height: 568 }, 1],
  ['large text', { width: 390, height: 844 }, 1.35],
] as const) {
  test(`nothing runs off the side on ${name}`, async ({ app, page }) => {
    await page.setViewportSize(size);
    await app.addHistory();
    if (zoom !== 1) await page.addStyleTag({ content: `html { font-size: ${zoom * 100}% !important }` });
    const bad: string[] = [];
    for (const [screen, path] of Object.entries(await screens(app))) {
      await app.go(path);
      await page.waitForTimeout(250);
      for (const x of await app.content.evaluate((c) => {
        const out: string[] = [];
        if (c.scrollWidth > c.clientWidth + 1) out.push(`${c.scrollWidth - c.clientWidth} px too wide`);
        for (const el of c.querySelectorAll<HTMLElement>('button, input, select, textarea')) {
          const b = el.getBoundingClientRect();
          // A row of chips scrolls sideways on purpose.
          if (b.width && !el.closest('.muscle-chips') && (b.right > window.innerWidth + 1 || b.left < -1)) out.push(`off the side: ${el.getAttribute('aria-label') ?? el.innerText}`);
        }
        return out;
      })) bad.push(`${screen}: ${x}`);
    }
    expect(bad).toEqual([]);
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen passes the accessibility check, ${scheme}`, async ({ app, page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.addHistory();
    const bad: string[] = [];
    for (const [screen, path] of Object.entries(await screens(app))) {
      await app.go(path);
      await page.waitForTimeout(250);
      const { violations } = await checker(page).disableRules(screen === 'calendar' ? ['label-content-name-mismatch'] : []).analyze();
      for (const v of violations) bad.push(`${screen}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(' ')}`);
    }
    expect(bad).toEqual([]);
  });

  test(`a running workout passes the accessibility check, ${scheme}`, async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.addHistory();
    await app.button('Start workout').click();
    await app.tickSet(1);
    await app.current.getByLabel('Delete set 1').click();
    await expect(app.current.getByLabel('Log set 1', { exact: true })).toBeVisible();
    await app.tickSet(1);
    await expect(app.toast).toBeVisible();
    const check = async () => (await checker(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`);
    expect(await check()).toEqual([]);
    await app.button('Finish workout').click();
    await expect(app.sheet).toBeVisible();
    expect(await check()).toEqual([]);
  });
}
