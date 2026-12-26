import { readFile } from 'node:fs/promises';
import { App, expect, NOW, test } from './app';

test.describe('Casey looks back at the training', () => {
  test('progress, all workouts, and back again', async ({ app, page }) => {
    await app.addHistory();
    await app.tab('Progress');
    await expect(page.getByText('Sets by muscle this week')).toBeVisible();
    // Monday, nothing done yet: last week's number, not "down 100%".
    await expect(page.getByText('-100%')).toHaveCount(0);
    await app.button('All workouts').click();
    await expect(page.getByRole('heading', { name: 'December 2026' })).toBeVisible();
    await expect(page.getByText(/^\d+ workouts$/).first()).toBeVisible();
    await page.getByRole('button', { name: /Sat 19 Dec/ }).click();
    await expect(page.getByText('Finished. Changes still save.')).toBeVisible();
    await app.back();
    await expect(page.getByRole('heading', { name: 'All workouts' })).toBeVisible();
    await app.back();
    await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
  });

  test('reads a point off a chart by tapping it', async ({ app, page }) => {
    await app.addHistory();
    await app.go('/body/bodyweight');
    const chart = page.getByRole('slider', { name: /Progress chart/ });
    await expect(page.locator('.chart-read')).toContainText('Fri 18 Dec');
    const box = (await chart.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 3, box.y + box.height / 2);
    await expect(page.locator('.chart-read')).not.toContainText('Fri 18 Dec');
  });

  test('taps a day on Home to see all of it', async ({ app, page }) => {
    await app.addHistory();
    await app.tab('Home');
    await page.getByRole('group', { name: 'This week' }).getByRole('button', { name: /Wed.*Legs & Abs/ }).click();
    await expect(app.sheet).toContainText('Wednesday, 7 exercises');
    await expect(app.sheet).toContainText('Leg press');
    // From there to another day without closing it.
    await app.sheet.getByRole('button', { name: /Mon.*Push/ }).click();
    await expect(app.sheet).toContainText('Bench press');
    await app.sheet.getByRole('button', { name: 'Start workout' }).click();
    await app.button('Skip warm-up').click();
    await expect(page.getByRole('heading', { name: 'Bench press' })).toBeVisible();
  });

  test('writes a note, and finds it on Home and in the calendar', async ({ app, page }) => {
    await app.addHistory();
    await app.tab('Home');
    await app.button('Write a note for today').click();
    await app.sheet.getByLabel('Notes').fill('Slept well, felt strong');
    await app.sheet.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.home-week').getByText('Slept well, felt strong')).toBeVisible();
    await app.tab('Calendar');
    await expect(page.getByLabel(/^Mon 21 Dec.*has a note/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Mon 21 Dec' })).toContainText('Slept well, felt strong');
  });

  test('follows one lift, and finds it there next time', async ({ app, page }) => {
    await app.addHistory();
    await app.tab('Progress');
    const card = page.locator('.lift-card');
    await page.getByRole('group', { name: 'Exercise to show' }).getByRole('button', { name: 'Bench press' }).click();
    await expect(card).toContainText('175 lb');
    await expect(card).toContainText(/Up \d+ lb/);
    // Tap an earlier week to read it.
    const box = (await card.getByRole('slider').boundingBox())!;
    await page.touchscreen.tap(box.x + 10, box.y + box.height / 2);
    await expect(card).toContainText('Week of 5 Oct');
    await page.reload();
    await app.tab('Progress');
    await expect(page.getByRole('button', { name: 'Bench press', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('picks another colour, and it stays', async ({ app, page }) => {
    await app.go('/settings');
    const go = () => page.locator('.backup-actions .btn-primary').evaluate((b) => getComputedStyle(b).backgroundColor);
    const lime = await go();
    await page.getByRole('radio', { name: 'Blue' }).click();
    expect(await go()).not.toBe(lime);
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Blue' })).toHaveAttribute('aria-checked', 'true');
    expect(await go()).not.toBe(lime);
    await page.getByRole('radio', { name: 'Lime' }).click();
    expect(await go()).toBe(lime);
  });

  test('chooses what Progress shows', async ({ app, page }) => {
    await app.addHistory();
    await app.tab('Progress');
    await app.button('Choose what shows').click();
    await app.sheet.getByRole('checkbox', { name: 'Sets by muscle this week' }).click();
    await expect(app.sheet.getByRole('checkbox', { name: 'Sets by muscle this week' })).not.toBeChecked();
    await app.sheet.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('heading', { name: 'Sets by muscle this week' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Latest records' })).toBeVisible();
  });

  test('takes the sets out as a spreadsheet', async ({ app, page }) => {
    await app.addHistory();
    await app.go('/settings');
    const [file] = await Promise.all([page.waitForEvent('download'), app.button(/^Export sets as a spreadsheet/).click()]);
    const csv = await readFile((await file.path())!, 'utf8');
    expect(csv.split('\r\n')[0]).toContain('Date,Workout,Exercise');
    expect(csv).toContain('2026-12-19,');
    expect(file.suggestedFilename()).toBe('rep-record-sets-2026-12-21.csv');
  });

  test('is reminded to back up, snoozes it, and then turns it off', async ({ app, page }) => {
    await app.addHistory({ backedUp: false });
    const reminder = page.getByText('Not backed up yet');
    await expect(reminder).toBeVisible();
    await app.button('Snooze').click();
    await app.sheet.getByRole('button', { name: 'Tomorrow' }).click();
    await expect(reminder).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.home-facts')).toBeVisible();
    await expect(reminder).toHaveCount(0);

    await page.clock.fastForward(14 * 3600_000);
    await app.open();
    await expect(reminder).toBeVisible();
    await app.button('Snooze').click();
    await app.sheet.getByRole('button', { name: /^Never/ }).click();
    await expect(reminder).toHaveCount(0);
    await expect(app.toast).toContainText('No more backup reminders');

    await app.go('/settings');
    const on = page.getByRole('checkbox', { name: /^Remind me to back up/ });
    await expect(on).not.toBeChecked();
    await on.click();
    await expect(on).toBeChecked();
    await app.go('/today');
    await expect(reminder).toBeVisible();
  });

  test('moves to a new phone with a backup', async ({ app, page, browser }) => {
    await app.addHistory();
    await app.go('/settings');
    const [file] = await Promise.all([page.waitForEvent('download'), app.button(/^Back up/).click()]);
    const before = (await app.rows('setLogs')).length;

    const other = await browser.newContext();
    const page2 = await other.newPage();
    await page2.clock.install({ time: NOW });
    const app2 = new App(page2);
    await page2.goto(page.url().split('#')[0]);
    await app2.go('/settings');
    await page2.locator('input[type=file]').setInputFiles((await file.path())!);
    await page2.getByRole('alertdialog', { name: 'Confirm restore' }).getByRole('button', { name: /Replace|Restore/ }).click();
    await expect(page2.getByText(/^Restored the backup/)).toBeVisible();
    expect((await app2.rows('setLogs')).length).toBe(before);
    await app2.tab('Home');
    await expect(app2.button('Start workout')).toBeVisible();
    await other.close();
  });
});
