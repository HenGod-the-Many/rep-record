import { BUILT_IN_ACTIVITIES } from './activityData';
import { GENERAL_WORKOUTS } from './generalData';

/**
 * Strength vs cardio balance (W-23, R-19.1 to R-19.4): what counts as cardio,
 * and how it is written. Cardio is the logged time of a workout's activities,
 * except the general Calisthenics and Kettlebell sessions (answer 1); strength
 * is the rest. The minutes themselves are added up in progress.ts.
 */

/** Activities that count as strength (answer 1): the W-27 general sessions, by their fixed ids. */
export const STRENGTH_ACTIVITY_IDS: ReadonlySet<string> = new Set(GENERAL_WORKOUTS.map((g) => g.activityId));

/**
 * Their names too: W-27 uses an activity of yours named "Kettlebell" or
 * "Calisthenics" in place of the built-in one, and that one has its own id.
 */
const nameKey = (name: string) => name.trim().toLowerCase();
const STRENGTH_ACTIVITY_NAMES: ReadonlySet<string> = new Set(
  BUILT_IN_ACTIVITIES.filter((a) => STRENGTH_ACTIVITY_IDS.has(a.id)).map((a) => nameKey(a.name)),
);

/** Whether an activity counts as strength rather than cardio (answer 1). */
export function isStrengthActivity(e: { id: string; name: string }): boolean {
  return STRENGTH_ACTIVITY_IDS.has(e.id) || STRENGTH_ACTIVITY_NAMES.has(nameKey(e.name));
}

export interface Balance {
  strengthMin: number;
  cardioMin: number;
}

/** Cardio's share of the minutes, as a whole percent; null with no minutes. */
export function cardioShare(b: Balance): number | null {
  const total = b.strengthMin + b.cardioMin;
  return total > 0 ? Math.round((b.cardioMin / total) * 100) : null;
}

/** "45 min", or whole hours once over 120 minutes (answer 3): "62 h". */
export function minutesText(min: number): string {
  return min > 120 ? `${Math.round(min / 60)} h` : `${min} min`;
}

/** "Strength 100 min, cardio 60 min, 38% cardio" (R-19.2, R-19.3). */
export function balanceLine(b: Balance): string {
  const share = cardioShare(b);
  const parts = [`Strength ${minutesText(b.strengthMin)}`, `cardio ${minutesText(b.cardioMin)}`];
  if (share !== null) parts.push(`${share}% cardio`);
  return parts.join(', ');
}
