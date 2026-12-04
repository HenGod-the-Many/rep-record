import type { PlanExercise, Session, SetLog, WorkoutDB } from './db';
import { addDays, daysBetween } from './dates';
import { exerciseHistory, records, type HistorySession } from './history';
import { displayNumber, stepWeight, toDisplay, type Unit } from './units';

/**
 * Progression predictions (W-21, R-06.5 to R-06.7): whether you are ready to
 * add weight, the next weight, and where the estimated 1-rep max is heading.
 * Advice only: nothing logged, stored or pre-filled changes. History follows
 * the exercise (keyed on SetLog.exerciseId).
 */

/** The parts of a plan slot the rule needs. */
export type Range = Pick<PlanExercise, 'targetSets' | 'repMin' | 'repMax'>;

export interface Advice {
  status: 'ready' | 'notYet';
  /** The workout the advice comes from. */
  date: string;
  /** The heaviest first-part weight of that workout's sets. */
  workingLb: number;
  /** What to add when ready: weight, or a set when one step is more than 10% of the weight (answer 7). */
  action: 'weight' | 'set';
  /** Ready to add weight: one step up (5 lb or 2.5 kg, on that step's grid). Otherwise the working weight. */
  nextLb: number;
  /** Sets to aim for next: one more when adding a set, else the slot's target (or as many as were done at the working weight). */
  nextSets: number;
  /** Reps (first part) of each set at the working weight, in set order. */
  reps: number[];
  repMax: number;
  targetSets: number;
}

const EPS = 1e-6;
/** Answer 7: add a set instead of weight when one step adds more than this share of the weight… */
export const ADD_SET_ABOVE = 0.1;
/** …until this many sets reached the top; then add weight. */
export const MAX_SETS = 5;
const weightOf = (l: SetLog) => l.parts[0]?.weightLb ?? null;
const repsOf = (l: SetLog) => l.parts[0]?.reps ?? 0;

/**
 * The advice from the newest workout in `history` (newest first) that has a
 * weighted set. A set's weight and reps are its first part's, so a drop set
 * counts by the weight it started at. Ready = at least `targetSets` sets at the
 * working weight reached `repMax`, and none of the sets at that weight was
 * taken to failure or rated 10. Null with no range or no weighted set.
 */
export function adviseFrom(history: HistorySession[], range: Range | null, unit: Unit): Advice | null {
  if (!range) return null;
  const last = history.find((h) => h.sets.some((l) => (weightOf(l) ?? 0) > 0));
  if (!last) return null;
  const workingLb = Math.max(...last.sets.map((l) => weightOf(l) ?? 0));
  const atWorking = [...last.sets].sort((a, b) => a.setNumber - b.setNumber).filter((l) => Math.abs((weightOf(l) ?? 0) - workingLb) < EPS);
  const reps = atWorking.map(repsOf);
  const atTop = reps.filter((r) => r >= range.repMax).length;
  const ready = atTop >= range.targetSets && atWorking.every((l) => !l.toFailure && l.difficulty !== 10);
  const stepped = stepWeight(workingLb, 1, unit);
  const addSet = ready && stepped - workingLb > ADD_SET_ABOVE * workingLb + EPS && atTop < MAX_SETS;
  return {
    status: ready ? 'ready' : 'notYet',
    date: last.session.date,
    workingLb,
    action: addSet ? 'set' : 'weight',
    nextLb: ready && !addSet ? stepped : workingLb,
    nextSets: addSet ? atTop + 1 : ready ? range.targetSets : Math.max(range.targetSets, atWorking.length),
    reps,
    repMax: range.repMax,
    targetSets: range.targetSets,
  };
}

export type When = 'Today' | 'Next time';

/** One line for the logging card: "Today: try 140 lb", "Today: add a set: 4 × 10 at 20 lb" or "Next time: 135 lb × 10 on every set". */
export function adviceLine(a: Advice, unit: Unit, when: When): string {
  const wt = `${displayNumber(a.nextLb, unit)} ${unit}`;
  if (a.status !== 'ready') return `${when}: ${wt} × ${a.repMax} on every set`;
  return a.action === 'set' ? `${when}: add a set: ${a.nextSets} × ${a.repMax} at ${wt}` : `${when}: try ${wt}`;
}

/** The History panel's line, with last time's reps. */
export function adviceDetail(a: Advice, unit: Unit): string {
  const last = a.reps.join(', ');
  const working = `${displayNumber(a.workingLb, unit)} ${unit}`;
  if (a.status === 'ready' && a.action === 'set') return `Ready to add a set: ${last} at ${working} last time. Next: ${a.nextSets} × ${a.repMax} at ${working}.`;
  return a.status === 'ready'
    ? `Ready to add weight: ${last} at ${working} last time. Next: ${displayNumber(a.nextLb, unit)} ${unit}.`
    : `Not yet: ${working} × ${a.repMax} on every set, then add weight. Last time ${last}.`;
}

export interface Forecast {
  /** The trend's value today. */
  nowLb: number;
  /** The trend's value 4 weeks from today. */
  in4WeeksLb: number;
  perWeekLb: number;
  /** Workouts the trend was fitted to. */
  workouts: number;
}

export const FORECAST_WEEKS_BACK = 8;
export const FORECAST_WEEKS_AHEAD = 4;
export const FORECAST_MIN_WORKOUTS = 3;
export const FORECAST_MIN_DAYS = 14;

