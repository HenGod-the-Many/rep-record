import { describe, expect, it } from 'vitest';
import { dayStatuses } from './dayStatus';
import { planAdherence, weekStreak } from './home';
import { datesWithNotes, dayKinds, getDayNote, saveDayNote, setDayKind } from './journal';
import { finishSession, logSet, startOrResume } from './logging';
import { addWorkoutToDate } from './schedule';
import { recoveryFor, recoveryTips, type RecoveryInputs } from './recovery';
import { saveEntry } from './body';
import { setUnit } from './units';
import { exportData, readBackup, restoreBackup } from './backup';
import type { SetPart, WorkoutDB } from './db';
import { exerciseId, freshDb, planId } from '../test/helpers';

/** W-30: sick and rest days (R-20.1 to R-20.6). */

// Thursday 2026-11-19; with the default Monday start this week is 16th to 22nd.
const TODAY = '2026-11-19';
const w = (weightLb: number, reps: number): SetPart => ({ weightLb, reps, seconds: null });

async function workout(db: WorkoutDB, date: string, sets: { difficulty?: number; toFailure?: boolean }[] = [{}], finish = true) {
  const s = await startOrResume(db, { date, planId: await planId(db, 'Push'), time: 'morning', plannedTimes: ['morning'] });
  const bench = await exerciseId(db, 'Bench press');
  let n = 0;
  for (const x of sets) await logSet(db, { sessionId: s, exerciseId: bench, planExerciseId: null, setNumber: ++n, parts: [w(135, 5)], ...x });
  if (finish) await finishSession(db, s);
  return s;
}

describe('marking a day (R-20.1)', () => {
  it('sets, replaces and clears one mark per date, past or future', async () => {
    const db = await freshDb();
    await setDayKind(db, '2026-12-01', 'rest'); // future
    await setDayKind(db, '2026-11-10', 'sick'); // past
    expect(await dayKinds(db, ['2026-12-01', '2026-11-10', '2026-11-11'])).toEqual(new Map([['2026-12-01', 'rest'], ['2026-11-10', 'sick']]));
    await setDayKind(db, '2026-12-01', 'sick');
    expect((await getDayNote(db, '2026-12-01')).dayKind).toBe('sick');
    expect(await datesWithNotes(db, ['2026-12-01'])).toEqual(new Set()); // a mark alone is not a note
    await setDayKind(db, '2026-12-01', null);
    expect(await db.dayNotes.get('2026-12-01')).toBeUndefined(); // nothing else on it: the note goes
  });

  it('clearing the mark keeps the rest of the day note; a bad value is refused', async () => {
    const db = await freshDb();
    await saveDayNote(db, TODAY, { sleep: 2, note: 'flu' });
    await setDayKind(db, TODAY, 'sick');
    await setDayKind(db, TODAY, null);
    expect(await getDayNote(db, TODAY)).toMatchObject({ sleep: 2, note: 'flu', dayKind: null });
    await expect(setDayKind(db, TODAY, 'lazy' as never)).rejects.toThrow('sick or resting');
  });
});

describe('calendar (R-20.2)', () => {
  it('a marked day shows sick or resting instead of missed or planned; a finished workout still shows done', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    for (const d of ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-20']) await addWorkoutToDate(db, d, push);
    await setDayKind(db, '2026-11-16', 'sick'); // past, would be missed
    await setDayKind(db, '2026-11-20', 'rest'); // future, would be planned
    await setDayKind(db, '2026-11-17', 'sick');
    await workout(db, '2026-11-17'); // trained anyway
    await setDayKind(db, '2026-11-22', 'rest'); // nothing planned
    expect(await dayStatuses(db, ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-20', '2026-11-22'], TODAY)).toEqual({
      '2026-11-16': 'sick',
      '2026-11-17': 'done',
      '2026-11-18': 'missed',
      '2026-11-20': 'resting',
      '2026-11-22': 'resting',
    });
  });

  it('marking moves nothing: the planned workouts stay on their dates', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await addWorkoutToDate(db, '2026-11-20', push);
    await addWorkoutToDate(db, '2026-11-21', push);
    const before = await db.dateOverrides.toArray();
    await setDayKind(db, '2026-11-20', 'sick');
    expect(await db.dateOverrides.toArray()).toEqual(before);
  });
});

