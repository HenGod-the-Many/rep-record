import { describe, expect, it } from 'vitest';
import { balanceBetween, balanceLine, cardioShare, minutesText, overallBalance, weeklyBalance } from './balance';
import { minutesExercised } from './home';
import { finishSession, logSet, startOrResume } from './logging';
import { logActivity } from './activities';
import { createExercise } from './exercises';
import { setWeekStart } from './schedule';
import type { SetPart, WorkoutDB } from './db';
import { exerciseId, freshDb, planId } from '../test/helpers';

const w = (weightLb: number, reps: number): SetPart => ({ weightLb, reps, seconds: null });
const MIN = 60_000;

// Week of Thursday 2026-11-19 with the default Monday start: 16th to 22nd.
const TODAY = '2026-11-19';
const WEEK = { from: '2026-11-16', to: '2026-11-22' };

/**
 * A workout started at 08:00 on `date`: one Bench press set ticked at each of
 * `ticks` minutes, an optional activity [ticked at minute, minutes long, exercise id],
 * finished at `finish` minutes or left open.
 */
async function timed(
  db: WorkoutDB,
  date: string,
  ticks: number[],
  opts: { finish?: number | null; activity?: [number, number, string?]; overrideMin?: number } = {},
) {
  const s = await startOrResume(db, { date, planId: await planId(db, 'Push'), time: 'morning', plannedTimes: ['morning', 'evening'] });
  const start = Date.parse(`${date}T08:00:00`);
  const bench = await exerciseId(db, 'Bench press');
  let n = 0;
  for (const m of ticks) {
    const id = await logSet(db, { sessionId: s, exerciseId: bench, planExerciseId: null, setNumber: ++n, parts: [w(135, 5)] });
    await db.setLogs.update(id, { loggedAt: start + m * MIN });
  }
  if (opts.activity) {
    const [atMin, minutes, given] = opts.activity;
    const exId = given ?? (await climbing(db));
    await logActivity(db, { sessionId: s, exerciseId: exId, planExerciseId: null, seconds: minutes * 60, distanceMi: null });
    const log = (await db.setLogs.where('sessionId').equals(s).toArray()).find((l) => l.exerciseId === exId)!;
    await db.setLogs.update(log.id, { loggedAt: start + atMin * MIN });
  }
  await db.sessions.update(s, { startedAt: start, finishedAt: opts.finish == null ? null : start + opts.finish * MIN });
  if (opts.overrideMin != null) await db.sessions.update(s, { timeOverrideMs: opts.overrideMin * MIN });
  return s;
}

/** A custom activity: custom activities count as cardio (answer 1). */
async function climbing(db: WorkoutDB): Promise<string> {
  const ex = await db.exercises.filter((e) => e.name === 'Rock climbing').first();
  return ex ? ex.id : createExercise(db, { name: 'Rock climbing', muscleGroup: 'Cardio', equipment: '', kind: 'activity', hasDistance: false });
}

describe('strength and cardio minutes (R-19.1)', () => {
  it('a lifting-only workout is all strength', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-16', [5, 20, 35, 50], { finish: 80 });
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 50, cardioMin: 0 });
  });

  it('an activity on its own is all cardio', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-18', [], { finish: null, activity: [120, 30] });
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 0, cardioMin: 30 });
  });

  it('a lift with a run at the end splits: the run is cardio, the rest strength', async () => {
    const db = await freshDb();
    const run = await exerciseId(db, 'Run');
    await timed(db, '2026-11-17', [2, 12], { finish: 40, activity: [32, 20, run] }); // counted 32: 20 cardio, 12 strength
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 12, cardioMin: 20 });
  });

  it('a run typed in longer than the clock ran is all cardio, never a negative strength', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-17', [], { finish: 10, activity: [5, 30] }); // counted 30 (the typed run)
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 0, cardioMin: 30 });
  });

  it('a kettlebell or calisthenics session counts as strength (answer 1)', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-17', [], { finish: null, activity: [30, 30, 'activity-kettlebell'] });
    await timed(db, '2026-11-18', [], { finish: null, activity: [25, 25, 'activity-calisthenics'] });
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 55, cardioMin: 0 });
  });

  it('your own activity named Kettlebell, used by W-27 in place of the built-in one, also counts as strength', async () => {
    const db = await freshDb();
    await db.exercises.delete('activity-kettlebell'); // as when yours was there first and the built-in one was never added
    const own = await createExercise(db, { name: 'kettlebell ', muscleGroup: 'Cardio', equipment: '', kind: 'activity', hasDistance: false });
    await timed(db, '2026-11-17', [], { finish: null, activity: [30, 30, own] });
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 30, cardioMin: 0 });
  });

  it('a workout time set by hand (W-26) is the total, and caps its cardio', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-16', [5, 20], { finish: 40, overrideMin: 60 }); // 60 strength
    await timed(db, '2026-11-17', [], { finish: 35, activity: [30, 30], overrideMin: 10 }); // 10 cardio
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 60, cardioMin: 10 });
  });

  it('strength + cardio equals minutes exercised for the same week, rounding included', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-16', [5, 20, 35, 50.4], { finish: 80 });
    await timed(db, '2026-11-17', [2.3], { finish: 40, activity: [32.6, 20.4] });
    await timed(db, '2026-11-18', [], { finish: null, activity: [120, 30.4] });
    await timed(db, '2026-11-12', [5, 60], { finish: 60 }); // last week
    const b = await balanceBetween(db, WEEK.from, WEEK.to);
    expect(b.strengthMin + b.cardioMin).toBe(await minutesExercised(db, TODAY));
    expect(b.cardioMin).toBe(51);
  });

  it('nothing logged is zero and has no share', async () => {
    const db = await freshDb();
    const b = await balanceBetween(db, WEEK.from, WEEK.to);
    expect(b).toEqual({ strengthMin: 0, cardioMin: 0 });
    expect(cardioShare(b)).toBeNull();
    expect(balanceLine(b)).toBe('Strength 0 min · Cardio 0 min');
  });
});

