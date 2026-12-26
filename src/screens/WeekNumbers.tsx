import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { entriesFor, toShown } from '../db/body';
import { minutesExercised, planAdherence, weekPrCount, weekStreak, weeklyVolume, type WeeklyVolume } from '../db/home';
import { finishedWorkouts, weekRange } from '../db/stats';
import { getUnit, type Unit } from '../db/units';

/**
 * This week's numbers (W-20, R-16.4), shared by Home and Progress
 * so both always show the same figures.
 */
export interface WeekNumbers {
  unit: Unit;
  week: { from: string; to: string };
  prs: number;
  done: number;
  minutes: number;
  streak: number;
  volume: WeeklyVolume;
  adherence: { done: number; scheduled: number } | null;
  bodyweight: { value: number; date: string } | null;
}

export function useWeekNumbers(today: string): WeekNumbers | undefined {
  return useLiveQuery(async () => {
    const week = await weekRange(db, today);
    return {
      unit: await getUnit(db),
      week,
      prs: await weekPrCount(db, today),
      done: await finishedWorkouts(db, week.from, week.to),
      minutes: await minutesExercised(db, today),
      streak: await weekStreak(db, today),
      volume: await weeklyVolume(db, today),
      adherence: await planAdherence(db, today),
      bodyweight: (await entriesFor(db, 'bodyweight'))[0] ?? null,
    };
  }, [today]);
}

export const whole = (n: number) => Math.round(n).toLocaleString('en-US');
export const bodyweightText = (lb: number, unit: Unit) => String(Math.round(toShown('weight', lb, unit) * 10) / 10);

export type WeekTarget = 'records' | 'workouts' | 'trends';