describe('adherence (R-20.3, R-20.4)', () => {
  async function fourWorkoutWeek() {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    for (const d of ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-20']) await addWorkoutToDate(db, d, push);
    await workout(db, '2026-11-16');
    return db;
  }

  it('a sick day\'s planned workout leaves adherence', async () => {
    const db = await fourWorkoutWeek();
    await setDayKind(db, '2026-11-17', 'sick');
    expect(await planAdherence(db, TODAY)).toEqual({ done: 1, scheduled: 3 });
  });

  it('a resting day\'s planned workout still counts', async () => {
    const db = await fourWorkoutWeek();
    await setDayKind(db, '2026-11-17', 'rest');
    expect(await planAdherence(db, TODAY)).toEqual({ done: 1, scheduled: 4 });
  });

  it('a sick day with a workout finished anyway counts as usual', async () => {
    const db = await fourWorkoutWeek();
    await setDayKind(db, '2026-11-16', 'sick');
    expect(await planAdherence(db, TODAY)).toEqual({ done: 1, scheduled: 4 });
  });

  it('a week of nothing but sick days gives no figure', async () => {
    const db = await freshDb();
    await addWorkoutToDate(db, '2026-11-17', await planId(db, 'Push'));
    await setDayKind(db, '2026-11-17', 'sick');
    expect(await planAdherence(db, TODAY)).toBeNull();
  });
});

describe('week streak (R-20.3, R-20.4)', () => {
  it('a sick-only week between two active weeks keeps the streak alive without adding to it', async () => {
    const db = await freshDb();
    await workout(db, '2026-11-17'); // this week
    await setDayKind(db, '2026-11-11', 'sick'); // last week: sick, nothing done
    await workout(db, '2026-11-04'); // the week before
    expect(await weekStreak(db, TODAY)).toBe(2);
  });

  it('a resting-only week breaks it', async () => {
    const db = await freshDb();
    await workout(db, '2026-11-17');
    await setDayKind(db, '2026-11-11', 'rest');
    await workout(db, '2026-11-04');
    expect(await weekStreak(db, TODAY)).toBe(1);
  });

  it('a week with a sick day and a finished workout counts once', async () => {
    const db = await freshDb();
    await workout(db, '2026-11-17');
    await setDayKind(db, '2026-11-18', 'sick');
    expect(await weekStreak(db, TODAY)).toBe(1);
  });

  it('sick this week (not over) and last week active: the streak holds', async () => {
    const db = await freshDb();
    await setDayKind(db, '2026-11-17', 'sick');
    await workout(db, '2026-11-10');
    await workout(db, '2026-11-03');
    expect(await weekStreak(db, TODAY)).toBe(2);
  });

  it('a sick day marked in the future does nothing yet', async () => {
    const db = await freshDb();
    await workout(db, '2026-11-17');
    await setDayKind(db, '2026-11-25', 'sick'); // next week
    await setDayKind(db, '2026-11-11', 'sick');
    expect(await weekStreak(db, TODAY)).toBe(1);
  });
});

describe('recovery suggestions (R-20.5)', () => {
  const base: RecoveryInputs = { sleep: null, energy: null, soreness: null, daysInARow: 0, hardSets: 0, bodyweightLb: null, unit: 'lb' };

  it('a quiet day gets the two first basics', () => {
    expect(recoveryTips(base)).toEqual(['Protein spread through the day: about 0.7 g per lb of bodyweight.', 'Drink water through the day.']);
  });

  it('protein in grams from the bodyweight, in lb or kg', () => {
    expect(recoveryTips({ ...base, bodyweightLb: 185 })[0]).toBe('Protein spread through the day: about 0.7 g per lb of bodyweight (about 130 g).');
    expect(recoveryTips({ ...base, bodyweightLb: 185, unit: 'kg' })[0]).toBe('Protein spread through the day: about 1.6 g per kg of bodyweight (about 135 g).');
  });

  it('each rule at its line and not below it', () => {
    expect(recoveryTips({ ...base, sleep: 2 })[0]).toMatch(/^Short on sleep/);
    expect(recoveryTips({ ...base, sleep: 3 })[0]).toMatch(/^Protein/);
    expect(recoveryTips({ ...base, soreness: 4 })[0]).toMatch(/^Sore:/);
    expect(recoveryTips({ ...base, soreness: 3 })[0]).toMatch(/^Protein/);
    expect(recoveryTips({ ...base, daysInARow: 3 })[0]).toBe('3 days in a row trained: a full day off now lets you come back stronger.');
    expect(recoveryTips({ ...base, daysInARow: 2 })[0]).toMatch(/^Protein/);
    expect(recoveryTips({ ...base, hardSets: 15 })[0]).toBe('15 hard sets this week: today is when that work turns into strength. Keep it easy.');
    expect(recoveryTips({ ...base, hardSets: 14 })[0]).toMatch(/^Protein/);
    expect(recoveryTips({ ...base, energy: 1 })[0]).toMatch(/^Low energy/);
    expect(recoveryTips({ ...base, energy: 3 })[0]).toMatch(/^Protein/);
  });

  it('one rule plus one basic; all five rules give the first four, in order', () => {
    expect(recoveryTips({ ...base, sleep: 1 })).toHaveLength(2);
    const all = recoveryTips({ ...base, sleep: 1, soreness: 5, daysInARow: 4, hardSets: 20, energy: 1 });
    expect(all.map((t) => t.split(':')[0])).toEqual(['Short on sleep', 'Sore', '4 days in a row trained', '20 hard sets this week']);
  });

  it('reads the day note, days in a row and hard sets from the data', async () => {
    const db = await freshDb();
    await workout(db, '2026-11-18', Array.from({ length: 8 }, () => ({ difficulty: 9 })));
    await workout(db, '2026-11-17', [{ toFailure: true }, { difficulty: 8 }, ...Array.from({ length: 6 }, () => ({ difficulty: 10 }))]);
    await workout(db, '2026-11-16');
    await workout(db, '2026-11-11', [{ difficulty: 10 }]); // 8 days before: outside the 7
    await workout(db, '2026-11-15', [{ difficulty: 9 }], false); // never finished: not counted
    await saveEntry(db, 'bodyweight', '2026-11-01', 200);
    await saveDayNote(db, TODAY, { soreness: 5 });
    await setDayKind(db, TODAY, 'rest');
    expect(await recoveryFor(db, TODAY)).toEqual([
      'Sore: 10–20 minutes of easy walking or mobility eases it better than sitting still.',
      '3 days in a row trained: a full day off now lets you come back stronger.',
      '15 hard sets this week: today is when that work turns into strength. Keep it easy.',
    ]);
    await setUnit(db, 'kg');
    await db.dayNotes.update(TODAY, { soreness: null });
    await db.setLogs.clear();
    await db.sessions.clear();
    expect(await recoveryFor(db, TODAY)).toEqual(['Protein spread through the day: about 1.6 g per kg of bodyweight (about 145 g).', 'Drink water through the day.']);
  });
});

describe('backups (R-20.6)', () => {
  it('the marks go out and come back', async () => {
    const db = await freshDb();
    await setDayKind(db, '2026-11-10', 'sick');
    await setDayKind(db, '2026-12-01', 'rest');
    const file = JSON.stringify(await exportData(db));
    const other = await freshDb({ seed: false });
    await restoreBackup(other, readBackup(file, other.verno).backup);
    expect(await dayKinds(other, ['2026-11-10', '2026-12-01'])).toEqual(new Map([['2026-11-10', 'sick'], ['2026-12-01', 'rest']]));
  });
});
