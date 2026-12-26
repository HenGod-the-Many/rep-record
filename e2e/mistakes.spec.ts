import { expect, test } from './app';

test.describe('Riley makes mistakes', () => {
  test.beforeEach(async ({ app }) => {
    await app.addHistory();
  });

  test('starts the wrong workout: discard, and undo that too', async ({ app, page }) => {
    await app.startPlanned();
    await app.done(1);
    await app.menu('Discard workout…');
    await expect(app.sheet).toContainText('its 1 logged set will be removed');
    await app.sheet.getByRole('button', { name: 'Discard workout' }).click();
    await expect(app.button('Start workout')).toBeVisible();
    await app.toast.getByRole('button', { name: 'Undo' }).click();
    await expect(app.button('Resume workout')).toBeVisible();
    await expect(page.getByText('1 set so far')).toBeVisible();
  });

  test('logs a set too soon, deletes it, and gets it back', async ({ app, page }) => {
    await app.startPlanned();
    await app.done(1);
    await app.rest.getByRole('button', { name: /^Set 1 done: 175 lb/ }).click();
    await app.sheet.getByLabel('Delete set 1').click();
    await expect(app.toast).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Set 1 of 4')).toBeVisible();
    await app.toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByText('Set 2 of 4')).toBeVisible();
  });

  test('finds the last set was one rep short, and changes it', async ({ app, page }) => {
    await app.startPlanned();
    await app.done(1);
    await app.ready();
    await app.button(/^Set 1 was 175 lb × 7/).click();
    await app.sheet.getByLabel('Reps, set 1 down').click();
    await app.sheet.getByRole('button', { name: 'Close' }).click();
    await expect(app.button(/^Set 1 was 175 lb × 6/)).toBeVisible();
    await expect(page.getByText('Set 2 of 4')).toBeVisible();
  });

  test('deletes a set by accident with all the sets on the screen, and gets it back', async ({ app }) => {
    await app.startPlanned();
    await app.allSets();
    await app.tickSet(1);
    await app.current.getByLabel('Delete set 1').click();
    await expect(app.current.getByLabel('Log set 1', { exact: true })).toBeVisible();
    await app.toast.getByRole('button', { name: 'Undo' }).click();
    await expect(app.current.getByLabel('Set 1 logged')).toBeVisible();
  });

  test('types a weight nobody lifts', async ({ app }) => {
    await app.startPlanned();
    const before = (await app.rows('setLogs')).length;
    await app.focus.getByLabel('Weight, set 1', { exact: true }).fill('99999');
    await app.button('Done, log set 1').click();
    await expect(app.focus.getByText('That weight is too high. Check the number.')).toBeInViewport();
    expect((await app.rows('setLogs')).length).toBe(before);
    await app.allSets();
    await app.current.getByLabel('Weight, set 1', { exact: true }).fill('99999');
    await app.tap(1);
    await expect(app.current.getByText('That weight is too high. Check the number.')).toBeInViewport();
    await expect(app.current.getByLabel('Set 1 logged')).toHaveCount(0);
  });

  test('types the very moment the set appears, and keeps what was typed', async ({ app, page }) => {
    await app.button('Start workout').click();
    await expect(app.button('Skip warm-up')).toBeVisible();
    await page.evaluate(async () => {
      const find = () => document.querySelector<HTMLInputElement>('.log-focus [aria-label="Weight, set 1"]');
      const shown = new Promise<HTMLInputElement>((ok) => {
        const watch = new MutationObserver(() => {
          const box = find();
          if (!box) return;
          watch.disconnect();
          ok(box);
        });
        watch.observe(document.body, { childList: true, subtree: true });
      });
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'Skip warm-up')!.click();
      const box = await shown;
      box.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, '180');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(app.focus.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
    await expect(app.focus.getByLabel('Weight, set 1', { exact: true })).toHaveValue('180');
    await app.done(1);
    await expect(app.rest).toContainText('180 lb');
  });

  test('taps Finish too early', async ({ app, page }) => {
    await app.startPlanned();
    await app.menu('Finish workout…');
    await expect(app.sheet).toContainText('Nothing logged yet');
    await app.sheet.getByRole('button', { name: 'Keep going' }).click();
    await app.done(1);
    await app.menu('Finish workout…');
    await expect(app.sheet).toContainText("18 of 19 planned sets aren't logged");
    await page.keyboard.press('Escape');
    await expect(app.sheet).toHaveCount(0);
    await expect(app.rest).toBeVisible();
  });

  test('forgets to finish: the workout is still offered the next morning', async ({ app, page }) => {
    await app.startPlanned();
    await app.done(1);
    await page.clock.fastForward(14 * 3600_000);
    await app.open();
    await expect(page.getByText('Tuesday 22 December')).toBeVisible();
    await app.button(/Left open Mon 21 Dec, 1 of 19 sets/).click();
    await expect(page.getByText('Set 2 of 4')).toBeVisible();
    await expect(app.button(/^Set 1 was/)).toBeVisible();
  });

  test('left the phone at home: logs a workout for a day gone by', async ({ app, page }) => {
    await app.tab('Calendar');
    await page.getByLabel(/^Tue 8 Dec: Pull, missed/).click();
    await app.button('Log it late').click();
    await expect(page.getByText('there is no timer')).toBeVisible();
    await app.tickSet(1);
    await expect(page.getByLabel('Rest timer')).toHaveCount(0);
    await app.button('Finish workout').click();
    await app.sheet.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByText('minutes (estimate)')).toBeVisible();
    await app.button('Done').click();
    // Back on the calendar at that day, which is done now.
    await expect(page.getByLabel(/^Tue 8 Dec: Pull, done/)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('region', { name: 'Tue 8 Dec' })).toContainText('1 set');
  });

  test('was sick last week: marks the day afterwards, and takes it back', async ({ app, page }) => {
    await app.tab('Calendar');
    await expect(page.getByText(/1 missed/)).toBeVisible();
    await page.getByLabel(/^Tue 8 Dec: Pull, missed/).click();
    await app.button('Sick or resting').click();
    await app.button('Sick').click();
    await expect(page.getByRole('region', { name: 'Tue 8 Dec' })).toContainText('Pull skipped');
    await expect(page.getByLabel(/^Tue 8 Dec: .*sick/i)).toBeVisible();
    await expect(page.getByText(/missed$/)).toHaveCount(0);
    await app.button('Not sick after all').click();
    await expect(page.getByLabel(/^Tue 8 Dec: Pull, missed/)).toBeVisible();

    // A day with nothing planned, and one with a workout in it, from the day's own list.
    await page.getByLabel(/^Thu 10 Dec/).click();
    await app.button('Sick or resting').click();
    await app.button('Sick').click();
    await expect(app.button('Not sick after all')).toBeVisible();
    await page.getByLabel(/^Wed 9 Dec/).click();
    await app.button('See what I did').click();
    await app.sheet.getByRole('button', { name: 'Sick or resting' }).click();
    await app.sheet.getByRole('button', { name: 'Sick', exact: true }).click();
    await expect(app.sheet).toContainText('Marked as sick.');
    await app.sheet.getByRole('button', { name: 'Not sick after all' }).click();
    await expect(app.sheet).not.toContainText('Marked as sick.');
  });

  test('looks at a day ahead: it can be changed, not logged', async ({ app, page }) => {
    await app.tab('Calendar');
    await page.getByLabel(/^Wed 23 Dec/).click();
    const nothingToStart = async () => {
      for (const name of [/^Log (it|this)/, /^Start/]) await expect(app.button(name)).toHaveCount(0);
    };
    await expect(app.button('Move it')).toBeVisible();
    await nothingToStart();
    await app.button('See the full list').click();
    await expect(app.sheet).toContainText('7 exercises');
    await nothingToStart();
    await app.sheet.getByRole('button', { name: 'Change it' }).click();
    await expect(page.getByText('You can start it on the day.')).toBeVisible();
    await nothingToStart();
  });
});
