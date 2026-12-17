import type { WorkoutDB } from './db';
import { dayKinds } from './journal';
import { loadCalendar, resolveFrom } from './schedule';

/**
 * How a calendar day looks (W-20, R-16.7):
 * - done: at least one workout finished that day
 * - planned: workouts planned, today or later, none finished yet
 * - missed: workouts planned on a past day and none finished
 * - rest: a planned rest day (a program's rest day, or a day cleared by hand)
 * - none: nothing scheduled
 * - sick, resting: marked by Taylor (W-30, R-20.2); a finished workout still makes the day done
 */
export type DayStatus = 'done' | 'planned' | 'missed' | 'rest' | 'none' | 'sick' | 'resting';

export async function dayStatuses(db: WorkoutDB, dates: string[], today: string): Promise<Record<string, DayStatus>> {
  if (dates.length === 0) return {};
  const sorted = [...dates].sort();
  const cal = await loadCalendar(db);
  const finished = new Set(
    (await db.sessions.where('date').between(sorted[0], sorted[sorted.length - 1], true, true).toArray())
      .filter((s) => s.finishedAt !== null)
      .map((s) => s.date),
  );
  const marks = await dayKinds(db, dates);
  const out: Record<string, DayStatus> = {};
  for (const date of dates) {
    const day = resolveFrom(cal, date);
    const mark = marks.get(date);
    if (finished.has(date)) out[date] = 'done';
    else if (mark) out[date] = mark === 'sick' ? 'sick' : 'resting';
    else if (day.workouts.length > 0) out[date] = date < today ? 'missed' : 'planned';
    else out[date] = day.scheduled || day.overridden ? 'rest' : 'none';
  }
  return out;
}
