import { describe, expect, it } from 'vitest';
import type { SetPart } from './db';
import { finishSession, logSet, setExerciseTime, setWorkoutTime, startOrResume } from './logging';
import { backupParts, exportData, readBackup, restoreBackup } from './backup';
import { countedMs, exerciseTimes, paceFrom, timerMs, workoutMs, type TimedSession, type TimedSet } from './timing';
import { exerciseAverageMs, workoutAverages } from './averages';
import { weekWorkouts } from './home';
import { exerciseId, freshDb, planId } from '../test/helpers';

/**
 * Times set by hand (W-26, R-17.12, R-17.13). The worked-out time is kept; an
 * override is read on top of it and clearing brings the worked-out time back.
 */

const S = 1000;
const MIN = 60 * S;
const T0 = Date.parse('2026-11-26T08:00:00');
const at = (sec: number) => T0 + sec * S;
const reps = (n: number): SetPart[] => [{ weightLb: 100, reps: n, seconds: null }];
let n = 0;
const set = (exerciseId: string, sec: number): TimedSet => ({ id: `o${++n}`, exerciseId, parts: reps(10), loggedAt: at(sec) });
const kind = () => 'weight' as const;

// Bench: set-up 5 min, then sets 2 min apart. Row after 3 min between. Ends at 20 min.
const sets = [set('bench', 300), set('bench', 420), set('bench', 540), set('row', 720), set('row', 840), set('row', 960), set('row', 1200)];
const done: TimedSession = { startedAt: T0, finishedAt: at(1300) };

describe('Workout time set by hand (R-17.12)', () => {
  it('replaces the counted time; clearing (no override) brings the worked-out time back', () => {
    expect(countedMs(done, sets, kind)).toBe(20 * MIN);
    expect(countedMs({ ...done, timeOverrideMs: 60 * MIN }, sets, kind)).toBe(60 * MIN);
    expect(countedMs({ ...done, timeOverrideMs: undefined }, sets, kind)).toBe(20 * MIN);
  });

  it('the worked-out time itself is unchanged', () => {
    expect(workoutMs({ ...done, timeOverrideMs: 60 * MIN }, sets, kind)).toBe(20 * MIN);
  });

  it('the stopped timer shows it; the running timer does not', () => {
    const o = { ...done, timeOverrideMs: 60 * MIN };
    expect(timerMs(o, sets, at(5000), true)).toBe(60 * MIN);
    expect(timerMs({ ...o, finishedAt: null }, sets, at(1260), false)).toBe(21 * MIN);
  });

  it('feeds the time between exercises that predictions learn, not the set-up', () => {
    const base = paceFrom([{ session: done, sets }], kind);
    const over = paceFrom([{ session: { ...done, timeOverrideMs: 30 * MIN }, sets }], kind);
    expect(over.setupMs).toBe(base.setupMs);
    expect(over.betweenMs).toBe(base.betweenMs + 10 * MIN);
  });

  it('a workout with no tick times can be given a time, and counts like any other', () => {
    const none: TimedSession = { startedAt: 0, finishedAt: at(10) };
    expect(countedMs({ ...none, timeOverrideMs: 45 * MIN }, [], kind)).toBe(45 * MIN);
  });
});

describe('Exercise time set by hand (R-17.13)', () => {
  it('replaces that exercise only; the workout stays as worked out (answer 3)', () => {
    const o: TimedSession = { ...done, exerciseTimeOverrides: { bench: 12 * MIN } };
    const t = exerciseTimes(o, sets, kind);
    expect(t.get('bench')).toBe(12 * MIN);
    expect(t.get('row')).toBe(exerciseTimes(done, sets, kind).get('row'));
    expect(countedMs(o, sets, kind)).toBe(20 * MIN);
  });

  it("changes that exercise's pace per set, and nothing else in the pace", () => {
    const base = paceFrom([{ session: done, sets }], kind);
    const over = paceFrom([{ session: { ...done, exerciseTimeOverrides: { bench: 12 * MIN } }, sets }], kind);
    expect(over.perSetMs.get('bench')).toBe(4 * MIN);
    expect(over.perSetMs.get('row')).toBe(base.perSetMs.get('row'));
    expect(over.setupMs).toBe(base.setupMs);
    expect(over.betweenMs).toBe(base.betweenMs);
  });
});

describe('Saving and clearing on a finished workout', () => {
  async function finishedWorkout() {
    const db = await freshDb();
    const id = await startOrResume(db, { date: '2026-11-26', planId: await planId(db, 'Push'), time: 'morning' });
    const bench = await exerciseId(db, 'Bench press');
    await logSet(db, { sessionId: id, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: reps(8) });
    return { db, id, bench };
  }

  it('cannot be set while the workout is still open', async () => {
    const { db, id, bench } = await finishedWorkout();
    await expect(setWorkoutTime(db, id, 60 * MIN)).rejects.toThrow();
    await expect(setExerciseTime(db, id, bench, 5 * MIN)).rejects.toThrow();
  });

  it('set, read everywhere, then cleared', async () => {
    const { db, id, bench } = await finishedWorkout();
    await finishSession(db, id);
    const today = '2026-12-01';
    const push = await planId(db, 'Push');
    await setWorkoutTime(db, id, 60 * MIN);
    await setExerciseTime(db, id, bench, 7 * MIN);
    let s = (await db.sessions.get(id))!;
    expect(s.timeOverrideMs).toBe(60 * MIN);
    expect(s.exerciseTimeOverrides).toEqual({ [bench]: 7 * MIN });
    expect((await workoutAverages(db, today)).get(push)).toBe(60 * MIN);
    expect(await exerciseAverageMs(db, bench, today)).toBe(7 * MIN);
    const week = (await weekWorkouts(db, '2026-11-26')).find((w) => w.sessionId === id)!;
    expect(week).toMatchObject({ minutes: 60, byHand: true });

    await setWorkoutTime(db, id, null);
    await setExerciseTime(db, id, bench, null);
    s = (await db.sessions.get(id))!;
    expect(s.timeOverrideMs).toBeUndefined();
    expect(s.exerciseTimeOverrides ?? {}).toEqual({});
    expect((await workoutAverages(db, today)).get(push)).not.toBe(60 * MIN);
    expect(await exerciseAverageMs(db, bench, today)).not.toBe(7 * MIN);
    expect((await weekWorkouts(db, '2026-11-26')).find((w) => w.sessionId === id)?.byHand ?? false).toBe(false);
  });

  it('a backup carries the overrides, and a backup without them still loads', async () => {
    const { db, id, bench } = await finishedWorkout();
    await finishSession(db, id);
    await setWorkoutTime(db, id, 60 * MIN);
    await setExerciseTime(db, id, bench, 7 * MIN);
    const file = backupParts(await exportData(db)).join('');
    const other = await freshDb({ seed: false });
    await restoreBackup(other, readBackup(file, other.verno).backup);
    const s = (await other.sessions.get(id))!;
    expect(s.timeOverrideMs).toBe(60 * MIN);
    expect(s.exerciseTimeOverrides).toEqual({ [bench]: 7 * MIN });

    const old = file.replace(/,"timeOverrideMs":\d+/, '').replace(/,"exerciseTimeOverrides":\{[^}]*\}/, '');
    expect(old).not.toContain('timeOverrideMs');
    expect(old).not.toContain('exerciseTimeOverrides');
    const third = await freshDb({ seed: false });
    await restoreBackup(third, readBackup(old, third.verno).backup);
    const t = (await third.sessions.get(id))!;
    expect(t.timeOverrideMs).toBeUndefined();
    expect(t.exerciseTimeOverrides).toBeUndefined();
  });
});
