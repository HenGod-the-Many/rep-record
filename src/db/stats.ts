import type { Exercise, Metric, Session, SetLog, WorkoutDB } from './db';
import { addDays, weekDates } from './dates';
import { epley } from './history';
import { latestEntry, listMetrics, rollingAverage, entriesFor } from './body';
import { getWeekStart } from './schedule';

/**
 * Stats overview (W-12): one number (or short list) per card, and which cards
 * Taylor shows, in what order. The week follows the "first day of the week"
 * setting (R-03.7); the month is the calendar month.
 */

export type CardId = string;
export const CARDS_KEY = 'statsCards';
/** W-31: this week's workouts and bodyweight are already at the top of Progress, so the first cards add something new. */
export const DEFAULT_CARDS: CardId[] = ['recent-prs', 'muscles-week', 'sets-week', 'workouts-month'];

export interface CardInfo {
  id: CardId;
  label: string;
}

const FIXED: CardInfo[] = [
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'workouts-week', label: 'Workouts this week' },
  { id: 'workouts-month', label: 'Workouts this month' },
  { id: 'sets-week', label: 'Sets this week' },
  { id: 'muscles-week', label: 'Sets by muscle this week' },
  { id: 'volume-week', label: 'Volume this week' },
  { id: 'recent-prs', label: 'Latest records' },
  { id: 'activities-week', label: 'Activities this week' },
];

/** Every card that can be shown now: the fixed ones plus one per switched-on metric (not bodyweight or photos). */
export async function availableCards(db: WorkoutDB): Promise<CardInfo[]> {
  const metrics = (await listMetrics(db)).filter((m) => (m.alwaysOn || m.enabled) && m.kind !== 'photos' && m.id !== 'bodyweight');
  return [...FIXED, ...metrics.map((m) => ({ id: `metric:${m.id}`, label: m.name }))];
}

/** The chosen cards in order, leaving out any that aren't available right now (a switched-off metric). */
export async function chosenCards(db: WorkoutDB): Promise<CardInfo[]> {
  const saved = (await db.settings.get(CARDS_KEY))?.value;
  const ids = Array.isArray(saved) ? (saved as CardId[]) : DEFAULT_CARDS;
  const avail = new Map((await availableCards(db)).map((c) => [c.id, c]));
  return ids.filter((id) => avail.has(id)).map((id) => avail.get(id)!);
}

/** Save the whole list of shown cards, in order. Unavailable ids already saved are kept, so a metric switched back on returns. */
export async function saveCards(db: WorkoutDB, shown: CardId[]): Promise<void> {
  const saved = (await db.settings.get(CARDS_KEY))?.value;
  const before = Array.isArray(saved) ? (saved as CardId[]) : DEFAULT_CARDS;
  const avail = new Set((await availableCards(db)).map((c) => c.id));
  const hiddenButKept = before.filter((id) => !avail.has(id) && !shown.includes(id));
  await db.settings.put({ key: CARDS_KEY, value: [...shown, ...hiddenButKept] });
}

export async function setCardShown(db: WorkoutDB, id: CardId, shown: boolean): Promise<void> {
  const ids = (await chosenCards(db)).map((c) => c.id).filter((x) => x !== id);
  await saveCards(db, shown ? [...ids, id] : ids);
}

