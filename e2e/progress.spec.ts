import type { Page } from '@playwright/test';
import { expect, test } from './app';

/** A finger across the screen, from one place to another. */
async function swipe(page: Page, on: string, from: [number, number], to: [number, number]) {
  const at = ([clientX, clientY]: [number, number]) => [{ identifier: 0, clientX, clientY }];
  const el = page.locator(on).first();
  await el.dispatchEvent('touchstart', { touches: at(from), targetTouches: at(from), changedTouches: at(from) });
  await el.dispatchEvent('touchend', { touches: [], targetTouches: [], changedTouches: at(to) });
}

test.describe('Casey reads the Progress pages (W-34)', () => {
  test('sees strength, cardio, weight and rest at once, without scrolling', async ({ app }) => {
    await app.addHistory();
    await app.addTheRest();
    await app.tab('Progress');
    for (const name of [/^Strength \+\d+% 5 lifts, on average/, /^Cardio \d+ min of 150 in 7 days/, /^Body 181\.4 lb Down 3\.6 lb/, /^Recovery .* of 5 Sleep, above usual/]) await expect(app.button(name)).toBeInViewport({ ratio: 1 });
    await expect(app.button(/^4 of 4 workouts done/)).toContainText('and 3 more, 12 weeks in a row');
    await expect(app.button(/^Less chest than usual/)).toContainText('6 sets in 7 days, usually 15');
  });

  test('goes from page to page by tapping or swiping, and back where it was', async ({ app, page }) => {
    await app.addHistory();
    await app.addTheRest();
    await app.tab('Progress');
    const pages = page.getByRole('group', { name: 'What to show' });
    const open = (name: string) => expect(pages.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    await app.button(/^Body 181/).click();
    await open('Body');
    await pages.getByRole('button', { name: 'Strength' }).click();
    await open('Strength');
    await swipe(page, '.lift-list', [300, 500], [100, 510]);
    await open('Cardio');
    await swipe(page, '.lift-list, .progress-section', [100, 500], [300, 510]);
    await open('Strength');
    // Not from the edge (that is the phone's Back), not on a graph, and not while scrolling.
    await swipe(page, '.lift-list', [10, 500], [250, 500]);
    await swipe(page, '.dark-graph', [300, 300], [100, 300]);
    await swipe(page, '.lift-list', [300, 700], [200, 400]);
    await page.waitForTimeout(200);
    await open('Strength');
    // Pages don't pile up behind Back, and the tab remembers the page.
    await app.button('Every exercise').click();
    await app.back();
    await app.tab('Home');
    await app.tab('Progress');
    await open('Strength');
    // Tapping the open tab goes back to the top.
    await app.content.evaluate((c) => c.scrollTo(0, 500));
    await expect(pages).toBeInViewport({ ratio: 1 }); // the pages stay in reach
    await app.tab('Progress');
    await expect.poll(() => app.content.evaluate((c) => c.scrollTop)).toBe(0);
  });

  test('lights up one lift among the others, reads an earlier week, and finds it there next time', async ({ app, page }) => {
    await app.addHistory();
    await app.go('/body?p=strength');
    const card = page.locator('.dark-card');
    await expect(card).toContainText('Hack squat, best for one rep, estimated');
    await app.button(/^Light up Bench press/).click();
    await expect(card).toContainText('Bench press, best for one rep, estimated');
    await expect(card).toContainText(/Up \d+ lb/);
    const now = await card.locator('.dark-value').innerText();
    const graph = card.getByRole('slider', { name: 'Bench press over time' });
    const box = (await graph.boundingBox())!;
    await page.touchscreen.tap(box.x + 30, box.y + box.height / 2);
    await expect(card).toContainText(/Bench press, 7 days to/);
    await expect(card.locator('.dark-value')).not.toHaveText(now);
    await graph.press('ArrowRight');
    await expect(graph).toHaveAttribute('aria-valuetext', /^7 days to .*: \d+ lb, [+−]?\d+%$/);
    await page.reload();
    await expect(card).toContainText('Bench press, best for one rep, estimated');
    // The lit one opens its history.
    await app.button(/^Bench press.*history$/).click();
    await expect(page.getByRole('heading', { name: 'Bench press' })).toBeVisible();
    await app.back();
    await expect(card).toContainText('Bench press');
  });

  test('chooses the lifts, and they keep that order', async ({ app, page }) => {
    await app.addHistory();
    await app.go('/body?p=strength');
    await app.button('Choose your lifts').click();
    const box = (name: string) => app.sheet.getByRole('checkbox', { name, exact: true });
    await box('Hack squat').click();
    await expect(box('Hack squat')).not.toBeChecked();
    await app.sheet.getByLabel('Search your exercises').fill('leg press');
    await box('Leg press').click();
    await expect(box('Leg press')).toBeChecked();
    for (let i = 0; i < 6; i++) await app.sheet.getByLabel('Move Leg press up').click();
    await expect(app.sheet.getByLabel('Move Leg press up')).toBeDisabled();
    await app.sheet.getByLabel('Close').click();
    const names = () => page.locator('.lift-name').allInnerTexts();
    await expect.poll(async () => (await names())[0]).toBe('Leg press');
    expect(await names()).not.toContain('Hack squat');
    await page.reload();
    await expect.poll(async () => (await names())[0]).toBe('Leg press');
  });

  test('changes how far back it looks, for every page at once', async ({ app, page }) => {
    await app.addHistory();
    await app.addTheRest();
    await app.go('/body?p=body');
    await expect(page.locator('.dark-ends')).toContainText('22 Sep');
    await page.getByLabel('How far back').selectOption({ label: '4 weeks' });
    await expect(page.locator('.dark-ends')).toContainText('24 Nov');
    await page.getByRole('group', { name: 'What to show' }).getByRole('button', { name: 'Cardio' }).click();
    await expect(page.locator('.dark-ends').first()).toContainText('24 Nov');
    await page.reload();
    await expect(page.getByLabel('How far back')).toHaveValue('4w');
  });

  test('sets another cardio goal', async ({ app, page }) => {
    await app.addHistory();
    await app.addTheRest();
    await app.go('/body?p=cardio');
    const card = page.getByRole('region', { name: 'Cardio minutes' });
    await expect(card).toContainText('11 to go');
    await app.button('Change your goal').click();
    await app.sheet.getByRole('button', { name: '120 minutes' }).click();
    await expect(card).toContainText('of 120 in the last 7 days');
    await expect(card).toContainText('Goal reached');
  });

  test('weighs in on the Body page without going anywhere', async ({ app }) => {
    await app.addHistory();
    await app.go('/body?p=body');
    await app.button('Weigh in').click();
    await app.sheet.getByLabel(/^Bodyweight today/).fill('179.2');
    await app.sheet.getByRole('button', { name: 'Save' }).click();
    await expect(app.sheet).toHaveCount(0);
    await expect(app.button(/^Every weigh-in/)).toContainText('29, last 21 Dec');
  });

  test('someone new gets a sentence instead of an empty graph on every page', async ({ app, page }) => {
    await app.tab('Progress');
    await expect(app.button(/^Strength Do a lift in two different weeks/)).toBeVisible();
    await expect(app.button(/^Body Weigh in, and your weight shows here/)).toBeVisible();
    await expect(app.button(/^Recovery Say how you slept/)).toBeVisible();
    for (const [name, text] of [['Strength', 'Log a workout, and how your lifts are going shows here.'], ['Cardio', 'No runs, rides or walks in this time.'], ['Body', 'Weigh in now and then'], ['Recovery', 'Say how you slept and feel']]) {
      await page.getByRole('group', { name: 'What to show' }).getByRole('button', { name }).click();
      await expect(page.getByText(text)).toBeVisible();
    }
    await expect(page.getByText(/NaN|undefined|Infinity|null/)).toHaveCount(0);
  });
});
