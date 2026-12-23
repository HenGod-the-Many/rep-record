import { describe, expect, it } from 'vitest';
import type { SetPart, WorkoutDB } from './db';
import { exerciseAverageMs, workoutAverages } from './averages';
import { exportData, readBackup, restoreBackup } from './backup';
import { csvCell, setsCsv } from './csv';
import { addDays, formatDate, localTimestamp, slotNow, todayLocal } from './dates';
import { dayStatuses } from './dayStatus';
import { createExercise, updateExercise } from './exercises';
import { minutesExercised, weeklyVolume, workoutLog } from './home';
import {
  activeSession,
  addExtraExercise,
  deleteSet,
  discardSession,
  finishSession,
  logSet,
  OPEN_FOR_MS,
  prefillFor,
  removeExtraExercise,
  restoreSession,
  sessionEntries,
  setsFor,
  startOrResume,
  undoDeleteSet,
  updateSetParts,
} from './logging';
import { getEntries } from './plans';
import { estimateSession } from './predictions';
import { DEFAULT_REST, getLoggingPrefs, planChoices, platesFor, platesText, restFor, restLabel, setLoggingPref } from './prefs';
import { resolveDate } from './schedule';
import { saveAsWorkout, startNow } from './startNow';
import { marksBefore, recentPrs, recordSets, setsByMuscle } from './stats';
import { sessionProgress, workoutSummary } from './summary';
import { LB_PER_KG, setUnit } from './units';
import { exerciseId, freshDb, planId } from '../test/helpers';

/** W-31: what came out of using the app like a real person. */

const W = (weightLb: number | null, reps: number | null): SetPart => ({ weightLb, reps, seconds: null });
const TODAY = '2026-11-19'; // a Thursday

async function push(db: WorkoutDB, date: string, extra: { time?: string; today?: string } = {}) {
  const plan = await planId(db, 'Push');
  const id = await startOrResume(db, { date, planId: plan, time: extra.time ?? 'morning', today: extra.today });
  const [bench, incline] = await getEntries(db, plan);
  return { id, plan, bench, incline };
}
const bench = (db: WorkoutDB, id: string, slot: { id: string; exerciseId: string }, n: number, parts: SetPart[]) =>
  logSet(db, { sessionId: id, exerciseId: slot.exerciseId, planExerciseId: slot.id, setNumber: n, parts });

describe('a workout left open', () => {
  it('can still be picked up the next morning, but not for ever', async () => {
    const db = await freshDb();
    const { id } = await push(db, TODAY);
    const started = (await db.sessions.get(id))!.startedAt;
    expect((await activeSession(db, started + 9 * 3600_000))?.id).toBe(id);
    expect(await activeSession(db, started + OPEN_FOR_MS + 1)).toBeNull();
  });

  it('the newest open one counts; finished ones and ones logged later do not', async () => {
    const db = await freshDb();
    const a = await push(db, TODAY);
    await finishSession(db, a.id);
    expect(await activeSession(db)).toBeNull();
    await push(db, addDays(todayLocal(), -1), { today: todayLocal() });
    expect(await activeSession(db)).toBeNull();
    const b = await push(db, '2026-11-20');
    expect((await activeSession(db))?.id).toBe(b.id);
  });
});

describe('discarding a workout started by mistake', () => {
  it('removes it and its sets, leaves other workouts alone, and can be undone', async () => {
    const db = await freshDb();
    const old = await push(db, '2026-11-12');
    await bench(db, old.id, old.bench, 1, [W(135, 8)]);
    const { id, bench: slot } = await push(db, TODAY);
    await bench(db, id, slot, 1, [W(140, 8)]);
    const gone = (await discardSession(db, id))!;
    expect(await db.sessions.get(id)).toBeUndefined();
    expect(await db.setLogs.count()).toBe(1);
    await restoreSession(db, gone);
    expect((await setsFor(db, id, slot.exerciseId, slot.id)).map((l) => l.parts[0].weightLb)).toEqual([140]);
    expect(await discardSession(db, 'nope')).toBeNull();
  });
});

