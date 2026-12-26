import { describe, expect, it } from 'vitest';
import type { SetLog, SetPart, WorkoutDB } from './db';
import { addDays } from './dates';
import { dayInfo, daysInShort, shortName } from './dayInfo';
import { setsLine } from './did';
import { chartPoints, exerciseHistory, weeklyBest } from './history';
import { mainLifts } from './home';
import { saveDayNote, setDayKind } from './journal';
import { finishSession, logSet, startOrResume } from './logging';
import { logActivity } from './activities';
import { platesFor, platesText } from './prefs';
import { addWorkoutToDate, listSplits, programWorkouts, scheduleSplit } from './schedule';
import { bestWeights } from './stats';
import { exerciseId, freshDb, planId } from '../test/helpers';

/** W-32: what the new screens read. */

const W = (weightLb: number | null, reps: number | null): SetPart => ({ weightLb, reps, seconds: null });
const TODAY = '2026-11-19'; // a Thursday
let made = 0;
const set = (setNumber: number, ...parts: SetPart[]): SetLog => ({ id: `s${made++}`, sessionId: 's', exerciseId: 'e', planExerciseId: null, setNumber, parts, difficulty: null, loggedAt: made }) as SetLog;

async function train(db: WorkoutDB, date: string, sets: [string, SetPart][], opts: { plan?: string; finish?: boolean } = {}) {
  const s = await startOrResume(db, { date, planId: await planId(db, opts.plan ?? 'Push'), time: 'morning', plannedTimes: ['morning'] });
  const count = new Map<string, number>();
  for (const [name, part] of sets) {
    const n = (count.get(name) ?? 0) + 1;
    count.set(name, n);
    await logSet(db, { sessionId: s, exerciseId: await exerciseId(db, name), planExerciseId: null, setNumber: n, parts: [part] });
  }
  if (opts.finish !== false) await finishSession(db, s);
  return s;
}

describe('what was done, as you would write it down', () => {
  it('sets at the same weight share it, and a new weight starts again', () => {
    expect(setsLine([set(2, W(180, 8)), set(1, W(180, 8)), set(3, W(180, 7))], 'weight', 'lb')).toBe('180 × 8, 8, 7');
    expect(setsLine([set(1, W(135, 8)), set(2, W(155, 6)), set(3, W(135, 10))], 'weight', 'lb')).toBe('135 × 8, 155 × 6, 135 × 10');
    // A weight changed mid-set is two entries.
    expect(setsLine([set(1, W(135, 5), W(115, 3))], 'weight', 'lb')).toBe('135 × 5, 115 × 3');
    expect(setsLine([set(1, W(100, 5))], 'weight', 'kg')).toBe('45.36 × 5');
  });

  it('bodyweight, seconds and activities', () => {
    expect(setsLine([set(1, W(null, 12)), set(2, W(null, 10))], 'bodyweight', 'lb')).toBe('12, 10 reps');
    expect(setsLine([set(1, W(25, 8))], 'bodyweight', 'lb')).toBe('+25 × 8');
    expect(setsLine([set(1, { weightLb: null, reps: null, seconds: 60 }), set(2, { weightLb: null, reps: null, seconds: 45 })], 'timed', 'lb')).toBe('60, 45 s');
    expect(setsLine([{ ...set(1, { weightLb: null, reps: null, seconds: 1800 }), distanceMi: 3 } as SetLog], 'activity', 'lb')).toBe('30 min, 3 mi');
    expect(setsLine([], 'activity', 'lb')).toBe('');
  });
});

describe('a day in full', () => {
  it('a planned day lists what is planned; the same day lists what was done once it is', async () => {
    const db = await freshDb();
    await addWorkoutToDate(db, TODAY, await planId(db, 'Push'), 'morning');
    const before = await dayInfo(db, TODAY, TODAY);
    expect(before).toMatchObject({ status: 'planned', kind: null, overridden: true });
    expect(before.workouts).toHaveLength(1);
    expect(before.workouts[0]).toMatchObject({ name: 'Push', state: 'planned', exercises: 6, sets: 0 });
    expect(before.workouts[0].rows[0]).toMatchObject({ name: 'Bench press', text: '4 × 6–8', did: false, best: false });

    const s = await train(db, TODAY, [['Bench press', W(175, 8)], ['Bench press', W(175, 7)]], { finish: false });
    const open = await dayInfo(db, TODAY, TODAY);
    expect(open.workouts[0]).toMatchObject({ state: 'open', sets: 2 });
    await finishSession(db, s);
    const after = await dayInfo(db, TODAY, TODAY);
    expect(after.workouts).toHaveLength(1);
    expect(after.workouts[0]).toMatchObject({ state: 'done', sets: 2 });
    // Only what was done, not what was left out.
    expect(after.workouts[0].rows.map((r) => [r.name, r.text, r.did])).toEqual([['Bench press', '175 × 8, 7', true]]);
  });

  it('says which exercise beat every earlier one', async () => {
    const db = await freshDb();
    await train(db, addDays(TODAY, -7), [['Bench press', W(175, 8)], ['Shoulder press', W(50, 8)]]);
    await train(db, TODAY, [['Bench press', W(180, 8)], ['Shoulder press', W(50, 8)]]);
    const rows = (await dayInfo(db, TODAY, TODAY)).workouts[0].rows;
    expect(rows.map((r) => [r.name, r.best])).toEqual([['Bench press', true], ['Shoulder press', false]]);
  });

  it('a workout done that day still shows after the program changed, and a sick mark is on the day', async () => {
    const db = await freshDb();
    await train(db, TODAY, [['Bench press', W(175, 8)]]); // never planned
    await setDayKind(db, TODAY, 'sick');
    const d = await dayInfo(db, TODAY, TODAY);
    expect(d.kind).toBe('sick');
    expect(d.workouts.map((w) => [w.name, w.state])).toEqual([['Push', 'done']]);
  });
});

