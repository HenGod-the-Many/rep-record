import type { WorkoutDB } from './db';
import { addDays } from './dates';
import { bodyweightOn } from './body';
import { getDayNote } from './journal';
import { getUnit, LB_PER_KG, type Unit } from './units';

/**
 * Recovery suggestions for a day Taylor chose to rest (W-30, R-20.5). Fixed
 * rules from the 7 days before, that day's note and the latest bodyweight;
 * the thresholds are in the W-30 spec. Sick days get none: that is decided by
 * the screen, which shows this only on a resting day.
 */

export const MAX_TIPS = 4;
export const MIN_TIPS = 2;
/** Hard sets (effort 9 or more, or to failure) in 7 days that call for an easy day. */
export const HARD_SET_LINE = 15;
/** Training days in a row, up to yesterday, that call for a full day off. */
export const STREAK_LINE = 3;

export interface RecoveryInputs {
  sleep: number | null;
  energy: number | null;
  soreness: number | null;
  /** Days in a row with a finished workout, ending the day before. */
  daysInARow: number;
  /** Lifting sets in the 7 days before with effort 9 or more, or to failure. */
  hardSets: number;
  /** Latest bodyweight on or before the day, in pounds. */
  bodyweightLb: number | null;
  unit: Unit;
}

const round5 = (n: number) => Math.round(n / 5) * 5;

/** The suggestions, in order, at most 4 and at least 2. */
export function recoveryTips(i: RecoveryInputs): string[] {
  const out: string[] = [];
  if (i.sleep !== null && i.sleep <= 2) out.push('Short on sleep: aim for 7–9 hours tonight.');
  if (i.soreness !== null && i.soreness >= 4) out.push('Sore: 10–20 minutes of easy walking or mobility eases it better than sitting still.');
  if (i.daysInARow >= STREAK_LINE) out.push(`${i.daysInARow} days in a row trained: a full day off now lets you come back stronger.`);
  if (i.hardSets >= HARD_SET_LINE) out.push(`${i.hardSets} hard sets this week: today is when that work turns into strength. Keep it easy.`);
  if (i.energy !== null && i.energy <= 2) out.push('Low energy: keep today fully off, and eat normally.');

  const protein =
    i.unit === 'kg'
      ? `Protein spread through the day: about 1.6 g per kg of bodyweight${i.bodyweightLb !== null ? ` (about ${round5((i.bodyweightLb / LB_PER_KG) * 1.6)} g)` : ''}.`
      : `Protein spread through the day: about 0.7 g per lb of bodyweight${i.bodyweightLb !== null ? ` (about ${round5(i.bodyweightLb * 0.7)} g)` : ''}.`;
  const basics = [protein, 'Drink water through the day.', 'A 20–30 minute easy walk keeps you loose without adding fatigue.'];
  for (const b of basics) if (out.length < MIN_TIPS) out.push(b);
  return out.slice(0, MAX_TIPS);
}

/** Gather the inputs for a date from the phone's data. */
export async function recoveryInputs(db: WorkoutDB, date: string): Promise<RecoveryInputs> {
  const note = await getDayNote(db, date);
  const from = addDays(date, -60);
  const sessions = (await db.sessions.where('date').between(from, addDays(date, -1), true, true).toArray()).filter((s) => s.finishedAt !== null);
  const trained = new Set(sessions.map((s) => s.date));
  let daysInARow = 0;
  while (trained.has(addDays(date, -(daysInARow + 1)))) daysInARow++;

  const week = sessions.filter((s) => s.date >= addDays(date, -7));
  const kinds = new Map((await db.exercises.toArray()).map((e) => [e.id, e.kind]));
  const logs = week.length ? await db.setLogs.where('sessionId').anyOf(week.map((s) => s.id)).toArray() : [];
  const hardSets = logs.filter((l) => kinds.get(l.exerciseId) !== 'activity' && (l.toFailure || (l.difficulty ?? 0) >= 9)).length;

  return {
    sleep: note.sleep,
    energy: note.energy,
    soreness: note.soreness,
    daysInARow,
    hardSets,
    bodyweightLb: await bodyweightOn(db, date),
    unit: await getUnit(db),
  };
}

export async function recoveryFor(db: WorkoutDB, date: string): Promise<string[]> {
  return recoveryTips(await recoveryInputs(db, date));
}