describe('undoing a deleted set', () => {
  it('puts it back in its place with the later sets after it', async () => {
    const db = await freshDb();
    const { id, bench: slot } = await push(db, TODAY);
    for (const n of [1, 2, 3]) await bench(db, id, slot, n, [W(130 + n, 8)]);
    const second = (await setsFor(db, id, slot.exerciseId, slot.id))[1];
    const gone = (await deleteSet(db, second.id))!;
    await undoDeleteSet(db, gone);
    expect((await setsFor(db, id, slot.exerciseId, slot.id)).map((l) => [l.setNumber, l.parts[0].weightLb])).toEqual([[1, 131], [2, 132], [3, 133]]);
    await undoDeleteSet(db, gone); // a second tap changes nothing
    expect(await db.setLogs.count()).toBe(3);
  });

  it('the last set comes back as the last set', async () => {
    const db = await freshDb();
    const { id, bench: slot } = await push(db, TODAY);
    for (const n of [1, 2]) await bench(db, id, slot, n, [W(130 + n, 8)]);
    const last = (await setsFor(db, id, slot.exerciseId, slot.id))[1];
    await undoDeleteSet(db, (await deleteSet(db, last.id))!);
    expect((await setsFor(db, id, slot.exerciseId, slot.id)).map((l) => l.setNumber)).toEqual([1, 2]);
  });
});

describe('typing slips', () => {
  it('refuses numbers nobody lifts, on a new set and on a saved one', async () => {
    const db = await freshDb();
    const { id, bench: slot } = await push(db, TODAY);
    await expect(bench(db, id, slot, 1, [W(99999, 8)])).rejects.toThrow('too high');
    await expect(bench(db, id, slot, 1, [W(135, 8000)])).rejects.toThrow('too many reps');
    const set = await bench(db, id, slot, 1, [W(135, 8)]);
    await expect(updateSetParts(db, set, [W(13500, 8)])).rejects.toThrow('too high');
    expect((await db.setLogs.get(set))!.parts).toEqual([W(135, 8)]);
  });
});

describe('logging a workout after the day', () => {
  it('sits on its own day, keeps the order of its sets and gets an estimated time', async () => {
    const db = await freshDb();
    const { id, bench: slot, incline } = await push(db, '2026-11-17', { today: TODAY });
    const s = (await db.sessions.get(id))!;
    expect(s).toMatchObject({ date: '2026-11-17', loggedLater: true, startedAt: localTimestamp('2026-11-17', 'morning') });
    await bench(db, id, slot, 1, [W(135, 8)]);
    await bench(db, id, slot, 2, [W(135, 7)]);
    await bench(db, id, incline, 1, [W(50, 10)]);
    const at = (await db.setLogs.where('sessionId').equals(id).toArray()).map((l) => l.loggedAt).sort();
    expect(new Set(at).size).toBe(3);
    expect(Math.max(...at)).toBeLessThan(s.startedAt + 60_000);
    const est = await estimateSession(db, id, TODAY);
    expect(est).toBeGreaterThan(60_000);
    await finishSession(db, id, est);
    expect((await dayStatuses(db, ['2026-11-17'], TODAY))['2026-11-17']).toBe('done');
    expect(await minutesExercised(db, TODAY)).toBe(Math.round(est / 60_000));
    expect((await workoutLog(db))[0]).toMatchObject({ loggedLater: true, byHand: false, sets: 3, finished: true });
  });

  it('never counts toward your averages or pace', async () => {
    const db = await freshDb();
    const { id, plan, bench: slot } = await push(db, '2026-11-17', { today: TODAY });
    await bench(db, id, slot, 1, [W(135, 8)]);
    await finishSession(db, id, 40 * 60_000);
    expect(await exerciseAverageMs(db, slot.exerciseId, TODAY)).toBeNull();
    expect((await workoutAverages(db, TODAY)).has(plan)).toBe(false);
  });

  it('is what the next workout pre-fills from', async () => {
    const db = await freshDb();
    const later = await push(db, '2026-11-17', { today: TODAY });
    await bench(db, later.id, later.bench, 1, [W(150, 6)]);
    const now = await push(db, TODAY, { today: TODAY });
    expect((await prefillFor(db, now.id, now.bench.exerciseId, 1))[0]).toMatchObject({ weightLb: 150, reps: 6 });
  });

  it('nothing logged: finishing takes no time', async () => {
    const db = await freshDb();
    const { id } = await push(db, '2026-11-17', { today: TODAY });
    await finishSession(db, id, await estimateSession(db, id, TODAY));
    expect((await db.sessions.get(id))!.timeOverrideMs).toBeUndefined();
  });
});

