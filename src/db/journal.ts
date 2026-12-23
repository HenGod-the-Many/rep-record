import type { DayKind, DayNote, WorkoutDB } from './db';
import { ValidationError } from './errors';

/** Journal (W-09): a free-text note on each workout, and a day note with three 1–5 ratings. */

export type Rating = 'energy' | 'sleep' | 'soreness';
export const RATINGS: Rating[] = ['energy', 'sleep', 'soreness'];

export async function setSessionNote(db: WorkoutDB, sessionId: string, text: string): Promise<void> {
  const n = await db.sessions.update(sessionId, { journalNote: text });
  if (n === 0 && !(await db.sessions.get(sessionId))) throw new ValidationError('That workout no longer exists.');
}

export function emptyDayNote(date: string): DayNote {
  return { date, energy: null, sleep: null, soreness: null, note: '' };
}

export async function getDayNote(db: WorkoutDB, date: string): Promise<DayNote> {
  return (await db.dayNotes.get(date)) ?? emptyDayNote(date);
}

const isEmpty = (d: DayNote) => d.energy === null && d.sleep === null && d.soreness === null && d.note.trim() === '' && !d.dayKind;

/**
 * Change part of a day's note. A note left with nothing in it is removed, so
 * the calendar only marks days that really have one.
 */
export async function saveDayNote(db: WorkoutDB, date: string, patch: Partial<Omit<DayNote, 'date'>>): Promise<void> {
  for (const r of RATINGS) {
    const v = patch[r];
    if (v !== undefined && v !== null && !(Number.isInteger(v) && v >= 1 && v <= 5)) {
      throw new ValidationError('Ratings go from 1 to 5.');
    }
  }
  if (patch.dayKind !== undefined && patch.dayKind !== null && patch.dayKind !== 'sick' && patch.dayKind !== 'rest') {
    throw new ValidationError('A day is marked sick or resting.');
  }
  await db.transaction('rw', db.dayNotes, async () => {
    const next = { ...(await getDayNote(db, date)), ...patch, date };
    if (isEmpty(next)) await db.dayNotes.delete(date);
    else await db.dayNotes.put(next);
  });
}

/**
 * One tap on a rating number, read and written in one transaction so two quick
 * taps on the same number set it and then clear it.
 */
export async function tapDayRating(db: WorkoutDB, date: string, rating: Rating, n: number): Promise<void> {
  await db.transaction('rw', db.dayNotes, async () => {
    const current = (await getDayNote(db, date))[rating];
    await saveDayNote(db, date, { [rating]: nextRating(current, n) });
  });
}

/** Tapping the chosen number again clears it. */
export function nextRating(current: number | null, tapped: number): number | null {
  return current === tapped ? null : tapped;
}

/** Of the given dates, those with a day note or a workout note. */
export async function datesWithNotes(db: WorkoutDB, dates: string[]): Promise<Set<string>> {
  if (dates.length === 0) return new Set();
  const out = new Set<string>();
  // A sick or resting mark alone isn't a note (W-30): the calendar shows the mark itself.
  for (const d of await db.dayNotes.where('date').anyOf(dates).toArray()) if (!isEmpty({ ...d, dayKind: null })) out.add(d.date);
  for (const s of await db.sessions.where('date').anyOf(dates).toArray()) {
    if (s.journalNote.trim()) out.add(s.date);
  }
  return out;
}

/** Mark a date sick or resting, or clear the mark with null (W-30, R-20.1). Kept on the day note. */
export async function setDayKind(db: WorkoutDB, date: string, kind: DayKind | null): Promise<void> {
  await saveDayNote(db, date, { dayKind: kind });
}

/** The marks on the given dates (W-30). Dates without a mark are left out. */
export async function dayKinds(db: WorkoutDB, dates: string[]): Promise<Map<string, DayKind>> {
  const out = new Map<string, DayKind>();
  if (dates.length === 0) return out;
  for (const d of await db.dayNotes.where('date').anyOf(dates).toArray()) if (d.dayKind) out.set(d.date, d.dayKind);
  return out;
}

/** The marks on every date from `from` to `to`, both included (W-30). */
export async function dayKindsBetween(db: WorkoutDB, from: string, to: string): Promise<Map<string, DayKind>> {
  const out = new Map<string, DayKind>();
  for (const d of await db.dayNotes.where('date').between(from, to, true, true).toArray()) if (d.dayKind) out.set(d.date, d.dayKind);
  return out;
}
