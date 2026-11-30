import { describe, expect, it } from 'vitest';
import type { WorkoutDB } from './db';
import { getEntries, updateTargets } from './plans';
import { logSet, startOrResume } from './logging';
import { loadPace, planPredictions, predictPlan } from './predictions';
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
