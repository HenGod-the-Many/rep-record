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
  // A lifting workout, not one of the runs.
  const sessions = (await app.rows<{ id: string; date: string }>('sessions')).filter((x) => !x.id.startsWith('s-c-')).sort((a, b) => (a.date < b.date ? 1 : -1));
  const entry = (await app.rows<{ id: string; planId: string }>('planExercises')).find((e) => e.planId === push)!.id;
  return {
    home: '/today',
    calendar: '/calendar',
    day: '/day/2026-12-08',
    log: `/log/${sessions[0].id}`,
    done: `/done/${sessions[0].id}?back=/workouts`,
    workouts: '/workouts',
    progress: '/body',
    strength: '/body?p=strength',
    cardio: '/body?p=cardio',
    body: '/body?p=body',
    recovery: '/body?p=recovery',
    waist: '/body/waist',
    bodyweight: '/body/bodyweight',
    history: `/exercises/${bench}/history`,
    exercise: `/exercises/${bench}`,
    exercises: '/exercises',
    allExercises: '/exercises/all',
    libraryExercise: '/exercises/lib-tuck-planche/history',
    skills: '/skills',
    skill: '/skills/planche',
    plans: '/plans',
    plan: `/plans/${push}`,
    entry: `/plans/${push}/entry/${entry}`,
    picker: `/pick?mode=add&plan=${push}`,
    programs: '/splits',
    program: `/splits/${await id('splits')}`,
    warmups: '/warmups',
    warmup: `/warmups/${await id('warmups')}`,
    addMoves: `/warmups/${await id('warmups')}/add`,
    stretching: '/warmups/stretch-hips/go',
    move: '/move/2026-12-22',
    settings: '/settings',
    measurements: '/settings/body',
  };
}

