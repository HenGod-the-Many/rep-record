import { expect, test } from './app';

test.describe('Sam opens the app for the first time', () => {
  test('is in a workout in two taps and has it saved', async ({ app, page }) => {
    await app.button('Start a workout').click();
    await app.sheet.getByRole('button', { name: /^Push/ }).click();
    await expect(page.getByRole('heading', { name: 'Push' })).toBeVisible();
    await expect(page.getByText('Evening · Mon 21 Dec')).toBeVisible();

    // Ticking an empty set says what is missing, right there.
    await app.tap(1);
    await expect(app.current.getByText('Enter the reps first.')).toBeInViewport();
    // The first + starts from the target, not from 1.
    await app.current.getByLabel('Reps, set 1 up').click();
    await expect(app.current.getByLabel('Reps, set 1', { exact: true })).toHaveValue('6');
    await app.tap(1);
    await expect(app.current.getByText('Enter the weight first.')).toBeInViewport();
    await app.current.getByLabel('Weight, set 1', { exact: true }).fill('95');
    await app.tickSet(1);
    await expect(app.current.getByLabel('Set 1 logged')).toBeVisible();
    await expect(page.getByLabel('Rest timer')).toContainText('1:');
    await expect(app.current.getByText('Each side: 25')).toBeVisible();

    await app.button('Finish workout').click();
    await expect(app.sheet).toContainText('18 of 19 planned sets aren\'t logged');
    await app.sheet.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByText('570')).toBeVisible();
    await expect(page.getByText('1 set · best 95 lb × 6')).toBeVisible();
    await app.button('Done').click();
    await expect(page.getByText('Nice work')).toBeVisible();
    expect(await app.rows('setLogs')).toMatchObject([{ setNumber: 1, parts: [{ weightLb: 95, reps: 6 }] }]);
  });

  test('can start empty, make an exercise that is missing, and keep the workout', async ({ app, page }) => {
    await app.button('Start a workout').click();
    await app.sheet.getByRole('button', { name: /^Empty workout/ }).click();
    await app.button('+ Add exercise').click();
    await page.getByLabel('Search exercises').fill('Zercher squat');
    await app.button('Create “Zercher squat”').click();
    await expect(page.getByLabel('Name')).toHaveValue('Zercher squat');
    await app.button('Save').click();
    // Straight back in the workout, with it added.
    await expect(app.current.getByText('Zercher squat')).toBeVisible();
    await app.current.getByLabel('Weight, set 1', { exact: true }).fill('135');
    await app.current.getByLabel('Reps, set 1', { exact: true }).fill('8');
    await app.tickSet(1);
    await app.button('Finish workout').click();
    await app.sheet.getByRole('button', { name: 'Finish workout' }).click();
    await page.getByLabel('Name for this workout').fill('Garage day');
    await app.button('Save').click();
    await expect(app.toast).toContainText('Garage day saved');
    await expect(page.getByRole('heading', { name: 'Garage day' })).toBeVisible();
    await app.go('/plans');
    await expect(page.getByText('Garage day')).toBeVisible();
  });

  test('can start an empty workout by mistake and leave nothing behind', async ({ app, page }) => {
    await app.button('Start a workout').click();
    await app.sheet.getByRole('button', { name: /^Empty workout/ }).click();
    await app.menu('Discard workout…');
    await expect(page.getByText('Free day')).toBeVisible();
    await expect(app.toast).toContainText('discarded');
    expect(await app.rows('sessions')).toEqual([]);
    expect(await app.rows('dateOverrides')).toEqual([]);
  });

  test('is pointed to a program, and can have one planned', async ({ app, page }) => {
    await app.button(/^Follow a program/).click();
    await page.getByText('5-day muscle building').click();
    await app.button('Schedule').click();
    await app.tab('Home');
    await expect(app.button('Start workout')).toBeVisible();
    await expect(page.getByText('Follow a program')).toHaveCount(0);
  });
});