describe('this week and week over week (R-19.2)', () => {
  it('gives 8 weeks, oldest first, this week last; an empty week is zero', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-16', [5, 20, 35, 45], { finish: 45 }); // this week: 45 strength
    await timed(db, '2026-11-10', [], { finish: null, activity: [20, 20] }); // last week: 20 cardio
    await timed(db, '2026-09-30', [5, 20, 30], { finish: 30 }); // 7 weeks back and one: outside the 8
    const weeks = await weeklyBalance(db, TODAY);
    expect(weeks).toHaveLength(8);
    expect(weeks[7]).toEqual({ from: '2026-11-16', to: '2026-11-22', strengthMin: 45, cardioMin: 0 });
    expect(weeks[6]).toEqual({ from: '2026-11-09', to: '2026-11-15', strengthMin: 0, cardioMin: 20 });
    expect(weeks[0].from).toBe('2026-09-28');
    expect(weeks[0]).toEqual({ from: '2026-09-28', to: '2026-10-04', strengthMin: 30, cardioMin: 0 });
    expect(weeks.slice(1, 6).every((x) => x.strengthMin === 0 && x.cardioMin === 0)).toBe(true);
  });

  it('follows the week-start setting', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-15', [5, 20, 30], { finish: 30 }); // a Sunday
    expect((await weeklyBalance(db, TODAY))[7].strengthMin).toBe(0); // Monday start: last week
    await setWeekStart(db, 0);
    const weeks = await weeklyBalance(db, TODAY);
    expect(weeks[7]).toEqual({ from: '2026-11-15', to: '2026-11-21', strengthMin: 30, cardioMin: 0 });
  });

  it('the line reads strength, cardio and cardio share', () => {
    expect(balanceLine({ strengthMin: 100, cardioMin: 60 })).toBe('Strength 100 min · Cardio 60 min · 38% cardio');
    expect(balanceLine({ strengthMin: 3720, cardioMin: 840 })).toBe('Strength 62 h · Cardio 14 h · 18% cardio');
  });
});

describe('overall (R-19.3)', () => {
  it('adds every workout ever logged; hours once over 120 minutes', async () => {
    const db = await freshDb();
    await timed(db, '2026-11-16', [5, 20, 35, 45], { finish: 45 });
    await timed(db, '2026-06-01', [5, 20, 35, 50, 65, 80, 90], { finish: 90 });
    await timed(db, '2025-12-01', [], { finish: null, activity: [40, 40] });
    expect(await overallBalance(db)).toEqual({ strengthMin: 135, cardioMin: 40 });
    expect(minutesText(120)).toBe('120 min');
    expect(minutesText(135)).toBe('2 h');
  });
});

describe('updates by itself (R-19.4)', () => {
  it('a workout finished or retimed changes the balance on the next read, with no other step', async () => {
    const db = await freshDb();
    const s = await timed(db, '2026-11-17', [], { finish: null, activity: [20, 20] });
    expect((await balanceBetween(db, WEEK.from, WEEK.to)).cardioMin).toBe(20);
    await finishSession(db, s);
    await db.sessions.update(s, { timeOverrideMs: 15 * MIN });
    expect(await balanceBetween(db, WEEK.from, WEEK.to)).toEqual({ strengthMin: 0, cardioMin: 15 });
  });
});
