import { expect, test } from './app';

// The service worker needs real time and has to be allowed.
test.use({ clock: false, serviceWorkers: 'allow' });

test('works in a gym with no signal', async ({ app, page, context }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await app.button('Start a workout').click();
  await app.sheet.getByRole('button', { name: /^Push/ }).click();
  await app.current.getByLabel('Weight, set 1', { exact: true }).fill('95');
  await app.current.getByLabel('Reps, set 1', { exact: true }).fill('8');
  await app.tickSet(1);
  await expect(app.current.getByLabel('Set 1 logged')).toBeVisible();
  await context.setOffline(false);
});
