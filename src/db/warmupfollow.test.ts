import { describe, expect, it } from 'vitest';
import { addMove, createWarmup, setPlanRoutine } from './warmups';
import { pickedFor, toggleMove } from './routines';
import { logSet, startOrResume, topUpRoutines } from './logging';
import { addWorkoutToDate } from './schedule';
import { makeDateCopy, saveCopyAsNewPlan, updatePlanEverywhere } from './reschedule';
import { getEntries } from './plans';
import type { WorkoutDB } from './db';
import { freshDb, planId } from '../test/helpers';

// Hotfix v0.12.1: a warm-up attached in the Library never reached a day changed
// by hand (its one-date copy kept the old choice), nor a workout already started.

async function warmup(db: WorkoutDB, name: string) {
  const w = await createWarmup(db, name);
  await addMove(db, w, { name: `${name} move`, reps: 5, seconds: null });
  return w;
}
const moves = async (db: WorkoutDB, s: string) => (await db.sessions.get(s))?.warmupMoves?.map((m) => m.name);

describe("a day changed by hand follows its workout's warm-up", () => {
  it('a warm-up attached after the day was changed comes with the workout', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await addWorkoutToDate(db, '2026-12-01', push, 'morning');
    const copy = await makeDateCopy(db, '2026-12-01', 0);
    await setPlanRoutine(db, push, 'warmup', await warmup(db, 'Upper'));
    const s = await startOrResume(db, { date: '2026-12-01', planId: copy, time: 'morning' });
    expect(await moves(db, s)).toEqual(['Upper move']);
  });

  it("removing the workout's warm-up removes it from the day too", async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await setPlanRoutine(db, push, 'warmup', await warmup(db, 'Upper'));
    await addWorkoutToDate(db, '2026-12-01', push, 'morning');
    const copy = await makeDateCopy(db, '2026-12-01', 0);
    await setPlanRoutine(db, push, 'warmup', null);
    expect(await pickedFor(db, (await db.plans.get(copy))!, 'warmup')).toBeNull();
  });

  it('a warm-up picked for that day, or None, is kept whatever the workout has', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const upper = await warmup(db, 'Upper');
    const short = await warmup(db, 'Short');
    await addWorkoutToDate(db, '2026-12-01', push, 'morning');
    await addWorkoutToDate(db, '2026-12-02', push, 'morning');
    const a = await makeDateCopy(db, '2026-12-01', 0);
    const b = await makeDateCopy(db, '2026-12-02', 0);
    await setPlanRoutine(db, a, 'warmup', short);
    await setPlanRoutine(db, b, 'warmup', null);
    await setPlanRoutine(db, push, 'warmup', upper);
    expect(await moves(db, await startOrResume(db, { date: '2026-12-01', planId: a, time: 'morning' }))).toEqual(['Short move']);
    expect(await moves(db, await startOrResume(db, { date: '2026-12-02', planId: b, time: 'morning' }))).toEqual([]);
  });

  it("update everywhere from a day with no warm-up of its own keeps the workout's newer one", async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await addWorkoutToDate(db, '2026-12-01', push, 'morning');
    const copy = await makeDateCopy(db, '2026-12-01', 0);
    const upper = await warmup(db, 'Upper');
    await setPlanRoutine(db, push, 'warmup', upper);
    await updatePlanEverywhere(db, copy);
    expect((await db.plans.get(push))?.warmupId).toBe(upper);
  });

  it("save as a new workout takes the warm-up the day was showing", async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await addWorkoutToDate(db, '2026-12-01', push, 'morning');
    const copy = await makeDateCopy(db, '2026-12-01', 0);
    const upper = await warmup(db, 'Upper');
    await setPlanRoutine(db, push, 'warmup', upper);
    await saveCopyAsNewPlan(db, copy, 'Push B');
    expect((await db.plans.get(copy))?.warmupId).toBe(upper);
    await setPlanRoutine(db, push, 'warmup', null); // now its own workout: no longer follows Push
    expect(await pickedFor(db, (await db.plans.get(copy))!, 'warmup')).toBe(upper);
  });
});

describe('a workout already started', () => {
  it('with nothing ticked, picks up a warm-up attached after Start', async () => {
    const db = await freshDb();
    const pull = await planId(db, 'Pull');
    const s = await startOrResume(db, { date: '2026-12-01', planId: pull, time: 'morning' });
    await setPlanRoutine(db, pull, 'warmup', await warmup(db, 'Back'));
    expect(await startOrResume(db, { date: '2026-12-01', planId: pull, time: 'morning' })).toBe(s);
    expect(await moves(db, s)).toEqual(['Back move']);
  });

  it('opening the workout screen (Resume) brings it in too', async () => {
    // Resume buttons open /log/<id> directly; the screen calls topUpRoutines on open.
    const db = await freshDb();
    const pull = await planId(db, 'Pull');
    const s = await startOrResume(db, { date: '2026-12-01', planId: pull, time: 'morning' });
    await setPlanRoutine(db, pull, 'warmup', await warmup(db, 'Back'));
    await topUpRoutines(db, s);
    expect(await moves(db, s)).toEqual(['Back move']);
  });

  it('one that is begun is not swapped for another', async () => {
    const db = await freshDb();
    const pull = await planId(db, 'Pull');
    const s = await startOrResume(db, { date: '2026-12-01', planId: pull, time: 'morning' });
    const before = await moves(db, s);
    expect(before!.length).toBeGreaterThan(3); // the one that fits a pull day
    await toggleMove(db, s, 'warmup', 0);
    await setPlanRoutine(db, pull, 'warmup', await warmup(db, 'Back'));
    await topUpRoutines(db, s);
    expect(await moves(db, s)).toEqual(before);
  });

  it('with a set ticked, or a warm-up already there, is left as it is', async () => {
    const db = await freshDb();
    const pull = await planId(db, 'Pull');
    const s = await startOrResume(db, { date: '2026-12-01', planId: pull, time: 'morning' });
    const before = await moves(db, s);
    const [entry] = await getEntries(db, pull);
    await logSet(db, { sessionId: s, exerciseId: entry.exerciseId, planExerciseId: entry.id, setNumber: 1, parts: [{ weightLb: 100, reps: 8, seconds: null }] });
    await setPlanRoutine(db, pull, 'warmup', await warmup(db, 'Back'));
    await startOrResume(db, { date: '2026-12-01', planId: pull, time: 'morning' });
    expect(await moves(db, s)).toEqual(before);

    const push = await planId(db, 'Push');
    await setPlanRoutine(db, push, 'warmup', await warmup(db, 'Upper'));
    const t = await startOrResume(db, { date: '2026-12-02', planId: push, time: 'morning' });
    await setPlanRoutine(db, push, 'warmup', await warmup(db, 'Other'));
    await startOrResume(db, { date: '2026-12-02', planId: push, time: 'morning' });
    expect(await moves(db, t)).toEqual(['Upper move']);
  });
});