describe('an exercise added to this workout only', () => {
  it('shows after the plan, takes sets, and leaves the saved workout alone', async () => {
    const db = await freshDb();
    const { id, plan } = await push(db, TODAY);
    const before = (await getEntries(db, plan)).length;
    const curl = await exerciseId(db, 'Hammer curl');
    const plank = await exerciseId(db, 'Plank');
    const a = await addExtraExercise(db, id, curl);
    const b = await addExtraExercise(db, id, plank);
    const s = (await db.sessions.get(id))!;
    const entries = await sessionEntries(db, s);
    expect(entries.slice(-2).map((e) => [e.id, e.exerciseId, e.repMax])).toEqual([[a, curl, 12], [b, plank, 60]]);
    expect(entries.at(-1)!.order).toBeGreaterThan(entries.at(-2)!.order);
    expect((await getEntries(db, plan)).length).toBe(before);
    await logSet(db, { sessionId: id, exerciseId: curl, planExerciseId: a, setNumber: 1, parts: [W(30, 12)] });
    await expect(removeExtraExercise(db, id, a)).rejects.toThrow('Delete its sets first');
    await removeExtraExercise(db, id, b);
    expect((await sessionEntries(db, (await db.sessions.get(id))!)).at(-1)!.id).toBe(a);
  });

  it('comes back from a backup', async () => {
    const db = await freshDb();
    const { id } = await push(db, TODAY);
    const slot = await addExtraExercise(db, id, await exerciseId(db, 'Hammer curl'));
    const file = readBackup(JSON.stringify(await exportData(db)), db.verno).backup;
    const other = await freshDb();
    await restoreBackup(other, file);
    expect((await other.sessions.get(id))!.extraEntries!.map((e) => e.id)).toEqual([slot]);
  });
});

describe('records as they happen', () => {
  it('nothing in a first workout; then only the sets that beat what came before', async () => {
    const db = await freshDb();
    const first = await push(db, '2026-11-12');
    await bench(db, first.id, first.bench, 1, [W(135, 8)]);
    expect(await marksBefore(db, first.id, first.bench.exerciseId)).toBeNull();
    expect(recordSets(null, await setsFor(db, first.id, first.bench.exerciseId, first.bench.id)).size).toBe(0);

    const { id, bench: slot } = await push(db, TODAY);
    const ids: string[] = [];
    for (const [n, w, r] of [[1, 135, 8], [2, 135, 9], [3, 140, 5], [4, 140, 5]]) ids.push(await bench(db, id, slot, n, [W(w, r)]));
    const sets = (await setsFor(db, id, slot.exerciseId, slot.id)).map((l) => ({ ...l, loggedAt: l.setNumber }));
    const rec = recordSets(await marksBefore(db, id, slot.exerciseId), sets);
    expect(ids.map((x) => rec.get(x) ?? [])).toEqual([[], ['e1rm'], ['heaviest'], []]);
  });

  it('the summary lists the same records as Progress, with the last time to compare', async () => {
    const db = await freshDb();
    const first = await push(db, '2026-11-12');
    await bench(db, first.id, first.bench, 1, [W(135, 8)]);
    await finishSession(db, first.id);
    const { id, bench: slot, incline } = await push(db, TODAY);
    await bench(db, id, slot, 1, [W(145, 8)]);
    await bench(db, id, incline, 1, [W(50, 10)]); // first time: a starting mark, not a record
    await finishSession(db, id);
    const sum = (await workoutSummary(db, id))!;
    expect(sum).toMatchObject({ sets: 2, volumeLb: 145 * 8 + 500, workoutsThisWeek: 1, previous: { date: '2026-11-12', volumeLb: 1080, sets: 1 } });
    expect(sum.records.map((r) => `${r.record} ${r.name}`)).toEqual((await recentPrs(db, 9)).map((r) => `${r.record} ${r.name}`));
    expect(sum.exercises.map((e) => e.exercise.name)).toEqual(['Bench press', 'Incline dumbbell press']);
    expect(await workoutSummary(db, 'nope')).toBeNull();
  });

  it('counts target sets done and still to do', async () => {
    const db = await freshDb();
    const { id, plan, bench: slot } = await push(db, TODAY);
    const target = (await getEntries(db, plan)).reduce((n, e) => n + e.targetSets, 0);
    for (let n = 1; n <= slot.targetSets + 2; n++) await bench(db, id, slot, n, [W(135, 8)]); // two extra sets don't stand in for others
    expect(await sessionProgress(db, (await db.sessions.get(id))!)).toEqual({ done: slot.targetSets, target });
  });
});

