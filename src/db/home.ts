import type { Exercise, Session, SetLog, WorkoutDB } from './db';
import { addDays, weekDates } from './dates';
import { dayKindsBetween } from './journal';
import { getWeekStart, resolveRange } from './schedule';
import { liftingTotals, recentPrs, weekRange, type PrEvent } from './stats';
import { countedMs } from './timing';

/**
 * The Home screen's numbers (W-20, R-16.4). Definitions are in the W-20 spec.
 * "This week" follows the first-day-of-week setting.
 */

/** Exercises that set a new record (heaviest weight or best estimated 1-rep max) this week, each counted once. */
export async function weekPrCount(db: WorkoutDB, today: string): Promise<number> {
  const { from, to } = await weekRange(db, today);
  const events = await recentPrs(db, Number.POSITIVE_INFINITY);
  return new Set(events.filter((e) => e.date >= from && e.date <= to).map((e) => e.exerciseId)).size;
}

/** Seconds of logged activities per workout. */
async function activitySecondsBySession(db: WorkoutDB, sessions: Session[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!sessions.length) return out;
  const activityIds = new Set((await db.exercises.toArray()).filter((e) => e.kind === 'activity').map((e) => e.id));
  for (const l of await db.setLogs.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray()) {
    if (!activityIds.has(l.exerciseId)) continue;
    out.set(l.sessionId, (out.get(l.sessionId) ?? 0) + (l.parts[0]?.seconds ?? 0));
  }
  return out;
}

/**
 * How long each workout counts for (W-25, R-17.5): its timed duration from the
 * timing model (Start to the last tick, pauses out, 15 minutes at most between
 * ticks). An activity logged in a workout is inside that time; an activity-only
 * workout never finished counts its logged activity time.
 */
export async function countedBySession(db: WorkoutDB, sessions: Session[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!sessions.length) return out;
  const kinds = new Map((await db.exercises.toArray()).map((e) => [e.id, e.kind]));
  const kindOf = (id: string) => kinds.get(id) ?? 'weight';
  const bySession = new Map<string, SetLog[]>();
  for (const l of await db.setLogs.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray()) {
    const list = bySession.get(l.sessionId);
    if (list) list.push(l);
    else bySession.set(l.sessionId, [l]);
  }
  for (const s of sessions) out.set(s.id, countedMs(s, bySession.get(s.id) ?? [], kindOf));
  return out;
}

/** Minutes exercised this week: the timed duration of each workout (R-17.5). */
export async function minutesExercised(db: WorkoutDB, today: string): Promise<number> {
  const { from, to } = await weekRange(db, today);
  const sessions = await db.sessions.where('date').between(from, to, true, true).toArray();
  const counted = await countedBySession(db, sessions);
  let ms = 0;
  for (const s of sessions) ms += counted.get(s.id) ?? 0;
  return Math.round(ms / 60_000);
}

/**
 * Weeks in a row, ending this week or last week, with at least one finished
 * workout or a logged activity. A week with a sick day up to today and nothing
 * done keeps the streak alive without adding to it (W-30, R-20.3); a resting
 * day does nothing for it (R-20.4).
 */
export async function weekStreak(db: WorkoutDB, today: string): Promise<number> {
  const weekStart = await getWeekStart(db);
  const startOf = (date: string) => weekDates(date, weekStart)[0];
  const sessions = await db.sessions.where('date').belowOrEqual(today).toArray();
  const activity = await activitySecondsBySession(db, sessions);
  const active = new Set(sessions.filter((s) => s.finishedAt !== null || activity.has(s.id)).map((s) => startOf(s.date)));
  const sick = new Set(
    [...(await dayKindsBetween(db, '0000-01-01', today))].filter(([, k]) => k === 'sick').map(([d]) => startOf(d)),
  );
  let week = startOf(today);
  if (!active.has(week) && !sick.has(week)) week = addDays(week, -7); // this week isn't over yet
  let n = 0;
  while (active.has(week) || sick.has(week)) {
    if (active.has(week)) n++;
    week = addDays(week, -7);
  }
  return n;
}

