import { describe, expect, it } from 'vitest';
import { adviceDetail, adviceLine, adviseFrom, forecastE1rm, forecastLine, progressionFor } from './progression';
import type { HistorySession } from './history';
import { finishSession, logSet, startOrResume } from './logging';
import { getEntries } from './plans';
import { LB_PER_KG } from './units';
import type { SetLog, SetPart } from './db';
import { exerciseId, freshDb, planId } from '../test/helpers';

/* ---------- helpers for pure tests ---------- */

const w = (weightLb: number, reps: number): SetPart => ({ weightLb, reps, seconds: null });
let n = 0;
function set(parts: SetPart[], extra: Partial<SetLog> = {}): SetLog {
  n++;
  return { id: `l${n}`, sessionId: 's', exerciseId: 'x', planExerciseId: null, setNumber: n, parts, difficulty: null, toFailure: false, note: '', loggedAt: n, ...extra };
}
function workout(date: string, sets: SetLog[]): HistorySession {
  return { session: { id: `s-${date}`, date, time: 'morning', planName: 'Push', startedAt: 1, journalNote: '' }, sets: sets.map((s, i) => ({ ...s, setNumber: i + 1 })) };
}
const range = { targetSets: 3, repMin: 8, repMax: 10 };

/* ---------- R-06.5 ready to add weight ---------- */

describe('ready to add weight (R-06.5)', () => {
  it('is ready when every target set at the working weight reached the top of the range; lighter warm-up sets are ignored', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(95, 10)]), set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)])])], range, 'lb');
    expect(a?.status).toBe('ready');
    expect(a?.workingLb).toBe(135);
    expect(a?.nextLb).toBe(140);
    expect(a?.reps).toEqual([10, 10, 10]);
  });

  it('is not yet when one set falls short, and keeps the weight', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 9)])])], range, 'lb');
    expect(a?.status).toBe('notYet');
    expect(a?.nextLb).toBe(135);
    expect(a?.reps).toEqual([10, 10, 9]);
  });

  it('is not yet when a set at the working weight was taken to failure', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)], { toFailure: true })])], range, 'lb');
    expect(a?.status).toBe('notYet');
  });

  it('is not yet when a set at the working weight was rated 10; a missing rating counts as fine', () => {
    const ten = adviseFrom([workout('2026-11-20', [set([w(135, 10)], { difficulty: 8 }), set([w(135, 10)]), set([w(135, 10)], { difficulty: 10 })])], range, 'lb');
    expect(ten?.status).toBe('notYet');
    const nine = adviseFrom([workout('2026-11-20', [set([w(135, 10)], { difficulty: 9 }), set([w(135, 10)]), set([w(135, 10)])])], range, 'lb');
    expect(nine?.status).toBe('ready');
  });

  it('counts a drop set by its first part', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10), w(95, 4)])])], range, 'lb');
    expect(a?.status).toBe('ready');
    expect(a?.workingLb).toBe(135);
  });

  it('is ready with extra sets when at least the target sets reached the top', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)]), set([w(135, 7)])])], range, 'lb');
    expect(a?.status).toBe('ready');
  });

  it('uses only the latest workout', () => {
    const latest = workout('2026-11-27', [set([w(140, 8)]), set([w(140, 7)]), set([w(140, 6)])]);
    const older = workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)])]);
    const a = adviseFrom([latest, older], range, 'lb');
    expect(a?.status).toBe('notYet');
    expect(a?.workingLb).toBe(140);
    expect(a?.date).toBe('2026-11-27');
  });

  it('gives nothing with no history, no range, or no weighted set', () => {
    expect(adviseFrom([], range, 'lb')).toBeNull();
    expect(adviseFrom([workout('2026-11-20', [set([w(135, 10)])])], null, 'lb')).toBeNull();
    expect(adviseFrom([workout('2026-11-20', [set([{ weightLb: null, reps: 10, seconds: null }])])], range, 'lb')).toBeNull();
  });
});

/* ---------- R-06.6 next weight ---------- */

describe('next weight (R-06.6)', () => {
  const ready = (lb: number) => workout('2026-11-20', [set([w(lb, 10)]), set([w(lb, 10)]), set([w(lb, 10)])]);

  it('adds 5 lb, landing on the 5 lb grid', () => {
    expect(adviseFrom([ready(135)], range, 'lb')?.nextLb).toBe(140);
    expect(adviseFrom([ready(137.5)], range, 'lb')?.nextLb).toBe(140);
  });

  it('adds 2.5 kg in kg mode, landing on the 2.5 kg grid; the stored working weight is unchanged', () => {
    const a = adviseFrom([ready(135)], range, 'kg'); // 135 lb = 61.23 kg
    expect(a?.workingLb).toBe(135);
    expect(a?.nextLb).toBeCloseTo(62.5 * LB_PER_KG, 6);
    const b = adviseFrom([ready(60 * LB_PER_KG)], range, 'kg');
    expect(b?.nextLb).toBeCloseTo(62.5 * LB_PER_KG, 6);
  });

  it('words it for the card and the History panel', () => {
    const r = adviseFrom([ready(135)], range, 'lb')!;
    expect(adviceLine(r, 'lb')).toBe('Ready: try 140 lb');
    expect(adviceDetail(r, 'lb')).toBe('Ready to add weight: 10, 10, 10 at 135 lb last time. Next: 140 lb.');
    const s = adviseFrom([workout('2026-11-20', [set([w(135, 8)]), set([w(135, 7)]), set([w(135, 6)])])], range, 'lb')!;
    expect(adviceLine(s, 'lb')).toBe('Next: 135 lb × 10 on every set');
    expect(adviceDetail(s, 'lb')).toBe('Not yet: 135 lb × 10 on every set, then add weight. Last time 8, 7, 6.');
    expect(adviceLine(adviseFrom([ready(135)], range, 'kg')!, 'kg')).toBe('Ready: try 62.5 kg');
  });
});

