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
    await expect(page.getByText(/^December 2026 · \d+$/i)).toBeVisible();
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

  test('takes the sets out as a spreadsheet', async ({ app, page }) => {
    await app.addHistory();
    await app.go('/settings');
    const [file] = await Promise.all([page.waitForEvent('download'), app.button('Export sets as a spreadsheet (CSV)').click()]);
    const csv = await readFile((await file.path())!, 'utf8');
    expect(csv.split('\r\n')[0]).toContain('Date,Workout,Exercise');
    expect(csv).toContain('2026-12-19,');
    expect(file.suggestedFilename()).toBe('rep-record-sets-2026-12-21.csv');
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
