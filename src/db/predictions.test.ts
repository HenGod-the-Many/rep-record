import { describe, expect, it } from 'vitest';
import type { WorkoutDB } from './db';
import { getEntries, updateTargets } from './plans';
import { logSet, startOrResume } from './logging';
import { aboutDuration, cycleWords, loadPace, planPredictions, predictPlan, predictProgram, predictSplit, sessionTimeLeft } from './predictions';
import { createSplit, getSplitDays, setSplitDayWorkouts } from './schedule';
import { makeGroup } from './groups';
import { exerciseId, freshDb, planId } from '../test/helpers';

/** Predictions from the database (W-22 slice 2, R-17.7 to R-17.9). */

const S = 1000;
const MIN = 60 * S;
const TODAY = '2026-11-28';

/** A Push workout on `date` started at 08:00; each [exercise, second] is a set ticked that many seconds after Start. */
async function workout(db: WorkoutDB, date: string, sets: [string, number][], opts: { finished?: boolean } = {}) {
  const push = await planId(db, 'Push');
  const s = await startOrResume(db, { date, planId: push, time: 'morning' });
  const start = Date.parse(`${date}T08:00:00`);
  const n = new Map<string, number>();
  for (const [name, sec] of sets) {
    const ex = await exerciseId(db, name);
    n.set(ex, (n.get(ex) ?? 0) + 1);
    const id = await logSet(db, { sessionId: s, exerciseId: ex, planExerciseId: null, setNumber: n.get(ex)!, parts: [{ weightLb: 100, reps: 10, seconds: null }] });
    await db.setLogs.update(id, { loggedAt: start + sec * S });
  }
  await db.sessions.update(s, { startedAt: start, finishedAt: opts.finished === false ? null : start + 60 * MIN });
  return s;
}

describe('Pace from the database', () => {
  it('learns from past workouts and leaves out one still in progress today', async () => {
    const db = await freshDb();
    // Set-up 5 min; bench 3 sets 2 min apart; 4 min to rows; rows 2 sets.
    await workout(db, '2026-11-20', [['Bench press', 330], ['Bench press', 450], ['Bench press', 570], ['Cable row', 810], ['Cable row', 930]]);
    await workout(db, TODAY, [['Bench press', 30], ['Bench press', 40]], { finished: false }); // in progress: ignored
    const pace = await loadPace(db, TODAY);
    expect(pace.perSetMs.get(await exerciseId(db, 'Bench press'))).toBe(90 * S);
    expect(pace.setupMs).toBe(300 * S);
    expect(pace.betweenMs).toBe(210 * S);
  });
});