/* ---------- R-06.7 forecast ---------- */

describe('estimated 1-rep max forecast (R-06.7)', () => {
  const single = (date: string, lb: number) => workout(date, [set([w(lb, 1)])]);

  it('fits a straight line and projects 4 weeks ahead (rising)', () => {
    const h = [single('2026-11-22', 215), single('2026-11-15', 210), single('2026-11-08', 205), single('2026-11-01', 200)];
    const f = forecastE1rm(h, '2026-11-22')!;
    expect(f.nowLb).toBeCloseTo(215, 6);
    expect(f.perWeekLb).toBeCloseTo(5, 6);
    expect(f.in4WeeksLb).toBeCloseTo(235, 6);
    expect(f.workouts).toBe(4);
    expect(forecastLine(f, 'lb')).toBe('Estimated 1-rep max now about 215 lb; in 4 weeks about 235 lb (+5 lb a week)');
  });

  it('shows a flat and a falling trend as they are', () => {
    const flat = forecastE1rm([single('2026-11-15', 200), single('2026-11-08', 200), single('2026-11-01', 200)], '2026-11-15')!;
    expect(flat.perWeekLb).toBeCloseTo(0, 6);
    expect(forecastLine(flat, 'lb')).toBe('Estimated 1-rep max now about 200 lb; in 4 weeks about 200 lb (0 lb a week)');
    const falling = forecastE1rm([single('2026-11-15', 205), single('2026-11-08', 210), single('2026-11-01', 215)], '2026-11-15')!;
    expect(falling.perWeekLb).toBeCloseTo(-5, 6);
    expect(forecastLine(falling, 'lb')).toBe('Estimated 1-rep max now about 205 lb; in 4 weeks about 185 lb (−5 lb a week)');
  });

  it('uses each workout’s best estimate (Epley, 12-rep cap)', () => {
    const best = workout('2026-11-15', [set([w(200, 1)]), set([w(180, 5)]), set([w(150, 15)])]); // 180 × 5 = 210
    const f = forecastE1rm([best, single('2026-11-08', 210), single('2026-11-01', 210)], '2026-11-15')!;
    expect(f.nowLb).toBeCloseTo(210, 6);
  });

  it('needs 3 workouts over at least 14 days, within the last 8 weeks', () => {
    expect(forecastE1rm([single('2026-11-15', 200), single('2026-11-01', 190)], '2026-11-15')).toBeNull();
    expect(forecastE1rm([single('2026-11-11', 200), single('2026-11-06', 195), single('2026-11-01', 190)], '2026-11-11')).toBeNull();
    // The one 9 weeks back is left out, leaving two.
    expect(forecastE1rm([single('2026-11-29', 200), single('2026-11-15', 195), single('2026-09-27', 150)], '2026-11-29')).toBeNull();
    expect(forecastLine(null, 'lb')).toBe('Not enough workouts yet for a forecast (3 over 2 weeks)');
  });

  it('follows the kg setting', () => {
    const k = (kg: number) => kg * LB_PER_KG;
    const f = forecastE1rm([single('2026-11-15', k(100)), single('2026-11-08', k(98)), single('2026-11-01', k(96))], '2026-11-15')!;
    expect(forecastLine(f, 'kg')).toBe('Estimated 1-rep max now about 100 kg; in 4 weeks about 108 kg (+2 kg a week)');
  });
});

/* ---------- loading from the database ---------- */

describe('progressionFor (database)', () => {
  it('leaves out the workout being logged, and takes the range from the given slot', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    const push = await planId(db, 'Push');
    const slot = (await getEntries(db, push)).find((e) => e.exerciseId === bench)!;
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: 1, parts: [w(140, 3)] });

    const p = await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb', excludeSessionId: now, range: slot });
    expect(p.advice?.status).toBe('ready');
    expect(p.advice?.workingLb).toBe(135);
    expect(p.advice?.nextLb).toBe(140);
  });

  it('on History, leaves out a workout still in progress today and takes the range from the slot last logged in', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    const push = await planId(db, 'Push');
    const slot = (await getEntries(db, push)).find((e) => e.exerciseId === bench)!;
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMin - 1)] });
    await finishSession(db, first);
    const open = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    await logSet(db, { sessionId: open, exerciseId: bench, planExerciseId: slot.id, setNumber: 1, parts: [w(200, 1)] });

    const p = await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb' });
    expect(p.advice?.status).toBe('notYet');
    expect(p.advice?.workingLb).toBe(135);
    expect(p.advice?.repMax).toBe(slot.repMax);
  });

  it('gives only the forecast when the sets were not logged in a plan slot, and nothing for non-weight exercises', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    const push = await planId(db, 'Push');
    const s = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    await logSet(db, { sessionId: s, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(135, 10)] });
    await finishSession(db, s);
    const p = await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb' });
    expect(p.advice).toBeNull();
    expect(p.forecast).toBeNull();

    const plank = (await db.exercises.filter((e) => e.kind === 'timed').first())!;
    const q = await progressionFor(db, plank.id, { today: '2026-11-27', unit: 'lb' });
    expect(q).toEqual({ advice: null, forecast: null });
  });
});
