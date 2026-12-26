import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from './app';

// A server of its own that is really shut down. The browser's own "offline" switch
// is no good here: in WebKit it also cuts off the copy saved on the phone.
const PORT = 4176;
const home = `http://localhost:${PORT}/rep-record/`;
// The service worker needs real time and has to be allowed.
test.use({ clock: false, serviceWorkers: 'allow', baseURL: home });

let server: ChildProcess;
const answers = () => fetch(home).then((r) => r.ok, () => false);
test.beforeAll(async () => {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  await expect.poll(answers, { timeout: 15_000 }).toBe(true);
});
test.afterAll(() => {
  server.kill();
});

test('works in a gym with no signal', async ({ app, page }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  server.kill();
  await expect.poll(answers).toBe(false);
  await page.reload();
  await app.button('Start a workout').click();
  await app.sheet.getByRole('button', { name: /^Push/ }).click();
  await app.button('Skip warm-up').click();
  await app.focus.getByLabel('Weight, set 1', { exact: true }).fill('95');
  await app.focus.getByLabel('Reps, set 1', { exact: true }).fill('8');
  await app.done(1);
  await page.reload();
  await expect(app.rest).toContainText('95 lb × 8');
});
