import type { Session, WorkoutDB } from './db';
import { addDays, weekDates } from './dates';
import { BUILT_IN_ACTIVITIES } from './activityData';
import { GENERAL_WORKOUTS } from './generalData';
import { countedBySession } from './home';
import { getWeekStart } from './schedule';
import { ownMs } from './timing';

/**
 * Strength vs cardio balance (W-23, R-19.1 to R-19.4). Each workout's minutes
 * are the minutes Home counts as exercised (R-17.5, W-26 overrides included).
 * Cardio is the logged time of its activities, except the general Calisthenics
 * and Kettlebell sessions (answer 1); strength is the rest. Worked out from the
 * phone's own database only.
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

/** How many weeks the week-over-week bars show (answer 2). */
export const BALANCE_WEEKS = 8;

export interface Balance {
  strengthMin: number;
  cardioMin: number;
}

export interface WeekBalance extends Balance {
  from: string;
  to: string;
}

const MIN = 60_000;

/**
 * Strength and cardio minutes for a set of workouts. Totals are rounded once and
 * strength takes the remainder, so strength + cardio always equals minutes
 * exercised for the same workouts.
 */
async function balanceOf(db: WorkoutDB, sessions: Session[]): Promise<Balance> {
  if (!sessions.length) return { strengthMin: 0, cardioMin: 0 };
  const counted = await countedBySession(db, sessions);
  const cardioIds = new Set(
    (await db.exercises.toArray()).filter((e) => e.kind === 'activity' && !isStrengthActivity(e)).map((e) => e.id),
  );
  const cardioBySession = new Map<string, number>();
  for (const l of await db.setLogs.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray()) {
    if (!cardioIds.has(l.exerciseId)) continue;
    cardioBySession.set(l.sessionId, (cardioBySession.get(l.sessionId) ?? 0) + ownMs(l, 'activity'));
  }
  let totalMs = 0;
  let cardioMs = 0;
  for (const s of sessions) {
    const c = counted.get(s.id) ?? 0;
    totalMs += c;
    // A workout's cardio is inside its counted time (countedMs takes the longer of the two),
    // and a time set by hand (W-26) caps it.
    cardioMs += Math.min(cardioBySession.get(s.id) ?? 0, c);
  }
  const totalMin = Math.round(totalMs / MIN);
  const cardioMin = Math.min(Math.round(cardioMs / MIN), totalMin);
  return { strengthMin: totalMin - cardioMin, cardioMin };
}

/** Strength and cardio minutes for workouts dated from `from` to `to`, both included. */
export async function balanceBetween(db: WorkoutDB, from: string, to: string): Promise<Balance> {
  return balanceOf(db, await db.sessions.where('date').between(from, to, true, true).toArray());
}

/** The last `weeks` weeks, oldest first and this week last, by the week-start setting (R-19.2). */
export async function weeklyBalance(db: WorkoutDB, today: string, weeks = BALANCE_WEEKS): Promise<WeekBalance[]> {
  const first = weekDates(today, await getWeekStart(db))[0];
  const out: WeekBalance[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const from = addDays(first, -7 * i);
    const to = addDays(from, 6);
    out.push({ from, to, ...(await balanceBetween(db, from, to)) });
  }
  return out;
}

/** Every workout ever logged (R-19.3). */
export async function overallBalance(db: WorkoutDB): Promise<Balance> {
  return balanceOf(db, await db.sessions.toArray());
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

/** "Strength 180 min · Cardio 60 min · 25% cardio" (R-19.2, R-19.3). */
export function balanceLine(b: Balance): string {
  const share = cardioShare(b);
  const parts = [`Strength ${minutesText(b.strengthMin)}`, `Cardio ${minutesText(b.cardioMin)}`];
  if (share !== null) parts.push(`${share}% cardio`);
  return parts.join(' · ');
}
