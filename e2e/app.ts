import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Monday 21 December 2026, 5:30 in the afternoon in Chicago. */
export const NOW = new Date('2026-12-21T17:30:00-06:00');
export const TODAY = '2026-12-21';

export class App {
  constructor(readonly page: Page) {}

  async open(path = '') {
    await this.page.goto(path ? `./#${path}` : './');
    await expect(this.page.locator('.tabbar')).toBeVisible();
  }
  /** Go to a screen by its address, as a link would. */
  async go(path: string) {
    await this.page.evaluate((p) => {
      window.location.hash = p;
    }, path);
    await expect(this.page.locator('.screen')).toBeVisible();
  }
  tab(name: 'Home' | 'Calendar' | 'Library' | 'Progress') {
    return this.page.locator('.tabbar').getByRole('button', { name }).click();
  }
  button(name: string | RegExp) {
    return this.page.getByRole('button', { name, exact: typeof name === 'string' });
  }
  back() {
    return this.button('Back').click();
  }
  /** The sheet over the screen. */
  get sheet(): Locator {
    return this.page.locator('.ui-sheet');
  }
  get toast(): Locator {
    return this.page.locator('.ui-toast');
  }
  /** The exercise the workout is at. */
  get current(): Locator {
    return this.page.locator('.log-current');
  }
  get content(): Locator {
    return this.page.locator('.content');
  }
  /** One set at a time: the screen a workout opens on. */
  get focus(): Locator {
    return this.page.locator('.log-focus');
  }
  get rest(): Locator {
    return this.page.getByRole('group', { name: 'Rest timer' });
  }
  /** Start today's planned workout, pass over its warm-up, and wait for last time's numbers as a person would. */
  async startPlanned() {
    await this.button('Start workout').click();
    await this.button('Skip warm-up').click();
    await expect(this.focus.getByLabel('Reps, set 1', { exact: true })).not.toHaveValue('');
  }
  /** Tap the big Done, and see the set saved. */
  async done(n: number) {
    const before = (await this.rows('setLogs')).length;
    await this.button(`Done, log set ${n}`).click();
    await expect.poll(async () => (await this.rows('setLogs')).length).toBe(before + 1);
    await this.pause();
  }
  /** The app takes a second tap within 0.3 s for the same finger bouncing. People are slower than that; tests aren't. */
  pause() {
    return this.page.waitForTimeout(350);
  }
  /** Rest is over when you say so. */
  async ready() {
    await this.button("I'm ready").click();
    await expect(this.rest).toHaveCount(0);
    await this.pause();
  }
  /** Finish from one set at a time, and confirm. */
  async finish() {
    await this.menu('Finish workout…');
    await this.sheet.getByRole('button', { name: 'Finish workout' }).click();
  }
  /** Go from one set at a time to every exercise with all its sets. */
  async allSets() {
    await this.menu('Change sets or order');
    await expect(this.current).toBeVisible();
    await this.page.waitForTimeout(700); // it brings the current exercise into view, twice
  }
  /** Tap a set's ✓, with all the sets on the screen. */
  async tap(n: number) {
    await this.current.getByLabel(`Log set ${n}`, { exact: true }).click();
  }
  /** Tap a set's ✓ and see it logged. */
  async tickSet(n: number) {
    const logged = this.page.getByLabel(`Set ${n} logged`, { exact: true });
    const before = await logged.count();
    await this.tap(n);
    await expect(logged).toHaveCount(before + 1);
  }
  async menu(item: string) {
    await this.page.getByLabel('More for this workout').click();
    await this.page.locator('.ui-menu').getByRole('button', { name: item, exact: true }).click();
  }
  hash() {
    return this.page.evaluate(() => window.location.hash);
  }
  /** Rows of a table in the app's own database, for checking what was really saved. */
  rows<T = Record<string, unknown>>(table: string): Promise<T[]> {
    return this.page.evaluate(async (t) => {
      const wait = <R>(r: IDBRequest<R>) =>
        new Promise<R>((ok, no) => {
          r.onsuccess = () => ok(r.result);
          r.onerror = () => no(r.error);
        });
      const db = await wait(indexedDB.open('workout-journal'));
      const all = await wait(db.transaction(t).objectStore(t).getAll());
      db.close();
      return all;
    }, table) as Promise<T[]>;
  }

