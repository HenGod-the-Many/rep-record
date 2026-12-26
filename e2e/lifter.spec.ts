import { expect, test } from './app';

test.describe('Jordan trains five days a week from the program', () => {
  test.beforeEach(async ({ app }) => {
    await app.addHistory();
    await app.startPlanned();
  });

  test('goes through an exercise one set at a time, and the next one comes up by itself', async ({ app, page }) => {
    await expect(page.getByRole('heading', { name: 'Bench press' })).toBeVisible();
    for (let n = 1; n <= 4; n++) {
      // Filled in from last time, so each set is one tap, and the button is always under the thumb.
      await expect(page.getByText(`Set ${n} of 4`)).toBeVisible();
      await expect(app.button(`Done, log set ${n}`)).toBeInViewport({ ratio: 1 });
      await app.done(n);
      await expect(app.rest).toContainText(n < 4 ? `Next: set ${n + 1}` : 'Next: Incline dumbbell press');
      await page.getByRole('group', { name: new RegExp(`^Difficulty for set ${n}`) }).getByRole('button', { name: '8', exact: true }).click();
      await expect(app.rest.getByRole('button', { name: '8', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await app.ready();
    }
    await expect(page.getByRole('heading', { name: 'Incline dumbbell press' })).toBeVisible();
    expect(await app.rows('setLogs').then((all) => all.filter((l) => l.difficulty === 8 && String(l.id).length > 8))).toHaveLength(4);
  });

  test('taps Done twice by accident, and only one set is logged', async ({ app, page }) => {
    const before = (await app.rows('setLogs')).length;
    await app.button('Done, log set 1').dblclick();
    await expect(app.rest).toBeVisible();
    await page.waitForTimeout(400);
    expect((await app.rows('setLogs')).length).toBe(before + 1);
    await expect(app.rest).toBeVisible();
  });

  test('changes the weight and the reps with a thumb', async ({ app, page }) => {
    const weight = app.focus.getByLabel('Weight, set 1', { exact: true });
    await expect(weight).toHaveValue('175');
    await app.focus.getByLabel('Weight, set 1 up').click();
    await expect(weight).toHaveValue('180');
    await expect(page.getByText('45 + 10 + 10 + 2.5 each side')).toBeVisible();
    await app.focus.getByLabel('Reps, set 1 down').click();
    await expect(app.focus.getByLabel('Reps, set 1', { exact: true })).toHaveValue('6');
    await app.done(1);
    await expect(app.rest).toContainText('180 lb × 6');
    await app.ready();
    await expect(app.button(/^Set 1 was 180 lb × 6/)).toBeVisible();
  });

  test('looks at the full list, and does the machine that is free first', async ({ app, page }) => {
    await app.button('Full list').click();
    await expect(app.sheet).toContainText('0 of 19 sets');
    await app.sheet.getByRole('button', { name: /Cable lateral raise/ }).click();
    await expect(page.getByRole('heading', { name: 'Cable lateral raise' })).toBeVisible();
    for (const n of [1, 2, 3]) {
      await app.done(n);
      await app.ready();
    }
    // Then back to the one that was passed over.
    await expect(page.getByRole('heading', { name: 'Bench press' })).toBeVisible();
    await app.button('Full list').click();
    await expect(app.sheet).toContainText('3 of 19 sets');
    await expect(app.sheet.getByRole('button', { name: /Done: ?Cable lateral raise/ })).toBeVisible();
  });

  test('swaps an exercise for today when the bench is taken', async ({ app, page }) => {
    await app.button('Swap').click();
    await app.sheet.getByLabel('Search exercises').fill('dumbbell press');
    await app.sheet.getByRole('button', { name: /^Dumbbell press/ }).click();
    await expect(page.getByRole('heading', { name: 'Dumbbell press' })).toBeVisible();
    await expect(page.getByText('swapped for this workout')).toBeVisible();
    await app.go('/plans');
    await app.content.getByRole('button', { name: /^Push/ }).click();
    await expect(page.locator('.entries')).toContainText('Bench press');
  });

  test('rests with the clock on the plate, longer if needed, and is told when it is over', async ({ app, page }) => {
    await app.done(1);
    await expect(app.rest).toContainText('1:30');
    await page.getByLabel('15 seconds more rest').click();
    await expect(app.rest).toContainText(/1:4\d/);
    // It keeps going on another screen, and through a reload.
    await app.back();
    await app.tab('Calendar');
    await expect(page.locator('.open-bar')).toContainText(/1:[34]\d/);
    await page.reload();
    await page.locator('.open-bar').click();
    await expect(app.rest).toContainText('Next: set 2');
    await page.clock.fastForward(110_000);
    await expect(app.rest.getByRole('alert')).toHaveText('Rest over');
    await app.ready();
    await expect(page.getByText('Set 2 of 4')).toBeVisible();
  });

  test('sees a record the moment it happens, and again at the end', async ({ app, page }) => {
    await app.focus.getByLabel('Weight, set 1', { exact: true }).fill('225');
    await app.done(1);
    await expect(app.rest.getByText('New record')).toHaveCount(1);
    await app.finish();
    await expect(page.getByText('New records')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Bench press.*Heaviest.*225 lb/ })).toBeVisible();
  });

  test('looks at History mid-workout and comes back to the same set', async ({ app, page }) => {
    await app.done(1);
    await app.ready();
    await app.button('History').click();
    await expect(page.getByText('Next time', { exact: true })).toBeVisible();
    await app.back();
    await expect(page.getByRole('heading', { name: 'Bench press' })).toBeVisible();
    await expect(page.getByText('Set 2 of 4')).toBeVisible();
  });

  test('has a set-up note and a rest of its own for an exercise', async ({ app, page }) => {
    const [bench] = (await app.rows<{ id: string; name: string }>('exercises')).filter((e) => e.name === 'Bench press');
    const log = await app.hash();
    await app.go(`/exercises/${bench.id}`);
    await page.getByLabel(/^Set-up note/).fill('Pins at 6');
    await page.getByLabel('Rest after a set').selectOption({ label: '3 min' });
    await expect(page.getByText('Saved.')).toBeVisible();
    await app.go(log.slice(1));
    await expect(app.focus.getByText('Pins at 6')).toBeVisible();
    await app.done(1);
    await expect(app.rest).toContainText('3:00');
  });

  test('keeps the rests short: 30 seconds', async ({ app, page }) => {
    const log = await app.hash();
    await app.go('/settings');
    await app.button(/^Rest timer/).click();
    await app.sheet.getByRole('radio', { name: '30 s' }).click();
    await expect(app.button(/^Rest timer/)).toContainText('30 s');
    await app.go(log.slice(1));
    await app.done(1);
    await expect(app.rest).toContainText(/0:(30|29)/);
    await page.clock.fastForward(31_000);
    await expect(app.rest.getByRole('alert')).toHaveText('Rest over');
  });
});

test.describe('Jordan opens every exercise with all its sets', () => {
  test.beforeEach(async ({ app }) => {
    await app.addHistory();
    await app.startPlanned();
    await app.allSets();
  });

  test('ticks through an exercise with one hand, and the next one comes up by itself', async ({ app, page }) => {
    // Filled in from last time, so each set is one tap.
    for (let n = 1; n <= 4; n++) await app.tickSet(n);
    await expect(app.current).toContainText('Incline dumbbell press');
    // Still open for its rating; rating the last set folds it and brings up the next.
    await page.getByRole('group', { name: /^Difficulty for set 4/ }).getByRole('button', { name: '8', exact: true }).click();
    await expect(page.getByRole('button', { name: /^Bench press, 4 sets/ })).toBeVisible();
    await expect(app.current.getByLabel('Log set 1', { exact: true })).toBeInViewport();
    await expect.poll(async () => (await app.current.boundingBox())!.y).toBeLessThan(200);
  });

  test('a card that folds above does not move the set under the thumb', async ({ app, page }) => {
    for (let n = 1; n <= 4; n++) await app.tickSet(n);
    const next = app.current.getByLabel('Weight, set 1', { exact: true });
    await next.scrollIntoViewIfNeeded();
    const before = (await next.boundingBox())!.y;
    await app.tap(1); // this folds Bench press, which is above
    await expect(page.getByRole('button', { name: /^Bench press, 4 sets/ })).toBeAttached();
    await page.waitForTimeout(300);
    expect(Math.abs((await next.boundingBox())!.y - before)).toBeLessThan(4);
  });

  test('a line that appears above while the screen is scrolling does not move the set either', async ({ app, page }) => {
    // What Safari did now and then: the line lands just before the browser reports the scroll that made room for it.
    await app.content.evaluate((e) => e.scrollTo(0, 200));
    await app.tickSet(1);
    await page.waitForTimeout(300);
    const row = app.current.getByLabel('Set 1 logged');
    const before = (await row.boundingBox())!.y;
    await app.content.evaluate((box) => {
      const line = document.createElement('p');
      line.style.cssText = 'height: 44px; margin: 0';
      box.querySelector('.log-screen .subtitle')!.append(line);
      box.dispatchEvent(new Event('scroll'));
    });
    await page.waitForTimeout(200);
    expect(Math.abs((await row.boundingBox())!.y - before)).toBeLessThan(4);
  });

  test('rests between sets, longer or shorter, and is told when it is over', async ({ app, page }) => {
    await app.tickSet(1);
    const rest = page.getByRole('group', { name: 'Rest timer' });
    await expect(rest).toContainText('1:30');
    await page.getByLabel('15 seconds more rest').click();
    await expect(rest).toContainText(/1:4\d/);
    // It keeps going on another screen.
    await app.tab('Calendar');
    await expect(page.locator('.open-bar')).toContainText(/1:[34]\d/);
    await page.locator('.open-bar').click();
    await page.clock.fastForward(110_000);
    await expect(rest).toContainText('Rest over');
    await rest.getByRole('button', { name: 'Done' }).click();
    await expect(rest).toHaveCount(0);
  });

  test('sees a record the moment it happens, and again at the end', async ({ app, page }) => {
    await app.current.getByLabel('Weight, set 1', { exact: true }).fill('225');
    await app.tickSet(1);
    await expect(app.current.getByText('New record')).toHaveCount(1);
    await app.button('Finish workout').click();
    await app.sheet.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByText('New records')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Bench press.*Heaviest.*225 lb/ })).toBeVisible();
  });

  test('looks at History mid-workout and comes back to the same place', async ({ app, page }) => {
    const history = page.getByRole('button', { name: 'History' }).nth(3);
    await history.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const at = await app.content.evaluate((e) => e.scrollTop);
    expect(at).toBeGreaterThan(1000);
    await history.click();
    await expect(page.getByText('Next time', { exact: true })).toBeVisible();
    expect(await app.content.evaluate((e) => e.scrollTop)).toBe(0);
    await app.back();
    await expect.poll(async () => Math.abs((await app.content.evaluate((e) => e.scrollTop)) - at)).toBeLessThan(80);
  });

  test('adds an exercise to today only', async ({ app, page }) => {
    await app.menu('Add an exercise…');
    await page.getByRole('group', { name: 'Muscle group' }).getByRole('button', { name: 'Calves' }).click();
    await page.getByRole('button', { name: /^Standing calf raise/ }).click();
    await expect(app.toast).toContainText('Standing calf raise added');
    await expect(page.getByText('Standing calf raise', { exact: true })).toBeAttached();
    const [session] = (await app.rows<{ finishedAt: number | null; extraEntries?: object[] }>('sessions')).filter((s) => s.finishedAt === null);
    expect(session.extraEntries).toHaveLength(1);
    // The saved workout is as it was.
    await app.go('/plans');
    await app.content.getByRole('button', { name: /^Push/ }).click();
    await expect(page.locator('.entries')).toContainText('Rope tricep extensions');
    await expect(page.locator('.entries')).not.toContainText('Standing calf raise');
  });

  test('goes back to one set at a time, at the set to do next', async ({ app, page }) => {
    await app.tickSet(1);
    await app.button('One set at a time').click();
    await expect(app.rest).toContainText('Next: set 2');
    await app.ready();
    await expect(page.getByText('Set 2 of 4')).toBeVisible();
  });
});