describe('Predicting a workout from the database (R-17.7 to R-17.9)', () => {
  it("adds set-up, each exercise at your pace or the starting estimate, and the changes between exercises", async () => {
    const db = await freshDb();
    await workout(db, '2026-11-20', [['Bench press', 330], ['Bench press', 450], ['Bench press', 570], ['Cable row', 810], ['Cable row', 930]]);
    const push = await planId(db, 'Push');
    const entries = await getEntries(db, push);
    const p = await predictPlan(db, push, TODAY);
    expect(p.perEntry.size).toBe(entries.length);
    // Expected by hand: set-up 300 s + each entry + 210 s between each pair of entries.
    const benchId = await exerciseId(db, 'Bench press');
    let sum = 0;
    for (const e of entries) {
      const own = e.exerciseId === benchId ? 90 * S : (e.repMin + e.repMax) / 2 * 3 * S + 2 * MIN;
      expect(p.perEntry.get(e.id)).toBeCloseTo(e.targetSets * own, 6);
      sum += e.targetSets * own;
    }
    expect(p.totalMs).toBeCloseTo(300 * S + sum + 210 * S * (entries.length - 1), 6);
  });

  it('follows edits at once: one more set adds one set of time', async () => {
    const db = await freshDb();
    await workout(db, '2026-11-20', [['Bench press', 330], ['Bench press', 450], ['Bench press', 570], ['Cable row', 810], ['Cable row', 930]]);
    const push = await planId(db, 'Push');
    const benchId = await exerciseId(db, 'Bench press');
    const before = await predictPlan(db, push, TODAY);
    const entry = (await getEntries(db, push)).find((e) => e.exerciseId === benchId)!;
    await updateTargets(db, entry.id, { targetSets: entry.targetSets + 1, repMin: entry.repMin, repMax: entry.repMax });
    const after = await predictPlan(db, push, TODAY);
    expect(after.totalMs - before.totalMs).toBe(90 * S);
  });

  it('every plan with exercises gets a prediction for Home and the Library', async () => {
    const db = await freshDb();
    const all = await planPredictions(db, TODAY);
    const push = await planId(db, 'Push');
    expect(all.get(push)).toBe((await predictPlan(db, push, TODAY)).totalMs);
    expect(all.get(push)!).toBeGreaterThan(5 * MIN);
  });

  it('a superset is one block: learned as one, and no time between its exercises', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const entries = await getEntries(db, push);
    const [a, b, c] = entries;
    await makeGroup(db, push, [a.id, b.id], 'superset', 3);
    const s = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    const start = Date.parse('2026-11-20T08:00:00');
    // Superset A/B: 3 rounds, a tick every minute from 330 s; then C twice, 4 min later.
    const ticks: [typeof a, number, number][] = [[a, 1, 330], [b, 1, 390], [a, 2, 450], [b, 2, 510], [a, 3, 570], [b, 3, 630], [c, 1, 870], [c, 2, 990]];
    for (const [e, n, sec] of ticks) {
      const id = await logSet(db, { sessionId: s, exerciseId: e.exerciseId, planExerciseId: e.id, setNumber: n, parts: [{ weightLb: 100, reps: 10, seconds: null }] });
      await db.setLogs.update(id, { loggedAt: start + sec * S });
    }
    await db.sessions.update(s, { startedAt: start, finishedAt: start + 60 * MIN });
    const pace = await loadPace(db, TODAY);
    // Set-up 300 s; sets 330 s (superset) + 150 s (C); one change of exercise: 990 - 300 - 480 = 210 s.
    expect(pace.betweenMs).toBe(210 * S);
    expect(pace.perSetMs.get(b.exerciseId)).toBe(60 * S);
    const p = await predictPlan(db, push, TODAY);
    const sets = [...p.perEntry.values()].reduce((x, y) => x + y, 0);
    // The superset counts as one block, so there is one change fewer than exercises - 1.
    expect(p.totalMs).toBeCloseTo(pace.setupMs + sets + 210 * S * (entries.length - 2), 6);
  });
});

describe('Predicting a program (R-17.10)', () => {
  it("adds each day's workouts, and the days of one cycle", () => {
    const perPlan = new Map([['push', 60 * MIN], ['pull', 50 * MIN], ['run', 30 * MIN]]);
    const days = [
      { id: 'd1', workouts: [{ planId: 'push', time: 'morning' }] },
      { id: 'd2', workouts: [] },
      { id: 'd3', workouts: [{ planId: 'pull', time: 'morning' }, { planId: 'run', time: 'evening' }] },
      { id: 'd4', workouts: [{ planId: 'gone', time: 'morning' }] },
    ];
    const p = predictProgram(days, perPlan);
    expect(p.perDay.get('d1')).toBe(60 * MIN);
    expect(p.perDay.has('d2')).toBe(false); // rest day
    expect(p.perDay.get('d3')).toBe(80 * MIN);
    expect(p.perDay.has('d4')).toBe(false); // deleted workout
    expect(p.totalMs).toBe(140 * MIN);
  });

  it('a program from the database uses the same predictions as the workouts', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const split = await createSplit(db, 'PPL', 7);
    const days = await getSplitDays(db, split);
    await setSplitDayWorkouts(db, days[0].id, [{ planId: push, time: 'morning' }]);
    await setSplitDayWorkouts(db, days[2].id, [{ planId: push, time: 'evening' }]);
    const one = (await predictPlan(db, push, TODAY)).totalMs;
    const p = await predictSplit(db, split, TODAY);
    expect(p.perDay.get(days[0].id)).toBe(one);
    expect(p.totalMs).toBe(2 * one);
  });

  it('reads as hours and minutes from an hour up, and names the cycle', () => {
    expect(aboutDuration(42 * MIN)).toBe('about 42 min');
    expect(aboutDuration(60 * MIN)).toBe('about 1 h');
    expect(aboutDuration(280 * MIN)).toBe('about 4 h 40 min');
    expect(aboutDuration(20 * S)).toBe('about 1 min');
    expect(cycleWords(7)).toBe('a week');
    expect(cycleWords(14)).toBe('every 2 weeks');
    expect(cycleWords(10)).toBe('every 10 days');
  });
});

