import { expect, test } from './app';

test.describe('Casey puts things in from anywhere (W-34)', () => {
  test('a run done this morning, from the Library', async ({ app, page }) => {
    await app.addHistory();
    await app.tab('Library');
    await app.button('Add something').click();
    await app.sheet.getByRole('button', { name: /^Cardio/ }).click();
    await app.sheet.getByRole('button', { name: 'Save' }).click();
    await expect(app.sheet).toContainText('Enter the minutes first.');
    await app.sheet.getByLabel('Minutes').fill('32');
    await app.sheet.getByLabel('Distance (mi)').fill('3.1');
    await app.sheet.getByRole('button', { name: '5', exact: true }).click();
    await app.sheet.getByRole('button', { name: 'Save' }).click();
    await expect(app.toast).toContainText('Run saved');
    const run = (await app.rows<{ exerciseId: string; parts: { seconds: number }[]; distanceMi: number; difficulty: number }>('setLogs')).find((l) => l.exerciseId === 'activity-run')!;
    expect(run).toMatchObject({ parts: [{ seconds: 1920 }], distanceMi: 3.1, difficulty: 5 });
    await app.go('/body?p=cardio');
    await expect(page.getByRole('region', { name: 'Cardio minutes' })).toContainText('32 min');
    await expect(app.button(/^Run/)).toContainText('Once, 3.1 mi');
    // Today's own workout is still there to do.
    await app.tab('Home');
    await expect(app.button('Start workout')).toBeVisible();
  });

  test('taps Save twice, and goes back with the sheet open', async ({ app, page }) => {
    await app.addHistory();
    const before = (await app.rows('sessions')).length;
    await app.tab('Calendar');
    await app.button('Add something').click();
    await app.sheet.getByRole('button', { name: /^Cardio/ }).click();
    await app.sheet.getByLabel('Minutes').fill('20');
    await app.sheet.getByRole('button', { name: 'Save' }).evaluate((b: HTMLElement) => { b.click(); b.click(); });
    await expect(app.toast).toContainText('Run saved');
    await page.waitForTimeout(300);
    expect((await app.rows('sessions')).length).toBe(before + 1);

    await app.button('Add something').click();
    await expect(app.sheet).toBeVisible();
    await page.goBack();
    await expect(app.sheet).toHaveCount(0);
    await expect(app.button('Start workout')).toBeVisible();
  });

  test('takes back what was added by mistake', async ({ app }) => {
    await app.addHistory();
    const before = (await app.rows('sessions')).length;
    await app.button('Add something').click();
    await app.sheet.getByRole('button', { name: /^Cardio/ }).click();
    await app.sheet.getByLabel('What did you do?').selectOption({ label: 'Walk' });
    await app.sheet.getByLabel('Minutes').fill('20');
    await app.sheet.getByRole('button', { name: 'Save' }).click();
    await expect.poll(async () => (await app.rows('sessions')).length).toBe(before + 1);
    await app.toast.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(async () => (await app.rows('sessions')).length).toBe(before);
  });

  test("Thursday's weight, sleep and being sick, all on the day that was open", async ({ app, page }) => {
    await app.addHistory();
    await app.go('/calendar?m=2026-12&d=2026-12-17');
    await app.button('Add something').click();
    await expect(app.sheet.getByLabel('Day')).toHaveValue('2026-12-17');
    await app.sheet.getByRole('button', { name: /^Bodyweight/ }).click();
    await app.sheet.getByLabel(/^Bodyweight on Thu 17 Dec/).fill('180.4');
    await app.sheet.getByRole('button', { name: 'Save' }).click();
    await expect(app.toast).toContainText('180.4 lb saved, Thu 17 Dec');

    await app.button('Add something').click();
    await app.sheet.getByRole('button', { name: /^How you feel/ }).click();
    await app.sheet.getByRole('group', { name: 'Sleep' }).getByRole('button', { name: '2', exact: true }).click();
    await app.sheet.getByRole('button', { name: 'Done' }).click();

    await app.button('Add something').click();
    await app.sheet.getByRole('button', { name: /^Sick or resting/ }).click();
    await app.sheet.getByRole('button', { name: /^Sick/ }).click();
    await expect(app.toast).toContainText('Sick, Thu 17 Dec');
    await expect(page.getByLabel(/^Thu 17 Dec: .*sick/)).toBeVisible();

    const note = (await app.rows<{ date: string; sleep: number; dayKind: string }>('dayNotes')).find((n) => n.date === '2026-12-17');
    expect(note).toMatchObject({ sleep: 2, dayKind: 'sick' });
    const weight = (await app.rows<{ metricId: string; date: string; value: number }>('metricEntries')).find((e) => e.metricId === 'bodyweight' && e.date === '2026-12-17');
    expect(weight?.value).toBe(180.4);
  });

  test('another day than today, from any screen', async ({ app }) => {
    await app.addHistory();
    await app.button('Add something').click();
    await app.sheet.getByLabel('Day').fill('2026-12-08');
    await expect(app.sheet).toContainText('8 Dec');
    await app.sheet.getByRole('button', { name: /^Workout/ }).click();
    // The one that was planned and missed that day comes first.
    await expect(app.sheet.locator('.ui-row').nth(1)).toContainText('Planned');
    await app.sheet.locator('.ui-row').nth(1).click();
    await expect.poll(async () => (await app.rows<{ date: string; loggedLater?: boolean }>('sessions')).find((s) => s.date === '2026-12-08')?.loggedLater).toBe(true);
    await app.back();
    await expect(app.button('Add something')).toBeVisible();
  });

  test('a measurement on its own page, with the day filled in, and back', async ({ app, page }) => {
    await app.addHistory();
    await app.addTheRest();
    await app.go('/calendar?m=2026-12&d=2026-12-17');
    await app.button('Add something').click();
    await app.sheet.getByRole('button', { name: /^Photo or measurement/ }).click();
    await app.sheet.getByRole('button', { name: 'Waist' }).click();
    await expect(page.getByLabel('Date')).toHaveValue('2026-12-17');
    await app.back();
    await expect(page.getByRole('region', { name: 'Thu 17 Dec' })).toBeVisible();
  });
});