describe('starting on the spot', () => {
  const at = (h: number) => new Date(2026, 10, 19, h, 5);

  it('a saved workout goes on today at the time of day it is, and starts', async () => {
    const db = await freshDb();
    const plan = await planId(db, 'Push');
    const id = await startNow(db, TODAY, plan, at(17));
    expect(await db.sessions.get(id)).toMatchObject({ planId: plan, date: TODAY, time: 'evening', finishedAt: null });
    expect((await resolveDate(db, TODAY)).workouts).toEqual([{ planId: plan, time: 'evening' }]);
    // Done, then the same again the same evening: a second workout, not the first one reopened.
    await finishSession(db, id);
    const again = await startNow(db, TODAY, plan, at(18));
    expect(again).not.toBe(id);
    expect((await db.sessions.get(again))!.time).toBe('18:05');
  });

  it('one already planned today is started as planned, not added twice', async () => {
    const db = await freshDb();
    const plan = await planId(db, 'Push');
    const { addWorkoutToDate } = await import('./schedule');
    await addWorkoutToDate(db, TODAY, plan, 'night');
    const id = await startNow(db, TODAY, plan, at(9));
    expect((await db.sessions.get(id))!.time).toBe('night');
    expect((await resolveDate(db, TODAY)).workouts).toHaveLength(1);
  });

  it('an empty workout starts with nothing in it', async () => {
    const db = await freshDb();
    const id = await startNow(db, TODAY, null, at(12));
    const s = (await db.sessions.get(id))!;
    expect(s).toMatchObject({ planName: 'New workout', time: 'noon' });
    expect(await sessionEntries(db, s)).toEqual([]);
  });

  it('discarding one started on the spot takes it off the day again, and undo puts both back', async () => {
    const db = await freshDb();
    const plan = await planId(db, 'Push');
    const id = await startNow(db, TODAY, plan, at(17));
    const gone = (await discardSession(db, id))!;
    expect(await resolveDate(db, TODAY)).toMatchObject({ workouts: [], overridden: false });
    await restoreSession(db, gone);
    expect((await resolveDate(db, TODAY)).workouts).toEqual([{ planId: plan, time: 'evening' }]);
    expect((await db.sessions.get(id))?.planId).toBe(plan);

    // Something else put on the day by hand stays.
    const { addWorkoutToDate } = await import('./schedule');
    const pull = await planId(db, 'Pull');
    await addWorkoutToDate(db, TODAY, pull, 'morning');
    await discardSession(db, id);
    expect((await resolveDate(db, TODAY)).workouts).toEqual([{ planId: pull, time: 'morning' }]);

    // A planned workout stays planned when its start was the mistake.
    const planned = await startNow(db, TODAY, pull, at(9));
    await discardSession(db, planned);
    expect((await resolveDate(db, TODAY)).workouts).toEqual([{ planId: pull, time: 'morning' }]);
  });

  it('undo does not put a discarded workout next to the same one started again', async () => {
    const db = await freshDb();
    const { id } = await push(db, TODAY);
    const gone = (await discardSession(db, id))!;
    await push(db, TODAY);
    await expect(restoreSession(db, gone)).rejects.toThrow('started again');
    expect(await db.sessions.count()).toBe(1);
  });

  it('a workout made up as you went can be kept, with the sets you did', async () => {
    const db = await freshDb();
    const id = await startNow(db, TODAY, null, at(12));
    await expect(saveAsWorkout(db, id, 'Hotel')).rejects.toThrow('Add an exercise');
    const row = await exerciseId(db, 'Barbell row');
    const curl = await exerciseId(db, 'Preacher curl');
    const a = await addExtraExercise(db, id, row);
    await addExtraExercise(db, id, curl);
    for (let n = 1; n <= 4; n++) await bench(db, id, { id: a, exerciseId: row }, n, [W(95, 10)]);
    await expect(saveAsWorkout(db, id, '  ')).rejects.toThrow();
    expect(await db.plans.filter((p) => !p.hidden && p.name === 'Hotel').count()).toBe(0);
    const kept = await saveAsWorkout(db, id, ' Hotel ');
    expect(await db.plans.get(kept)).toMatchObject({ name: 'Hotel' });
    expect((await getEntries(db, kept)).map((e) => [e.exerciseId, e.targetSets])).toEqual([[row, 4], [curl, 3]]);
    // The one just done takes the name, and counts as the last time it was done.
    const s = (await db.sessions.get(id))!;
    expect(s.planName).toBe('Hotel');
    expect((await db.plans.get(s.planId!))!.sourcePlanId).toBe(kept);
    expect(await sessionEntries(db, s)).toHaveLength(2);
  });

  it('offers the workouts done most recently first', async () => {
    const db = await freshDb();
    const s = await push(db, '2026-11-12');
    await bench(db, s.id, s.bench, 1, [W(135, 8)]);
    const list = await planChoices(db);
    expect(list[0]).toMatchObject({ plan: { name: 'Push' }, lastDate: '2026-11-12', exercises: 6 });
    const rest = list.slice(1).map((c) => c.plan.name);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));
  });

  it('the part of the day follows the clock', () => {
    expect([6, 10, 11, 14, 15, 19, 20, 23].map((h) => slotNow(at(h)))).toEqual(['morning', 'morning', 'noon', 'noon', 'evening', 'evening', 'night', 'night']);
  });
});