describe('Time left while logging (R-17.11)', () => {
  async function setUp() {
    const db = await freshDb();
    await workout(db, '2026-11-20', [['Bench press', 330], ['Bench press', 450], ['Bench press', 570], ['Cable row', 810], ['Cable row', 930]]);
    const push = await planId(db, 'Push');
    const entries = await getEntries(db, push);
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
    const id = await startOrResume(db, { date: TODAY, planId: push, time: 'morning' });
    const pace = await loadPace(db, TODAY, id);
    const total = (await predictPlan(db, push, TODAY)).totalMs;
    const left = async (elapsedMs: number) =>
      sessionTimeLeft((await db.sessions.get(id))!, entries, await db.setLogs.where('sessionId').equals(id).toArray(), exercises, pace, elapsedMs);
    const tick = async (entry: (typeof entries)[number], n: number) =>
      logSet(db, { sessionId: id, exerciseId: entry.exerciseId, planExerciseId: entry.id, setNumber: n, parts: [{ weightLb: 100, reps: 10, seconds: null }] });
    return { db, id, entries, pace, total, left, tick };
  }

  it('at Start it is the whole prediction, and the set-up shrinks as time passes before the first tick', async () => {
    const { pace, total, left } = await setUp();
    expect(await left(0)).toBeCloseTo(total, 6);
    expect(await left(2 * MIN)).toBeCloseTo(total - 2 * MIN, 6);
    expect(await left(pace.setupMs + 10 * MIN)).toBeCloseTo(total - pace.setupMs, 6);
  });

  it('drops by one set of time with each tick, and by the change of exercise once the next one starts', async () => {
    const { db, entries, pace, total, left, tick } = await setUp();
    const first = entries[0];
    await tick(first, 1);
    const afterOne = await left(0);
    await tick(first, 2);
    const afterTwo = await left(0);
    // Set-up is behind you after the first tick; each set takes the same share of the exercise.
    expect(afterOne - afterTwo).toBeGreaterThan(0);
    for (let n = 3; n <= first.targetSets; n++) await tick(first, n);
    const firstDone = await left(0);
    expect(afterTwo - firstDone).toBeCloseTo((afterOne - afterTwo) * (first.targetSets - 2), 6);
    // Every set of the first exercise done: what is left is the rest of the workout less its set-up.
    const firstMs = afterOne - afterTwo;
    expect(firstDone).toBeCloseTo(total - pace.setupMs - firstMs * first.targetSets, 6);
    // Starting the second exercise removes one change of exercise.
    await tick(entries[1], 1);
    const second = (await predictPlan(db, entries[0].planId, TODAY)).perEntry.get(entries[1].id)!;
    expect(firstDone - (await left(0))).toBeCloseTo(pace.betweenMs + second / entries[1].targetSets, 6);
  });

  it('nothing is left once every target set is ticked', async () => {
    const { entries, left, tick } = await setUp();
    for (const e of entries) for (let n = 1; n <= e.targetSets; n++) await tick(e, n);
    expect(await left(0)).toBe(0);
  });

  it('the workout being logged is left out of the pace, even on an earlier date', async () => {
    const db = await freshDb();
    const id = await workout(db, '2026-11-25', [['Bench press', 30], ['Bench press', 40]], { finished: false });
    const bench = await exerciseId(db, 'Bench press');
    expect((await loadPace(db, TODAY)).perSetMs.has(bench)).toBe(true);
    expect((await loadPace(db, TODAY, id)).perSetMs.has(bench)).toBe(false);
  });
});
