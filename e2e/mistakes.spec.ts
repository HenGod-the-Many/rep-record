import { expect, test } from './app';

test.describe('Riley makes mistakes', () => {
  test.beforeEach(async ({ app }) => {
    await app.addHistory();
  });

  test('starts the wrong workout: discard, and undo that too', async ({ app, page }) => {
    await app.startPlanned();
    await app.tickSet(1);
    await app.menu('Discard workout…');
    await expect(app.sheet).toContainText('its 1 logged set will be removed');
    await app.sheet.getByRole('button', { name: 'Discard workout' }).click();
    await expect(app.button('Start workout')).toBeVisible();
    await app.toast.getByRole('button', { name: 'Undo' }).click();
    await expect(app.button('Resume workout')).toBeVisible();
    await expect(page.getByText('1 set logged')).toBeVisible();
  });

  test('deletes a set by accident and gets it back', async ({ app }) => {
    await app.startPlanned();
    await app.tickSet(1);
    await app.current.getByLabel('Delete set 1').click();
    await expect(app.current.getByLabel('Log set 1', { exact: true })).toBeVisible();
    await app.toast.getByRole('button', { name: 'Undo' }).click();
    await expect(app.current.getByLabel('Set 1 logged')).toBeVisible();
  });

  test('types a weight nobody lifts', async ({ app }) => {
    await app.startPlanned();
    await app.current.getByLabel('Weight, set 1', { exact: true }).fill('99999');
    await app.tap(1);
    await expect(app.current.getByText('That weight is too high. Check the number.')).toBeInViewport();
    await expect(app.current.getByLabel('Set 1 logged')).toHaveCount(0);
  });

  test('types the very moment the set appears, and keeps what was typed', async ({ app, page }) => {
    await expect(app.button('Start workout')).toBeVisible();
    await page.evaluate(async () => {
      const find = () => document.querySelector<HTMLInputElement>('.log-current [aria-label="Weight, set 1"]');
      const shown = new Promise<HTMLInputElement>((ok) => {
        const watch = new MutationObserver(() => {
          const box = find();
          if (!box) return;
          watch.disconnect();
          ok(box);
        });
        watch.observe(document.body, { childList: true, subtree: true });
      });
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start workout')!.click();
      const box = await shown;
      box.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, '180');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(app.current.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
    await expect(app.current.getByLabel('Weight, set 1', { exact: true })).toHaveValue('180');
    await app.tickSet(1);
    await expect(app.current.getByLabel('Weight, set 1', { exact: true })).toHaveValue('180');
  });

  test('taps Finish too early', async ({ app, page }) => {
    await app.startPlanned();
    await app.button('Finish workout').click();
    await expect(app.sheet).toContainText('Nothing logged yet');
    await app.sheet.getByRole('button', { name: 'Keep going' }).click();
    await app.tickSet(1);
    await app.button('Finish workout').click();
    await expect(app.sheet).toContainText("18 of 19 planned sets aren't logged");
    await page.keyboard.press('Escape');
    await expect(app.sheet).toHaveCount(0);
    await expect(app.current).toBeVisible();
  });

  test('forgets to finish: the workout is still offered the next morning', async ({ app, page }) => {
    await app.startPlanned();
    await app.tickSet(1);
    await page.clock.fastForward(14 * 3600_000);
    await app.open();
    await expect(page.getByText('Tue 22 Dec')).toBeVisible();
    await app.button(/Left open Mon 21 Dec · 1 of 19 sets/).click();
    await expect(app.current.getByLabel('Set 1 logged')).toBeVisible();
  });

  test('left the phone at home: logs a workout for a day gone by', async ({ app, page }) => {
    await app.tab('Calendar');
    await page.getByLabel(/^Tue 8 Dec: Pull, missed/).click();
    await app.button('Log this workout').click();
    await expect(page.getByText('there is no timer')).toBeVisible();
    await app.tickSet(1);
    await expect(page.getByLabel('Rest timer')).toHaveCount(0);
    await app.button('Finish workout').click();
    await app.sheet.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByText('minutes (estimate)')).toBeVisible();
    await app.button('Done').click();
    await expect(page.getByText('Done · 1 set')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tue 8 Dec' })).toBeVisible();
  });

  test('looks at a day ahead: it can be changed, not logged', async ({ app, page }) => {
    await app.tab('Calendar');
    await page.getByLabel(/^Wed 23 Dec/).click();
    await expect(page.getByText('You can start it on the day.')).toBeVisible();
    await expect(app.button('Log this workout')).toHaveCount(0);
    await expect(app.button('Start workout')).toHaveCount(0);
  });
});