  /**
   * Twelve weeks of believable training, written straight into the database,
   * with the starter program on the calendar. The same numbers every time.
   */
  async addHistory({ weeks = 12, unit = 'lb', scheduled = true, backedUp = true } = {}) {
    await this.page.evaluate(
      async ({ weeks, today, unit, scheduled, backedUp }) => {
        interface Row { id: string; [k: string]: any } // eslint-disable-line
        const wait = <R>(r: IDBRequest<R>) =>
          new Promise<R>((ok, no) => {
            r.onsuccess = () => ok(r.result);
            r.onerror = () => no(r.error);
          });
        const db = await wait(indexedDB.open('workout-journal'));
        const all = (t: string) => wait(db.transaction(t).objectStore(t).getAll()) as Promise<Row[]>;
        const [ex, plans, entries, splits, days] = await Promise.all(['exercises', 'plans', 'planExercises', 'splits', 'splitDays'].map(all));
        const exById = new Map(ex.map((e) => [e.id, e]));
        const day = (d: string, n: number) => {
          const x = new Date(`${d}T12:00:00Z`);
          x.setUTCDate(x.getUTCDate() + n);
          return x.toISOString().slice(0, 10);
        };
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const start = day(today, -7 * weeks);
        const program = days.filter((d) => d.splitId === splits[0].id).sort((a, b) => a.dayIndex - b.dayIndex);
        const base: Record<string, number> = { 'Bench press': 155, Squat: 185, 'Leg press': 270, 'Romanian deadlift': 155, 'Barbell row': 135, 'Lat pulldown': 120, 'Shoulder press': 45 };
        const sessions: Row[] = [];
        const logs: Row[] = [];
        const metrics: Row[] = [];
        let n = 0;
        const id = (p: string) => `${p}-${++n}`;
        for (let i = 0; i < weeks * 7; i++) {
          const date = day(start, i);
          if (i % 3 === 0) metrics.push({ id: id('m'), metricId: 'bodyweight', date, value: Math.round((186 - i * 0.05 + (rnd() - 0.5) * 2) * 10) / 10 });
          for (const w of program[i % 7].workouts) {
            if (rnd() < 0.12 || date === '2026-12-08') continue; // a few missed days, one of them known
            const plan = plans.find((p) => p.id === w.planId)!;
            const startedAt = Date.parse(`${date}T23:35:00Z`);
            const sessionId = id('s');
            let t = startedAt + 240_000;
            for (const e of entries.filter((x) => x.planId === plan.id).sort((a, b) => a.order - b.order)) {
              const x = exById.get(e.exerciseId)!;
              for (let s = 1; s <= e.targetSets; s++) {
                const weightLb = x.kind === 'weight' ? Math.round(((base[x.name] ?? 40) * (1 + Math.floor(i / 7) * 0.012)) / 5) * 5 : null;
                const reps = x.kind === 'timed' ? null : e.repMin + Math.floor(rnd() * (e.repMax - e.repMin + 1));
                logs.push({ id: id('l'), sessionId, exerciseId: x.id, planExerciseId: e.id, setNumber: s, parts: [{ weightLb, reps, seconds: x.kind === 'timed' ? 45 : null }], difficulty: 6 + Math.floor(rnd() * 4), toFailure: false, note: '', loggedAt: t });
                t += 110_000 + rnd() * 50_000;
              }
              t += 90_000;
            }
            sessions.push({ id: sessionId, date, time: w.time, planId: plan.id, planName: plan.name, splitId: null, journalNote: '', startedAt, finishedAt: t, swaps: {}, warmupMoves: [], warmupChecked: [], warmupRounds: 1 });
          }
        }
        const put = (t: string, rows: object[]) =>
          new Promise<void>((ok) => {
            const tx = db.transaction(t, 'readwrite');
            for (const r of rows) tx.objectStore(t).put(r);
            tx.oncomplete = () => ok();
          });
        await put('sessions', sessions);
        await put('setLogs', logs);
        await put('metricEntries', metrics);
        if (scheduled) await put('schedules', [{ id: 'sch-1', splitId: splits[0].id, startDate: start, lengthDays: 7 * (weeks + 12), createdAt: 1, offset: 0 }]);
        await put('settings', [
          { key: 'unit', value: unit },
          ...(backedUp ? [{ key: 'lastBackupAt', value: Date.parse(`${today}T12:00:00Z`) - 86_400_000 }] : []),
        ]);
        db.close();
      },
      { weeks, today: TODAY, unit, scheduled, backedUp },
    );
    await this.page.reload();
    await expect(this.page.locator('.tabbar')).toBeVisible();
  }
}

/** `app`: the app open on an empty phone at a fixed moment. Any error in the page fails the test. */
export const test = base.extend<{ app: App; clock: boolean }>({
  clock: [true, { option: true }],
  app: async ({ page, clock }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(m.text());
    });
    if (clock) await page.clock.install({ time: NOW });
    const app = new App(page);
    await app.open();
    await use(app);
    expect(problems).toEqual([]);
  },
});
export { expect };