for (const [name, size, zoom] of [
  ['a small phone', { width: 320, height: 568 }, 1],
  ['large text', { width: 390, height: 844 }, 1.35],
] as const) {
  test(`nothing runs off the side on ${name}`, async ({ app, page }) => {
    await page.setViewportSize(size);
    await app.addHistory();
    await app.addTheRest();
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

for (const [name, size, zoom] of [
  ['a small phone', { width: 320, height: 568 }, 1],
  ['large text', { width: 390, height: 763 }, 1.35],
] as const) {
  test(`the next button is always in reach during a workout on ${name}`, async ({ app, page }) => {
    await page.setViewportSize(size);
    await app.addHistory();
    if (zoom !== 1) await page.addStyleTag({ content: `html { font-size: ${zoom * 100}% !important }` });
    // The warm-up: beginning, and with its clock running.
    await app.button('Start workout').click();
    await expect(app.button('Start')).toBeInViewport({ ratio: 1 });
    await app.button('Start').click();
    await expect(app.button('Start now')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.rest-big')).toBeInViewport({ ratio: 1 });
    await app.button('Skip warm-up').click();
    await expect(app.focus.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
    for (const n of [1, 2]) {
      await expect(app.button(`Done, log set ${n}`)).toBeInViewport({ ratio: 1 });
      await expect(app.focus.getByLabel(`Weight, set ${n}`, { exact: true })).toBeInViewport({ ratio: 0.9 });
      await app.done(n);
      await expect(app.button("I'm ready")).toBeInViewport({ ratio: 0.9 });
      await page.waitForTimeout(350);
      await app.ready();
    }
    // Nor does a message cover it.
    await app.menu('Add an exercise…');
    await page.getByRole('button', { name: /^Standing calf raise/ }).click();
    const done = app.button('Done, log set 3');
    await expect(done).toBeVisible();
    await expect(app.toast).toBeVisible();
    const gap = async () => {
      const [message, button] = [(await app.toast.boundingBox())!, (await done.boundingBox())!];
      return button.y - (message.y + message.height);
    };
    await expect.poll(gap).toBeGreaterThan(-1); // it slides in
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen passes the accessibility check, ${scheme}`, async ({ app, page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.addHistory();
    await app.addTheRest();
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
    const check = async () => (await checker(page).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`);
    await app.button('Start workout').click();
    await expect(app.button('Skip warm-up')).toBeVisible();
    expect(await check()).toEqual([]);
    await app.button('Start').click();
    await page.clock.runFor(6_000);
    await expect(app.button('Pause')).toBeVisible();
    expect(await check()).toEqual([]);
    await app.button('All moves').click();
    expect(await check()).toEqual([]);
    await page.keyboard.press('Escape');
    await app.button('Skip warm-up').click();
    await expect(app.focus.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
    expect(await check()).toEqual([]);
    await app.done(1);
    await expect(app.rest).toBeVisible();
    expect(await check()).toEqual([]);
    await app.ready();
    await app.button('Full list').click();
    expect(await check()).toEqual([]);
    await page.keyboard.press('Escape');
    await app.allSets();
    await app.current.getByLabel('Delete set 1').click();
    await expect(app.current.getByLabel('Log set 1', { exact: true })).toBeVisible();
    await app.tickSet(1);
    await expect(app.toast).toBeVisible();
    expect(await check()).toEqual([]);
    await app.button('Finish workout').click();
    await expect(app.sheet).toBeVisible();
    expect(await check()).toEqual([]);
  });
}

for (const color of ['Blue', 'Green', 'Red', 'Black']) test(`${color.toLowerCase()} passes the accessibility check, light and dark`, async ({ app, page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await app.addHistory();
  await app.addTheRest();
  await app.startPlanned();
  const log = (await app.hash()).slice(1);
  const bad: string[] = [];
  for (const theme of ['Light', 'Dark']) {
    await app.go('/settings');
    await page.getByRole('radio', { name: color }).click();
    await app.button(theme).click();
    for (const path of ['/settings', '/today', '/calendar', '/body', '/body?p=strength', '/body?p=cardio', '/body?p=recovery', log]) {
      await app.go(path);
      await page.waitForTimeout(200);
      const { violations } = await checker(page).disableRules(['label-content-name-mismatch']).analyze();
      for (const v of violations) bad.push(`${color} ${theme} ${path}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(' ')}`);
    }
  }
  expect(bad).toEqual([]);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`the sheets pass the accessibility check, ${scheme}`, async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.addHistory();
    const bad: string[] = [];
    const check = async (name: string) => {
      await expect(app.sheet).toBeVisible();
      await page.waitForTimeout(250);
      for (const v of (await checker(page).analyze()).violations) bad.push(`${name}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(' ')}`);
      await page.keyboard.press('Escape');
      await expect(app.sheet).toHaveCount(0);
    };
    await app.go('/today');
    await page.locator('.home-facts').click();
    await check('today');
    await app.button('Write a note for today').click();
    await check('note');
    await app.go('/calendar?m=2026-12&d=2026-12-16');
    await app.button('See what I did').click();
    await check('a day done');
    await app.go('/body');
    await app.button('Choose what shows').click();
    await check('what shows');
    await app.go('/body?p=strength');
    await app.button('Choose your lifts').click();
    await check('your lifts');
    await app.go('/body?p=cardio');
    await app.button('Change your goal').click();
    await check('cardio goal');
    for (const [row, name] of [['', 'add'], ['Workout', 'add a workout'], ['Cardio', 'add cardio'], ['Bodyweight', 'weigh in'], ['How you feel', 'how you feel'], ['Photo or measurement', 'add a measurement'], ['Sick or resting', 'sick or resting']]) {
      await app.button('Add something').click();
      if (row) await app.sheet.getByRole('button', { name: new RegExp(`^${row}`) }).click();
      await check(name);
    }
    await app.go('/settings');
    await app.button(/^Rest timer/).click();
    await check('rest timer');
    await page.evaluate(() => new Promise<void>((ok) => {
      const open = indexedDB.open('workout-journal');
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').delete('lastBackupAt');
        tx.oncomplete = () => { open.result.close(); ok(); };
      };
    }));
    await app.go('/today');
    await page.reload();
    await app.button('Snooze').click();
    await check('snooze the backup reminder');
    await app.go('/splits');
    await app.button('New program').click();
    await check('new program');
    await app.go('/warmups/warmup-push');
    await page.locator('.move-main').first().click();
    await check('a move');
    await app.button(/^Comes up by itself on/).click();
    await check('which days');
    await app.go('/warmups/warmup-push/add');
    await app.button('Write your own move').click();
    await check('own move');
    await app.go('/exercises/lib-tuck-planche/history');
    await app.button('Add to a workout').click();
    await check('add to a workout');
    expect(bad).toEqual([]);
  });
}