describe('fair numbers', () => {
  it('a new week does not read as 100% down', async () => {
    const db = await freshDb();
    const last = await push(db, '2026-11-09'); // last Monday
    await bench(db, last.id, last.bench, 1, [W(100, 10)]);
    const fri = await push(db, '2026-11-13');
    await bench(db, fri.id, fri.bench, 1, [W(100, 30)]);
    expect(await weeklyVolume(db, '2026-11-16')).toMatchObject({ volumeLb: 0, lastWeekLb: 4000, changePct: null });
    const mon = await push(db, '2026-11-16');
    await bench(db, mon.id, mon.bench, 1, [W(110, 10)]);
    expect(await weeklyVolume(db, '2026-11-16')).toMatchObject({ changePct: 10, upTo: '2026-11-16' });
    expect(await weeklyVolume(db, '2026-11-18')).toMatchObject({ changePct: 10, upTo: '2026-11-17' });
    expect(await weeklyVolume(db, '2026-11-22')).toMatchObject({ changePct: -72, upTo: '2026-11-21' });
  });

  it('sets by muscle, beside the week before', async () => {
    const db = await freshDb();
    const a = await push(db, '2026-11-10');
    await bench(db, a.id, a.bench, 1, [W(100, 10)]);
    const b = await push(db, '2026-11-17');
    await bench(db, b.id, b.bench, 1, [W(100, 10)]);
    await bench(db, b.id, b.incline, 1, [W(50, 10)]);
    const chest = (await db.exercises.get(b.bench.exerciseId))!.muscleGroup;
    expect(await setsByMuscle(db, '2026-11-16', '2026-11-22')).toEqual([{ muscle: chest, sets: 2, before: 1 }]);
  });

  it('a date from another year says so', () => {
    expect(formatDate('2026-11-18', '2026-11-19')).toBe('Wed 18 Nov');
    expect(formatDate('2027-01-01', '2026-12-28')).toBe('Fri 1 Jan');
    expect(formatDate('2025-11-18', '2026-11-19')).toBe('Tue 18 Nov 2025');
  });
});

