import { expect, test } from './app';

/** Warm-ups, cool-downs and stretching (W-33). The day in the tests is a push day. */
test.describe('Robin warms up properly', () => {
  test.beforeEach(async ({ app }) => app.addHistory());

  test('is given a warm-up that fits the day, runs it with the phone on the floor, and lands on the first exercise', async ({ app, page }) => {
    await app.button('Start workout').click();
    await expect(page.getByText('Push warm-up, 1 of 9')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Jumping jacks' })).toBeVisible();
    await app.button('Start').click();
    await expect(page.getByText('get ready')).toBeVisible();
    // 5 seconds to get ready, 45 of jumping jacks, then the next one by itself.
    await page.clock.runFor(5_500);
    await expect(page.getByText('to go')).toBeVisible();
    await page.clock.runFor(46_000);
    await expect(page.getByRole('heading', { name: 'Arm circles' })).toBeVisible();
    await page.clock.runFor(36_000);
    // Reps have no clock: it waits for you.
    await expect(page.getByRole('heading', { name: 'Open books' })).toBeVisible();
    await page.clock.runFor(60_000);
    await expect(page.getByRole('heading', { name: 'Open books' })).toBeVisible();
    for (let i = 3; i <= 9; i++) {
      await expect(page.getByText(`Push warm-up, ${i} of 9`)).toBeVisible();
      await app.pause();
      await app.button('Done').click();
    }
    await expect(app.focus.getByRole('heading', { name: 'Bench press' })).toBeVisible();
    const [s] = (await app.rows<{ finishedAt: number | null; warmupChecked: number[] }>('sessions')).filter((x) => x.finishedAt === null);
    expect(s.warmupChecked).toHaveLength(9);
  });

  test('pauses, goes back, skips one, and takes the short one instead', async ({ app, page }) => {
    await app.button('Start workout').click();
    await app.button('Start').click();
    await page.clock.runFor(8_000);
    await app.button('Pause').click();
    const left = await page.locator('.rest-big').innerText();
    await page.clock.runFor(20_000);
    expect(await page.locator('.rest-big').innerText()).toBe(left);
    await app.pause();
    await app.button('Go on').click();
    await app.button('Skip this').click();
    await expect(page.getByRole('heading', { name: 'Arm circles' })).toBeVisible();
    await app.button('Back one').click();
    await expect(page.getByRole('heading', { name: 'Jumping jacks' })).toBeVisible();
    await app.menu('Another warm-up…');
    await app.sheet.getByRole('button', { name: /^Quick warm-up/ }).click();
    await expect(page.getByText('Quick warm-up, 1 of 5')).toBeVisible();
    // Any move, straight from the list.
    await app.button('All moves').click();
    await app.sheet.locator('.plan-list button').nth(2).click();
    await expect(page.getByText('Quick warm-up, 3 of 5')).toBeVisible();
    await app.button('Skip warm-up').click();
    await expect(app.focus.getByRole('heading', { name: 'Bench press' })).toBeVisible();
  });

  test('cools down after the last set, and it does not make the workout longer', async ({ app, page }) => {
    const push = (await app.rows<{ id: string; name: string }>('plans')).find((p) => p.name === 'Push')!.id;
    // A short one, so the end is near.
    await app.go(`/plans/${push}`);
    for (let left = 6; left > 1; left--) {
      await page.locator('.entries .entry').nth(left - 1).locator('.row').click();
      await page.getByLabel(/^More for/).click();
      await app.button('Remove from workout').click();
      await app.sheet.getByRole('button', { name: 'Remove', exact: true }).click();
      await expect(page.locator('.entries .entry')).toHaveCount(left - 1);
    }
    await app.tab('Home');
    await app.startPlanned();
    for (let n = 1; n <= 4; n++) {
      await app.done(n);
      if (n < 4) await app.ready();
    }
    if (await app.rest.count()) await app.ready();
    await app.button('Cool down').click();
    await expect(page.getByText('Push cool-down, 1 of 6')).toBeVisible();
    await app.pause();
    await app.button('Start').click();
    await page.clock.runFor(8 * 60_000);
    await expect(app.button('Cool down')).toHaveCount(0);
    await app.button('Finish workout').click();
    await expect(page.getByRole('heading', { name: 'Push' })).toBeVisible();
    // Four quick sets, then 8 minutes of stretching: the workout is still as long as its sets took.
    await expect(app.content).toContainText(/(–|1)\s*minutes?/);
    const s = (await app.rows<{ date: string; cooldownChecked: number[] }>('sessions')).find((x) => x.date === '2026-12-21')!;
    expect(s.cooldownChecked).toHaveLength(6);
  });

  test('picks one for a workout, or none, and can turn the automatic ones off', async ({ app, page }) => {
    const push = (await app.rows<{ id: string; name: string }>('plans')).find((p) => p.name === 'Push')!.id;
    await app.go(`/plans/${push}`);
    await page.getByRole('button', { name: /^Cool-down/ }).click();
    await app.sheet.getByRole('radio', { name: /^Whole-body cool-down/ }).click();
    await page.getByRole('button', { name: /^Warm-up/ }).click();
    await app.sheet.getByRole('radio', { name: 'None' }).click();
    await expect(page.getByRole('button', { name: /^Warm-up/ })).toContainText('None');
    await app.tab('Home');
    await app.button('Start workout').click();
    await expect(app.focus.getByRole('heading', { name: 'Bench press' })).toBeVisible();
    await app.go('/settings');
    await page.getByRole('button', { name: /^Warm-ups and cool-downs/ }).click();
    await app.sheet.getByRole('radio', { name: /^Only the ones I pick/ }).click();
    await expect(page.getByRole('button', { name: /^Warm-ups and cool-downs/ })).toContainText('Only the ones I pick');
  });

  test('makes a warm-up of their own from the list, with a stretch in words of their own, and it comes up on push days', async ({ app, page }) => {
    await app.go('/warmups');
    await app.button('New routine').click();
    await app.sheet.getByLabel('Name').fill('My shoulders');
    await app.sheet.getByRole('button', { name: 'Create' }).click();
    await app.button('Add moves').click();
    await page.locator('.pick-move', { hasText: 'Arm circles' }).first().click();
    await page.getByLabel('Search moves').fill('wall slide');
    await page.locator('.pick-move').first().click();
    await page.getByLabel('Search moves').fill('Sword draws');
    await app.button('Add “Sword draws” as your own').click();
    await app.sheet.getByRole('button', { name: 'Time' }).click();
    await app.sheet.getByRole('button', { name: '5 seconds more' }).click();
    await app.sheet.getByLabel('On each side').check();
    await app.sheet.getByRole('button', { name: 'Add move' }).click();
    await app.button(/^Done/).click();
    await expect(page.locator('.move-row')).toHaveCount(3);
    await expect(page.locator('.move-row').last()).toContainText('35 s each side');
    await page.getByRole('button', { name: /^Comes up by itself on/ }).click();
    await app.sheet.getByRole('radio', { name: 'Push days' }).click();
    await app.tab('Home');
    await app.button('Start workout').click();
    await expect(page.getByText('My shoulders, 1 of 3')).toBeVisible();
  });

  test('stretches on a day off, without a workout', async ({ app, page }) => {
    const before = (await app.rows('sessions')).length;
    await app.go('/warmups');
    await page.getByRole('button', { name: /^Morning/ }).click();
    await app.button('Start').click();
    await expect(page.locator('.focus-play')).toBeVisible();
    for (let i = 0; i < 40 && (await page.locator('.focus-play').count()); i++) {
      await app.pause();
      await app.button('Skip this').click();
    }
    await expect(page.getByRole('heading', { name: 'Well done' })).toBeVisible();
    await app.button('Done').click();
    await expect(page.getByRole('heading', { name: /Morning/ })).toBeVisible();
    expect(await app.rows('sessions')).toHaveLength(before);
  });
});