export interface WeeklyVolume {
  volumeLb: number;
  /** The whole of last week. */
  lastWeekLb: number;
  /** Change against last week up to `upTo`'s weekday; null when there is nothing to compare yet. */
  changePct: number | null;
  /** The day compared up to: today once you have lifted today, else yesterday. Null at the end of the week, or with no comparison. */
  upTo: string | null;
}

/**
 * This week's lifting volume (pounds) against last week's. Like for like
 * (W-31): last week counts only up to the same weekday, so a Monday morning
 * doesn't read as 100% down on a full week.
 */
export async function weeklyVolume(db: WorkoutDB, today: string): Promise<WeeklyVolume> {
  const { from, to } = await weekRange(db, today);
  const volumeLb = (await liftingTotals(db, from, to)).volumeLb;
  const lastWeekLb = (await liftingTotals(db, addDays(from, -7), addDays(to, -7))).volumeLb;
  if (volumeLb === 0) return { volumeLb, lastWeekLb, changePct: null, upTo: null };
  const liftedToday = (await liftingTotals(db, today, today)).volumeLb > 0;
  const cut = liftedToday || today === from ? today : addDays(today, -1);
  const byThen = (await liftingTotals(db, addDays(from, -7), addDays(cut, -7))).volumeLb;
  const changePct = byThen > 0 ? Math.round(((volumeLb - byThen) / byThen) * 100) : null;
  return { volumeLb, lastWeekLb, changePct, upTo: changePct === null || cut === to ? null : cut };
}

/**
 * Workouts finished this week out of workouts scheduled this week (programs
 * and one-date changes); null if none scheduled. A sick day's planned
 * workouts are left out, unless one was finished that day (W-30, R-20.3);
 * a resting day's still count (R-20.4).
 */
export async function planAdherence(db: WorkoutDB, today: string): Promise<{ done: number; scheduled: number } | null> {
  const { from, to } = await weekRange(db, today);
  const days = await resolveRange(db, from, addDays(to, 1));
  const finished = (await db.sessions.where('date').between(from, to, true, true).toArray()).filter((s) => s.finishedAt !== null);
  const finishedDates = new Set(finished.map((s) => s.date));
  const marks = await dayKindsBetween(db, from, to);
  const counts = (date: string) => marks.get(date) !== 'sick' || finishedDates.has(date);
  const scheduled = days.reduce((n, d) => n + (counts(d.date) ? d.workouts.length : 0), 0);
  if (scheduled === 0) return null;
  return { done: finished.length, scheduled };
}

// ---------- Progress: this week in detail (slice 4) ----------

export interface WeekWorkout {
  sessionId: string;
  date: string;
  name: string;
  minutes: number;
  /** False for a workout that was never finished (it still counts its timed duration). */
  finished: boolean;
  /** The workout's time was set by hand (W-26). */
  byHand: boolean;
  /** Logged after the day, so its time is an estimate (W-31). */
  loggedLater: boolean;
}

export interface PastWorkout extends WeekWorkout {
  sets: number;
}

/** Every workout with something in it, newest first (W-31): finished ones and any with sets logged. */
export async function workoutLog(db: WorkoutDB): Promise<PastWorkout[]> {
  const all = await db.sessions.toArray();
  const counted = await countedBySession(db, all);
  const sets = new Map<string, number>();
  for (const l of await db.setLogs.toArray()) sets.set(l.sessionId, (sets.get(l.sessionId) ?? 0) + 1);
  return all
    .filter((s) => s.finishedAt !== null || sets.has(s.id))
    .sort((a, b) => (a.date === b.date ? b.startedAt - a.startedAt : a.date < b.date ? 1 : -1))
    .map((s) => ({ ...weekWorkout(s, counted.get(s.id) ?? 0), sets: sets.get(s.id) ?? 0 }));
}

const weekWorkout = (s: Session, ms: number): WeekWorkout => ({
  sessionId: s.id,
  date: s.date,
  name: s.planName,
  minutes: Math.round(ms / 60_000),
  finished: s.finishedAt !== null,
  byHand: s.timeOverrideMs != null && !s.loggedLater,
  loggedLater: !!s.loggedLater,
});

