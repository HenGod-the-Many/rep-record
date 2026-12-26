import { expect, test } from './app';

/** The exercise library and the skill paths (W-33). */
test.describe('Someone looking for something harder', () => {
  test.beforeEach(async ({ app }) => app.addHistory());

  test('finds an advanced bodyweight exercise, reads how it goes, and puts it in a workout', async ({ app, page }) => {
    await app.go('/exercises');
    await page.getByRole('button', { name: /^All exercises/ }).click();
    await page.getByLabel('Level').selectOption('Advanced');
    await page.getByLabel('Equipment').selectOption('No equipment');
    await page.getByRole('group', { name: 'Muscle group' }).getByRole('button', { name: 'Shoulders' }).click();
    await page.getByRole('button', { name: /^Full planche/ }).click();
    await expect(page.getByLabel('How to')).toContainText('Planche');
    await app.button('Add to a workout').click();
    await app.sheet.getByRole('button', { name: /^Push/ }).click();
    await expect(app.toast).toContainText('Full planche added to Push');
    const added = (await app.rows<{ exerciseId: string; targetSets: number; repMax: number }>('planExercises')).find((e) => e.exerciseId === 'lib-full-planche');
    expect(added).toMatchObject({ targetSets: 4, repMax: 10 });
    // It is one of theirs now.
    await app.go('/exercises');
    await page.getByLabel('Search exercises').fill('full planche');
    await expect(page.getByLabel('More to add')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Full planche/ })).toBeVisible();
  });

  test('follows a skill step by step, and it knows the place once a step is logged', async ({ app, page }) => {
    await app.go('/skills');
    await page.getByRole('button', { name: /^Front lever/ }).click();
    await expect(page.locator('[aria-current="step"]')).toContainText('Pull-up');
    await page.getByRole('button', { name: /^Tuck front lever.*15 s/ }).click();
    await expect(page.getByRole('heading', { name: 'Tuck front lever' })).toBeVisible();
    await app.button('Add to a workout').click();
    await app.sheet.getByRole('button', { name: /^Push/ }).click();
    await app.tab('Home');
    await app.startPlanned();
    await app.button('Full list').click();
    await app.sheet.getByRole('button', { name: /Tuck front lever/ }).click();
    await app.focus.getByRole('textbox', { name: 'Seconds, set 1' }).fill('16');
    await page.keyboard.press('Enter');
    await app.done(1);
    await app.go('/skills/front-lever');
    await expect(page.locator('[aria-current="step"]')).toContainText('Tuck front lever row');
    await app.back();
  });

  test('adds one from the library while planning, and swaps one in during a workout', async ({ app, page }) => {
    const push = (await app.rows<{ id: string; name: string }>('plans')).find((p) => p.name === 'Push')!.id;
    await app.go(`/pick?mode=add&plan=${push}`);
    await page.getByLabel(/Search/).fill('ring dip');
    await page.locator('.picks button').first().click();
    await expect.poll(async () => (await app.rows<{ planId: string }>('planExercises')).filter((e) => e.planId === push).length).toBe(7);
    await app.go('/today');
    await app.startPlanned();
    await app.button('Swap').click();
    await app.sheet.getByRole('searchbox').or(app.sheet.getByRole('textbox')).first().fill('pseudo planche');
    await app.sheet.getByRole('button', { name: /^Pseudo planche push-up/ }).click();
    await expect(app.focus.getByRole('heading', { name: 'Pseudo planche push-up' })).toBeVisible();
  });
});
