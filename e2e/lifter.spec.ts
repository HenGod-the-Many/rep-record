import { expect, test } from './app';

test.describe('Jordan trains five days a week from the program', () => {
  test.beforeEach(async ({ app }) => {
    await app.addHistory();
    await app.startPlanned();
    await expect(app.current).toBeVisible();
  });

  test('ticks through an exercise with one hand, and the next one comes up by itself', async ({ app, page }) => {
    // Filled in from last time, so each set is one tap.
    for (let n = 1; n <= 4; n++) await app.tickSet(n);
    await expect(app.current).toContainText('Incline dumbbell press');
    // Still open for its rating; rating the last set folds it and brings up the next.
    await page.getByRole('group', { name: /^Difficulty for set 4/ }).getByRole('button', { name: '8', exact: true }).click();
    await expect(page.getByRole('button', { name: /^Bench press · 4 sets/ })).toBeVisible();
    await expect(app.current.getByLabel('Log set 1', { exact: true })).toBeInViewport();
    await expect.poll(async () => (await app.current.boundingBox())!.y).toBeLessThan(200);
  });

  test('a card that folds above does not move the set under the thumb', async ({ app, page }) => {
    for (let n = 1; n <= 4; n++) await app.tickSet(n);
    const next = app.current.getByLabel('Weight, set 1', { exact: true });
    await next.scrollIntoViewIfNeeded();
    const before = (await next.boundingBox())!.y;
    await app.tap(1); // this folds Bench press, which is above
    await expect(page.getByRole('button', { name: /^Bench press · 4 sets/ })).toBeAttached();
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
    // It keeps going on another screen, and through a reload.
    await app.tab('Calendar');
    await expect(app.button(/Resume/)).toContainText(/1:[34]\d/);
    await page.reload();
    await app.button(/Resume/).click();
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
    await app.content.evaluate((e) => e.scrollTo(0, 1400));
    await expect.poll(() => app.content.evaluate((e) => e.scrollTop)).toBe(1400);
    await page.waitForTimeout(100);
    await page.getByRole('button', { name: 'History' }).nth(3).click();
    await expect(page.getByText('Next time', { exact: true })).toBeVisible();
    expect(await app.content.evaluate((e) => e.scrollTop)).toBe(0);
    await app.back();
    await expect.poll(async () => Math.abs((await app.content.evaluate((e) => e.scrollTop)) - 1400)).toBeLessThan(80);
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

  test('has a set-up note and a rest of its own for an exercise', async ({ app, page }) => {
    const [bench] = (await app.rows<{ id: string; name: string }>('exercises')).filter((e) => e.name === 'Bench press');
    const log = await app.hash();
    await app.go(`/exercises/${bench.id}`);
    await page.getByLabel(/^Set-up note/).fill('Pins at 6');
    await page.getByLabel('Rest after a set').selectOption({ label: '3 min' });
    await expect(page.getByText('Saved.')).toBeVisible();
    await app.go(log.slice(1));
    await expect(app.current.getByText('Pins at 6')).toBeVisible();
    await app.tickSet(1);
    await expect(page.getByRole('group', { name: 'Rest timer' })).toContainText('3:00');
  });
});

test('a superset rests after the round, not in between', async ({ app, page }) => {
  await app.addHistory();
  await app.go('/plans');
  await page.getByRole('button', { name: /^Push/ }).click();
  await app.button('Superset / circuit…').click();
  await page.getByRole('button', { name: /Bench press/ }).first().click();
  await page.getByRole('button', { name: /Incline dumbbell press/ }).first().click();
  await app.button('Make superset').click();
  await app.tab('Home');
  await app.startPlanned();
  await app.current.getByLabel('Log set 1').first().click();
  await expect(app.current.getByLabel('Set 1 logged')).toHaveCount(1);
  await expect(page.getByLabel('Rest timer')).toHaveCount(0);
  await app.current.getByLabel('Log set 1').first().click();
  await expect(page.getByLabel('Rest timer')).toBeVisible();
});

test('a run is logged with one tap and later changes save by themselves', async ({ app, page }) => {
  await app.button('Start a workout').click();
  await app.sheet.getByRole('button', { name: /^Empty workout/ }).click();
  await app.button('+ Add exercise').click();
  await page.getByLabel('Search exercises').fill('run');
  await page.getByRole('button', { name: /^Run/ }).click();
  await page.getByLabel('Log activity').click();
  await expect(page.getByLabel('Update activity')).toBeVisible();
  await page.getByLabel('5 minutes more').click();
  await expect.poll(async () => (await app.rows<{ parts: { seconds: number }[] }>('setLogs'))[0].parts[0].seconds).toBe(35 * 60);
});