describe('logging settings', () => {
  it('start with sensible values, keep changes and ignore damaged ones', async () => {
    const db = await freshDb();
    expect(await getLoggingPrefs(db)).toEqual({ restSeconds: DEFAULT_REST, restSound: true, keepAwake: true, barLb: 45 });
    await setLoggingPref(db, 'restSeconds', 0);
    await setLoggingPref(db, 'restSound', false);
    await db.settings.put({ key: 'barLb', value: 'heavy' });
    expect(await getLoggingPrefs(db)).toMatchObject({ restSeconds: 0, restSound: false, barLb: 45 });
  });

  it("an exercise's own rest wins, 0 included; it survives an edit that doesn't mention it", async () => {
    const db = await freshDb();
    const input = { name: 'Heavy thing', muscleGroup: 'Back', equipment: 'Barbell', kind: 'weight' as const };
    const id = await createExercise(db, { ...input, restSeconds: 180, setupNote: '  Hook grip ' });
    expect(await db.exercises.get(id)).toMatchObject({ restSeconds: 180, setupNote: 'Hook grip' });
    await updateExercise(db, id, { ...input, name: 'Heavier thing' });
    expect(await db.exercises.get(id)).toMatchObject({ name: 'Heavier thing', restSeconds: 180, setupNote: 'Hook grip' });
    expect(restFor({ restSeconds: 0 }, { restSeconds: 90 })).toBe(0);
    expect(restFor({ restSeconds: null }, { restSeconds: 90 })).toBe(90);
    expect([0, 45, 60, 90, 180].map(restLabel)).toEqual(['Off', '45 s', '1 min', '1:30', '3 min']);
  });

  it('plates for each side, in pounds and kilograms', () => {
    expect(platesText(135, 45, 'lb')).toBe('Each side: 45');
    expect(platesText(177.5, 45, 'lb')).toBe('Each side: 45 + 10 + 10 (2.5 lb short)');
    expect(platesText(45, 45, 'lb')).toBe('Just the 45 lb bar');
    expect(platesText(40, 45, 'lb')).toBe('');
    expect(platesText(135, 0, 'lb')).toBe('');
    expect(platesText(100 * LB_PER_KG, 45, 'kg')).toBe('Each side: 25 + 15');
    expect(platesFor(415, 45, 'lb')).toEqual({ perSide: [45, 45, 45, 45, 5], leftOver: 0 });
  });
});

describe('spreadsheet export', () => {
  it('one line per set part, in the unit shown, safe to open', async () => {
    const db = await freshDb();
    const { id, bench: slot } = await push(db, TODAY);
    await bench(db, id, slot, 1, [W(135, 5), W(115, 3)]);
    await db.sessions.update(id, { journalNote: 'Good, "solid"\nday' });
    const lines = (await setsCsv(db)).split('\r\n');
    expect(lines[0]).toContain('Weight (lb),Reps');
    expect(lines[1]).toContain(`${TODAY},Push,Bench press,`);
    expect(lines[1]).toContain(',1,1,135,5,');
    expect(lines[2]).toContain(',1,2,115,3,');
    expect(lines[1]).toContain('"Good, ""solid""\nday"');
    await setUnit(db, 'kg');
    expect((await setsCsv(db)).split('\r\n')[1]).toContain(',61.23,5,');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
  });
});