export async function moveCard(db: WorkoutDB, id: CardId, direction: -1 | 1): Promise<void> {
  const ids = (await chosenCards(db)).map((c) => c.id);
  const i = ids.indexOf(id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await saveCards(db, ids);
}

// ---------- numbers ----------

/** Lifting kinds: sets of these count as sets; activities (W-15) do not. */
const LIFTING = new Set(['weight', 'bodyweight', 'timed']);

export async function weekRange(db: WorkoutDB, today: string): Promise<{ from: string; to: string }> {
  const days = weekDates(today, await getWeekStart(db));
  return { from: days[0], to: days[6] };
}

export function monthRange(today: string): { from: string; to: string } {
  const from = `${today.slice(0, 7)}-01`;
  const [y, m] = today.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return { from, to: addDays(next, -1) };
}

async function sessionsBetween(db: WorkoutDB, from: string, to: string): Promise<Session[]> {
  return db.sessions.where('date').between(from, to, true, true).toArray();
}

export async function finishedWorkouts(db: WorkoutDB, from: string, to: string): Promise<number> {
  return (await sessionsBetween(db, from, to)).filter((s) => s.finishedAt !== null).length;
}

async function liftingSetsBetween(db: WorkoutDB, from: string, to: string): Promise<{ sets: SetLog[]; kinds: Map<string, Exercise['kind']> }> {
  const sessions = await sessionsBetween(db, from, to);
  const sets = sessions.length ? await db.setLogs.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray() : [];
  const kinds = new Map((await db.exercises.toArray()).map((e) => [e.id, e.kind as string]));
  return { sets: sets.filter((l) => LIFTING.has(kinds.get(l.exerciseId) ?? '')), kinds: kinds as Map<string, Exercise['kind']> };
}

/**
 * Lifting sets in a date range, and their volume: weight × reps over every part
 * of every weight set, in pounds (bodyweight and timed sets are left out).
 * One pass, so the Sets and Volume cards share it.
 */
export async function liftingTotals(db: WorkoutDB, from: string, to: string): Promise<{ sets: number; volumeLb: number }> {
  const { sets, kinds } = await liftingSetsBetween(db, from, to);
  let volumeLb = 0;
  for (const l of sets) {
    if (kinds.get(l.exerciseId) !== 'weight') continue;
    for (const p of l.parts) volumeLb += (p.weightLb ?? 0) * (p.reps ?? 0);
  }
  return { sets: sets.length, volumeLb };
}

export async function setsBetween(db: WorkoutDB, from: string, to: string): Promise<number> {
  return (await liftingTotals(db, from, to)).sets;
}

export async function volumeBetween(db: WorkoutDB, from: string, to: string): Promise<number> {
  return (await liftingTotals(db, from, to)).volumeLb;
}

export interface MuscleSets {
  muscle: string;
  sets: number;
  /** The same muscle the week (or range) before. */
  before: number;
}

/** Lifting sets per muscle group in a week, most first, beside the week before (W-31). */
export async function setsByMuscle(db: WorkoutDB, from: string, to: string): Promise<MuscleSets[]> {
  const muscles = new Map((await db.exercises.toArray()).map((e) => [e.id, e.muscleGroup || 'Other']));
  const tally = async (a: string, b: string) => {
    const out = new Map<string, number>();
    for (const l of (await liftingSetsBetween(db, a, b)).sets) {
      const m = muscles.get(l.exerciseId)!;
      out.set(m, (out.get(m) ?? 0) + 1);
    }
    return out;
  };
  const now = await tally(from, to);
  const before = await tally(addDays(from, -7), addDays(to, -7));
  return [...new Set([...now.keys(), ...before.keys()])]
    .map((muscle) => ({ muscle, sets: now.get(muscle) ?? 0, before: before.get(muscle) ?? 0 }))
    .sort((a, b) => b.sets - a.sets || b.before - a.before || a.muscle.localeCompare(b.muscle));
}

export interface PrEvent {
  exerciseId: string;
  name: string;
  date: string;
  /** Which record: the heaviest weight, or the best estimated 1-rep max. */
  record: 'heaviest' | 'e1rm';
  valueLb: number;
}

export interface Marks {
  heaviest: number;
  e1rm: number;
}

/** The heaviest weight and best estimated 1-rep max in some sets (0 = none). */
export function marksOf(logs: Pick<SetLog, 'parts'>[]): Marks {
  let heaviest = 0;
  let e1rm = 0;
  for (const l of logs) {
    for (const p of l.parts) {
      if (!p.weightLb || !p.reps || p.reps < 1) continue;
      heaviest = Math.max(heaviest, p.weightLb);
      e1rm = Math.max(e1rm, epley(p.weightLb, p.reps) ?? 0);
    }
  }
  return { heaviest, e1rm };
}

/**
 * The marks a weight exercise stood at before this workout (W-31), or null when
 * there is no earlier workout to beat (a first session sets the starting mark).
 */
export async function marksBefore(db: WorkoutDB, sessionId: string, exerciseId: string): Promise<Marks | null> {
  const current = await db.sessions.get(sessionId);
  if (!current) return null;
  const logs = (await db.setLogs.where('exerciseId').equals(exerciseId).toArray()).filter((l) => l.sessionId !== sessionId);
  const sessions = new Map((await db.sessions.bulkGet([...new Set(logs.map((l) => l.sessionId))])).filter((s): s is Session => !!s).map((s) => [s.id, s]));
  const earlier = logs.filter((l) => {
    const s = sessions.get(l.sessionId);
    return !!s && (s.date < current.date || (s.date === current.date && s.startedAt < current.startedAt));
  });
  return earlier.length ? marksOf(earlier) : null;
}

export type RecordKind = 'heaviest' | 'e1rm';

/**
 * Which sets of a workout set a new record as they were done (W-31). A set
 * counts only if it beats the earlier workouts and the sets before it here, so
 * repeating the same weight four times is one record, not four.
 */
export function recordSets(before: Marks | null, sets: Pick<SetLog, 'id' | 'parts' | 'loggedAt'>[]): Map<string, RecordKind[]> {
  const out = new Map<string, RecordKind[]>();
  if (!before) return out;
  let { heaviest, e1rm } = before;
  for (const l of [...sets].sort((a, b) => a.loggedAt - b.loggedAt)) {
    const m = marksOf([l]);
    const kinds: RecordKind[] = [];
    if (m.heaviest > heaviest) kinds.push('heaviest');
    if (m.e1rm > e1rm) kinds.push('e1rm');
    if (kinds.length) out.set(l.id, kinds);
    heaviest = Math.max(heaviest, m.heaviest);
    e1rm = Math.max(e1rm, m.e1rm);
  }
  return out;
}

/**
 * The most recent new records across weight exercises, newest first. An
 * exercise's first-ever session sets its starting mark and is not a PR; after
 * that, beating the heaviest weight or the best estimated 1-rep max is.
 */
export async function recentPrs(db: WorkoutDB, limit = 5): Promise<PrEvent[]> {
  const exercises = new Map((await db.exercises.toArray()).filter((e) => e.kind === 'weight').map((e) => [e.id, e]));
  const sessions = new Map((await db.sessions.toArray()).map((s) => [s.id, s]));
  const byExercise = new Map<string, SetLog[]>();
  for (const l of await db.setLogs.toArray()) {
    if (!exercises.has(l.exerciseId) || !sessions.has(l.sessionId)) continue;
    byExercise.set(l.exerciseId, [...(byExercise.get(l.exerciseId) ?? []), l]);
  }
  const events: PrEvent[] = [];
  for (const [exId, logs] of byExercise) {
    // Group by workout, oldest first.
    const bySession = new Map<string, SetLog[]>();
    for (const l of logs) bySession.set(l.sessionId, [...(bySession.get(l.sessionId) ?? []), l]);
    const ordered = [...bySession.entries()].sort(([a], [b]) => {
      const sa = sessions.get(a)!;
      const sb = sessions.get(b)!;
      return sa.date === sb.date ? sa.startedAt - sb.startedAt : sa.date < sb.date ? -1 : 1;
    });
    let heaviest = 0;
    let best = 0;
    ordered.forEach(([sid, ls], i) => {
      const { heaviest: h, e1rm: e } = marksOf(ls);
      const date = sessions.get(sid)!.date;
      const name = exercises.get(exId)!.name;
      if (i > 0 && h > heaviest) events.push({ exerciseId: exId, name, date, record: 'heaviest', valueLb: h });
      if (i > 0 && e > best && e > 0) events.push({ exerciseId: exId, name, date, record: 'e1rm', valueLb: e });
      heaviest = Math.max(heaviest, h);
      best = Math.max(best, e);
    });
  }
  return events.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1)).slice(0, limit);
}

/** Latest bodyweight, its date, and the 7-day average on that date. */
export async function bodyweightCard(db: WorkoutDB): Promise<{ valueLb: number; date: string; averageLb: number } | null> {
  const entries = await entriesFor(db, 'bodyweight');
  if (entries.length === 0) return null;
  const avg = rollingAverage(entries.slice(0, 7 * 4));
  const last = avg[avg.length - 1];
  return { valueLb: entries[0].value, date: entries[0].date, averageLb: last.value };
}

export async function metricCard(db: WorkoutDB, metricId: string): Promise<{ metric: Metric; value: number; date: string } | { metric: Metric; value: null; date: null } | null> {
  const metric = await db.metrics.get(metricId);
  if (!metric) return null;
  const e = await latestEntry(db, metricId);
  return e ? { metric, value: e.value, date: e.date } : { metric, value: null, date: null };
}

/** The heaviest weight ever done on each exercise, in pounds (history follows the exercise). */
export async function bestWeights(db: WorkoutDB): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  await db.setLogs.each((l) => {
    for (const p of l.parts) if (p.weightLb && p.reps && p.weightLb > (out.get(l.exerciseId) ?? 0)) out.set(l.exerciseId, p.weightLb);
  });
  return out;
}
