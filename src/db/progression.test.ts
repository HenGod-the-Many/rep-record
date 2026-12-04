import { describe, expect, it } from 'vitest';
import { adviceDetail, adviceLine, adviseFrom, cardAdviceFor, forecastE1rm, forecastLine, progressionFor } from './progression';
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
    expect(adviceLine(r, 'lb', 'Today')).toBe('Today: try 140 lb');
    expect(adviceLine(r, 'lb', 'Next time')).toBe('Next time: try 140 lb');
    expect(adviceDetail(r, 'lb')).toBe('Ready to add weight: 10, 10, 10 at 135 lb last time. Next: 140 lb.');
    const s = adviseFrom([workout('2026-11-20', [set([w(135, 8)]), set([w(135, 7)]), set([w(135, 6)])])], range, 'lb')!;
    expect(adviceLine(s, 'lb', 'Today')).toBe('Today: 135 lb × 10 on every set');
    expect(adviceDetail(s, 'lb')).toBe('Not yet: 135 lb × 10 on every set, then add weight. Last time 8, 7, 6.');
    expect(adviceLine(adviseFrom([ready(135)], range, 'kg')!, 'kg', 'Today')).toBe('Today: try 62.5 kg');
  });
});

/* ---------- R-06.6 add a set (answer 7) ---------- */

describe('add a set when one step is more than 10% (R-06.6, answer 7)', () => {
  const top = (lb: number, sets: number) => workout('2026-11-20', Array.from({ length: sets }, () => set([w(lb, 10)])));

  it('adds a set at the same weight when 5 lb is over 10% of the weight', () => {
    const a = adviseFrom([top(20, 3)], range, 'lb')!; // 20 → 25 is +25%
    expect(a.status).toBe('ready');
    expect(a.action).toBe('set');
    expect(a.nextLb).toBe(20);
    expect(a.nextSets).toBe(4);
    expect(adviceLine(a, 'lb', 'Today')).toBe('Today: add a set: 4 × 10 at 20 lb');
    expect(adviceDetail(a, 'lb')).toBe('Ready to add a set: 10, 10, 10 at 20 lb last time. Next: 4 × 10 at 20 lb.');
  });

  it('adds weight once 5 sets reached the top', () => {
    const a = adviseFrom([top(20, 5)], range, 'lb')!;
    expect(a.action).toBe('weight');
    expect(a.nextLb).toBe(25);
  });

  it('adds weight when the step is 10% or less (50 → 55 lb is exactly 10%)', () => {
    expect(adviseFrom([top(50, 3)], range, 'lb')!.action).toBe('weight');
    expect(adviseFrom([top(45, 3)], range, 'lb')!.action).toBe('set'); // 45 → 50 is 11%
  });

  it('a not-yet keeps the sets', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(20, 10)]), set([w(20, 9)]), set([w(20, 8)])])], range, 'lb')!;
    expect(a.status).toBe('notYet');
    expect(a.action).toBe('weight');
    expect(a.nextSets).toBe(3);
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

  it('the card shows today’s aim from last time, then next time’s advice once today’s target sets are logged (R-06.8, answer 8)', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    const push = await planId(db, 'Push');
    const slot = (await getEntries(db, push)).find((e) => e.exerciseId === bench)!;
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMin)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });

    const before = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(before?.when).toBe('Today');
    expect(before?.advice.status).toBe('notYet');
    expect(before?.advice.workingLb).toBe(135);

    // Fewer than the target sets logged today: still today's aim.
    for (let i = 1; i < slot.targetSets; i++) await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    expect((await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb'))?.when).toBe('Today');

    // The last target set: it changes by itself to next time's advice, from today's sets.
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: slot.targetSets, parts: [w(135, slot.repMax)] });
    const after = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(after?.when).toBe('Next time');
    expect(after?.advice.status).toBe('ready');
    expect(after?.advice.nextLb).toBe(140);
  });

  it('the card does not switch early for lighter warm-up sets, and waits for an added set', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    const push = await planId(db, 'Push');
    const slot = { targetSets: 3, repMin: 8, repMax: 10 };
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= 3; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: null, setNumber: i, parts: [w(20, 10)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    const aim = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(aim?.advice.action).toBe('set');
    expect(aim?.advice.nextSets).toBe(4);

    // A light warm-up set and three working sets: three at the working weight, but the aim is four.
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(10, 10)] });
    for (let i = 2; i <= 4; i++) await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: i, parts: [w(20, 10)] });
    expect((await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb'))?.when).toBe('Today');

    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: 5, parts: [w(20, 10)] });
    const after = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(after?.when).toBe('Next time');
    expect(after?.advice.nextSets).toBe(5);
  });

  it('a finished workout joins the forecast with no other step (R-06.8)', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    const push = await planId(db, 'Push');
    for (const [date, lb] of [['2026-11-06', 200], ['2026-11-13', 205]] as const) {
      const s = await startOrResume(db, { date, planId: push, time: 'morning' });
      await logSet(db, { sessionId: s, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(lb, 1)] });
      await finishSession(db, s);
    }
    expect((await progressionFor(db, bench, { today: '2026-11-20', unit: 'lb' })).forecast).toBeNull();
    const third = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    await logSet(db, { sessionId: third, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(210, 1)] });
    expect((await progressionFor(db, bench, { today: '2026-11-20', unit: 'lb' })).forecast).toBeNull(); // still in progress today
    await finishSession(db, third);
    const f = (await progressionFor(db, bench, { today: '2026-11-20', unit: 'lb' })).forecast!;
    expect(f.workouts).toBe(3);
    expect(f.nowLb).toBeCloseTo(210, 6);
  });

  it('gives nothing on the card for a non-weight exercise', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const s = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    const plank = (await db.exercises.filter((e) => e.kind === 'timed').first())!;
    expect(await cardAdviceFor(db, s, plank.id, { targetSets: 3, repMin: 30, repMax: 60 }, '2026-11-27', 'lb')).toBeNull();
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