/**
 * A straight line (least squares by date) through each workout's best
 * estimated 1-rep max in the last 8 weeks, read at today and 4 weeks on.
 * Null unless there are 3 workouts spread over at least 14 days.
 */
export function forecastE1rm(history: HistorySession[], today: string): Forecast | null {
  const from = addDays(today, -FORECAST_WEEKS_BACK * 7);
  const points: { x: number; y: number }[] = [];
  for (const h of history) {
    if (!h.session.date || h.session.date < from || h.session.date > today) continue;
    const best = records([h], 'weight').bestE1rm;
    if (best) points.push({ x: daysBetween(from, h.session.date), y: best.value });
  }
  if (points.length < FORECAST_MIN_WORKOUTS) return null;
  const xs = points.map((p) => p.x);
  if (Math.max(...xs) - Math.min(...xs) < FORECAST_MIN_DAYS) return null;
  const mx = xs.reduce((s, x) => s + x, 0) / points.length;
  const my = points.reduce((s, p) => s + p.y, 0) / points.length;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const slope = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  const at = (x: number) => my + slope * (x - mx);
  const xNow = daysBetween(from, today);
  return { nowLb: at(xNow), in4WeeksLb: at(xNow + FORECAST_WEEKS_AHEAD * 7), perWeekLb: slope * 7, workouts: points.length };
}

/** "Estimated 1-rep max now about 215 lb; in 4 weeks about 235 lb (+5 lb a week)". */
export function forecastLine(f: Forecast | null, unit: Unit): string {
  if (!f) return `Not enough workouts yet for a forecast (${FORECAST_MIN_WORKOUTS} over ${FORECAST_MIN_DAYS / 7} weeks)`;
  const r = (lb: number) => Math.round(toDisplay(lb, unit));
  const week = r(f.perWeekLb);
  const sign = week > 0 ? '+' : week < 0 ? '−' : '';
  return `Estimated 1-rep max now about ${r(f.nowLb)} ${unit}; in 4 weeks about ${r(f.in4WeeksLb)} ${unit} (${sign}${Math.abs(week)} ${unit} a week)`;
}

export interface Progression {
  advice: Advice | null;
  forecast: Forecast | null;
}

/**
 * Advice and forecast for one exercise from the database. Leaves out
 * `excludeSessionId` (the workout being logged) and any workout still in
 * progress today. `range` is the plan slot to judge against; when it is not
 * given (the History screen), the slot the exercise was last logged in is used,
 * and with no slot there is no advice. Weight exercises only.
 */
export async function progressionFor(
  db: WorkoutDB,
  exerciseId: string,
  opts: { today: string; unit: Unit; excludeSessionId?: string; range?: Range | null },
): Promise<Progression> {
  const exercise = await db.exercises.get(exerciseId);
  if (exercise?.kind !== 'weight') return { advice: null, forecast: null };
  const all = await exerciseHistory(db, exerciseId);
  const sessions = new Map(
    (await db.sessions.bulkGet(all.map((h) => h.session.id))).filter((s): s is Session => !!s).map((s) => [s.id, s]),
  );
  const history = all.filter((h) => {
    if (h.session.id === opts.excludeSessionId) return false;
    const s = sessions.get(h.session.id);
    return !(s && s.finishedAt === null && s.date === opts.today);
  });
  let range = opts.range;
  if (range === undefined) {
    const last = history.find((h) => h.sets.some((l) => (weightOf(l) ?? 0) > 0));
    const slotId = last?.sets.find((l) => l.planExerciseId)?.planExerciseId;
    range = slotId ? ((await db.planExercises.get(slotId)) ?? null) : null;
  }
  return { advice: adviseFrom(history, range, opts.unit), forecast: forecastE1rm(history, opts.today) };
}

/**
 * The logging card's line (answer 8): today's aim from the last workout until
 * today's target sets of this exercise are logged at today's heaviest weight (one
 * more after "add a set"), then, by itself, next time's advice from today's sets. Null for anything but a weight exercise.
 */
export async function cardAdviceFor(
  db: WorkoutDB,
  sessionId: string,
  exerciseId: string,
  range: Range,
  today: string,
  unit: Unit,
): Promise<{ when: When; advice: Advice } | null> {
  const [exercise, session] = await Promise.all([db.exercises.get(exerciseId), db.sessions.get(sessionId)]);
  if (exercise?.kind !== 'weight' || !session) return null;
  const { advice: aim } = await progressionFor(db, exerciseId, { today, unit, excludeSessionId: sessionId, range });
  // Switch once today's aim is done: as many sets at today's heaviest weight as the aim
  // (one more after "add a set"), so lighter warm-up sets never switch it early.
  const todaySets = (await db.setLogs.where('sessionId').equals(sessionId).toArray()).filter((l) => l.exerciseId === exerciseId);
  const heaviest = Math.max(0, ...todaySets.map((l) => weightOf(l) ?? 0));
  const atHeaviest = todaySets.filter((l) => heaviest > 0 && Math.abs((weightOf(l) ?? 0) - heaviest) < EPS).length;
  if (atHeaviest >= (aim?.nextSets ?? range.targetSets)) {
    const advice = adviseFrom([{ session, sets: todaySets }], range, unit);
    if (advice) return { when: 'Next time', advice };
  }
  return aim ? { when: 'Today', advice: aim } : null;
}