/**
 * This week's workouts that count toward minutes exercised (any with a timed
 * duration), newest first. The minutes add up to minutesExercised.
 */
export async function weekWorkouts(db: WorkoutDB, today: string): Promise<WeekWorkout[]> {
  const { from, to } = await weekRange(db, today);
  const all = await db.sessions.where('date').between(from, to, true, true).toArray();
  const counted = await countedBySession(db, all);
  return all
    .filter((s) => (counted.get(s.id) ?? 0) > 0)
    .sort((a, b) => (a.date === b.date ? b.startedAt - a.startedAt : a.date < b.date ? 1 : -1))
    .map((s) => weekWorkout(s, counted.get(s.id) ?? 0));
}

/** This week's new records, one per exercise (the heaviest-weight record when it set both), newest first. */
export async function weekPrs(db: WorkoutDB, today: string): Promise<PrEvent[]> {
  const { from, to } = await weekRange(db, today);
  const best = new Map<string, PrEvent>();
  for (const e of await recentPrs(db, Number.POSITIVE_INFINITY)) {
    if (e.date < from || e.date > to) continue;
    const had = best.get(e.exerciseId);
    if (!had || (had.record === 'e1rm' && e.record === 'heaviest' && e.date === had.date) || e.date > had.date) best.set(e.exerciseId, e);
  }
  return [...best.values()].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

export interface RecentExercise {
  exerciseId: string;
  name: string;
  lastDate: string;
}

/** Exercises with logged sets, most recently done first (history follows the exercise, archived or not). */
export async function recentExercises(db: WorkoutDB, limit: number): Promise<RecentExercise[]> {
  const dates = new Map((await db.sessions.toArray()).map((s) => [s.id, s.date]));
  const last = new Map<string, string>();
  for (const l of await db.setLogs.toArray()) {
    const d = dates.get(l.sessionId);
    if (d && (!last.has(l.exerciseId) || d > last.get(l.exerciseId)!)) last.set(l.exerciseId, d);
  }
  const known = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  return [...last.entries()]
    .filter(([id]) => known.has(id))
    .sort(([, a], [, b]) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, limit)
    .map(([exerciseId, lastDate]) => ({ exerciseId, name: known.get(exerciseId)!.name, lastDate }));
}

/** Workouts with an exercise that make it a regular one. */
const REGULAR = 3;

/**
 * The exercises worth following on Progress (W-32): weights first, the ones done
 * regularly since `from` before the rest, heaviest first. Activities have
 * nothing to add weight to, so they are left out.
 */
export async function mainLifts(db: WorkoutDB, from: string, limit: number): Promise<Pick<Exercise, 'id' | 'name' | 'kind'>[]> {
  const dates = new Map((await db.sessions.toArray()).map((s) => [s.id, s.date]));
  const seen = new Map<string, { workouts: Set<string>; bestLb: number }>();
  for (const l of await db.setLogs.toArray()) {
    const date = dates.get(l.sessionId);
    if (!date) continue;
    const e = seen.get(l.exerciseId) ?? { workouts: new Set<string>(), bestLb: 0 };
    if (date >= from) e.workouts.add(l.sessionId);
    e.bestLb = Math.max(e.bestLb, ...l.parts.map((p) => p.weightLb ?? 0));
    seen.set(l.exerciseId, e);
  }
  const at = (x: Exercise) => seen.get(x.id)!;
  const regular = (x: Exercise) => Number(at(x).workouts.size >= REGULAR);
  return (await db.exercises.toArray())
    .filter((x) => seen.has(x.id) && x.kind !== 'activity')
    .sort((a, b) => Number(b.kind === 'weight') - Number(a.kind === 'weight') || regular(b) - regular(a) || at(b).bestLb - at(a).bestLb || at(b).workouts.size - at(a).workouts.size || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ id, name, kind }) => ({ id, name, kind }));
}