describe('a week in short', () => {
  it('gives each day a word for under its circle', async () => {
    const db = await freshDb();
    await addWorkoutToDate(db, TODAY, await planId(db, 'Chest, Back, Arms'), 'morning');
    await setDayKind(db, addDays(TODAY, 1), 'sick');
    await saveDayNote(db, addDays(TODAY, 2), { note: 'Slept badly' });
    const days = await daysInShort(db, [0, 1, 2].map((n) => addDays(TODAY, n)), TODAY);
    expect(days.map((d) => [d.status, d.short, d.note])).toEqual([['planned', 'Chest', false], ['sick', 'Sick', false], ['none', '', true]]);
    expect(await daysInShort(db, [], TODAY)).toEqual([]);
  });

  it('takes the first word of a name', () => {
    expect(['Push', 'Legs & Abs', 'Chest, Back, Arms', '& more'].map(shortName)).toEqual(['Push', 'Legs', 'Chest', '& more']);
  });
});

describe('Progress: one lift, week by week', () => {
  it('takes the best of each week, and leaves a week without one empty', async () => {
    const db = await freshDb();
    await train(db, '2026-11-02', [['Bench press', W(165, 8)]]);
    await train(db, '2026-11-04', [['Bench press', W(170, 5)]]);
    await train(db, '2026-11-18', [['Bench press', W(175, 5)], ['Bench press', W(155, 9)]]);
    const points = chartPoints(await exerciseHistory(db, await exerciseId(db, 'Bench press')), 'weight');
    expect(weeklyBest(points, ['2026-11-02', '2026-11-09', '2026-11-16'])).toEqual([170, null, 175]);
    expect(weeklyBest([], ['2026-11-16'])).toEqual([null]);
  });

  it('offers the heavy lifts done regularly first, then the rest, and no activities', async () => {
    const db = await freshDb();
    for (const back of [21, 14, 7]) await train(db, addDays(TODAY, -back), [['Bench press', W(175, 8)], ['Dumbbell lateral raise', W(20, 12)]]);
    await train(db, addDays(TODAY, -6), [['Leg press', W(400, 8)], ['Back extension', W(null, 20)]], { plan: 'Legs & Abs' });
    const s = await train(db, addDays(TODAY, -5), [], { plan: 'Pull', finish: false });
    await logActivity(db, { sessionId: s, exerciseId: await exerciseId(db, 'Run'), planExerciseId: null, seconds: 1800, distanceMi: 3 });
    const names = (await mainLifts(db, addDays(TODAY, -84), 10)).map((x) => x.name);
    expect(names).toEqual(['Bench press', 'Dumbbell lateral raise', 'Leg press', 'Back extension']);
    expect(await mainLifts(db, addDays(TODAY, -84), 1)).toHaveLength(1);
    expect(await mainLifts(await freshDb(), TODAY, 5)).toEqual([]);
  });
});

describe('Library', () => {
  it('lists the workouts of your program with their days', async () => {
    const db = await freshDb();
    expect(await programWorkouts(db, TODAY)).toEqual([]);
    const [split] = await listSplits(db);
    await scheduleSplit(db, split.id, '2026-11-16', 28); // a Monday
    const list = await programWorkouts(db, TODAY);
    const names = new Map((await db.plans.toArray()).map((p) => [p.id, p.name]));
    expect(list.map((x) => [names.get(x.planId), x.days])).toEqual([
      ['Push', 'Mon'], ['Pull', 'Tue'], ['Legs & Abs', 'Wed'], ['Chest, Back, Arms', 'Fri'], ['Shoulders & Legs', 'Sat'],
    ]);
    // One that starts later counts too, until then.
    expect(await programWorkouts(db, '2026-11-01')).toHaveLength(5);
  });

  it('shows the heaviest weight ever lifted, not one that was only tried', async () => {
    const db = await freshDb();
    const s = await train(db, addDays(TODAY, -7), [['Bench press', W(175, 8)], ['Bench press', W(185, 3)]]);
    await train(db, TODAY, [['Bench press', W(180, 5)]]);
    const bench = await exerciseId(db, 'Bench press');
    expect((await bestWeights(db)).get(bench)).toBe(185);
    const last = (await db.setLogs.where('sessionId').equals(s).toArray()).find((l) => l.parts[0].weightLb === 185)!;
    await db.setLogs.update(last.id, { parts: [W(185, null)], toFailure: true });
    expect((await bestWeights(db)).get(bench)).toBe(180);
  });
});

describe('the bar as you load it', () => {
  it('draws no plates for a weight that is a slip of the finger', () => {
    expect(platesFor(495, 45, 'lb')?.perSide).toEqual([45, 45, 45, 45, 45]);
    expect(platesFor(1200, 45, 'lb')).not.toBeNull();
    expect(platesFor(99999, 45, 'lb')).toBeNull();
    expect(platesText(99999, 45, 'lb')).toBe('');
  });
});
