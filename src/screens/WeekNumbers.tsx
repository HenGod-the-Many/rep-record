import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { entriesFor, toShown } from '../db/body';
import { planAdherence, weekStreak } from '../db/home';
import { finishedWorkouts, weekRange } from '../db/stats';
import { getUnit, type Unit } from '../db/units';

/** Home's numbers for this week (W-20, R-16.4). */
export interface WeekNumbers {
  unit: Unit;
  done: number;
  streak: number;
  adherence: { done: number; scheduled: number } | null;
  bodyweight: { value: number; date: string } | null;
}

export function useWeekNumbers(today: string): WeekNumbers | undefined {
  return useLiveQuery(async () => {
    const week = await weekRange(db, today);
    return {
      unit: await getUnit(db),
      done: await finishedWorkouts(db, week.from, week.to),
      streak: await weekStreak(db, today),
      adherence: await planAdherence(db, today),
      bodyweight: (await entriesFor(db, 'bodyweight'))[0] ?? null,
    };
  }, [today]);
}

export const whole = (n: number) => Math.round(n).toLocaleString('en-US');
export const bodyweightText = (lb: number, unit: Unit) => String(Math.round(toShown('weight', lb, unit) * 10) / 10);

export type WeekTarget = 'records' | 'workouts' | 'trends';