for (const view of ['one set at a time', 'all the sets']) test(`a superset rests after the round, not in between, with ${view}`, async ({ app, page }) => {
  await app.addHistory();
  await app.go('/plans');
  await page.getByRole('button', { name: /^Push/ }).click();
  await app.button('Superset / circuit…').click();
  await page.getByRole('button', { name: /Bench press/ }).first().click();
  await page.getByRole('button', { name: /Incline dumbbell press/ }).first().click();
  await app.button('Make superset').click();
  await app.tab('Home');
  await app.startPlanned();
  if (view === 'one set at a time') {
    await expect(page.getByText('Round 1 of 3, with Incline dumbbell press')).toBeVisible();
    await app.done(1);
    await expect(page.getByRole('heading', { name: 'Incline dumbbell press' })).toBeVisible();
    await expect(app.rest).toHaveCount(0);
    await expect(app.focus.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
    await app.done(1);
    await expect(app.rest).toContainText('Next: Bench press');
    return;
  }
  await app.allSets();
  await app.current.getByLabel('Log set 1').first().click();
  await expect(app.current.getByLabel('Set 1 logged')).toHaveCount(1);
  await expect(page.getByLabel('Rest timer')).toHaveCount(0);
  await app.current.getByLabel('Log set 1').first().click();
  await expect(page.getByLabel('Rest timer')).toBeVisible();
});

test('a run is logged with one tap and later changes save by themselves', async ({ app, page }) => {
  await app.button('Start a workout').click();
  await app.sheet.getByRole('button', { name: /^Empty workout/ }).click();
  await app.button('Add exercise').click();
  await page.getByLabel('Search exercises').fill('run');
  await page.getByRole('button', { name: /^Run/ }).click();
  await page.getByLabel('Log activity').click();
  await expect(page.getByRole('heading', { name: "That's everything" })).toBeVisible();
  await app.menu('Change sets or order');
  await expect(page.getByLabel('Update activity')).toBeVisible();
  await page.getByLabel('5 minutes more').click();
  await expect.poll(async () => (await app.rows<{ parts: { seconds: number }[] }>('setLogs'))[0].parts[0].seconds).toBe(35 * 60);
});
