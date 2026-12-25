import type { Exercise, PlanExercise, Session, SetLog, SplitDay, WorkoutDB } from './db';
import { getSplitDays } from './schedule';
import { getEntries } from './plans';
import { planBlocks } from './groups';
import { activeExerciseId, orderedEntries, sessionEntries, workoutUnits } from './logging';
import { paceFrom, predictWorkout, timeLeftMs, type Pace, type PlannedSlot } from './timing';

/**
 * Duration predictions from the database (W-22, R-17.7 to R-17.10). The rules
 * are in timing.ts; this file loads your history and the plans. Workouts still in
 * progress today, and very old ones without a start time, are left out of your pace.
 */

const newestFirst = (a: Session, b: Session) => (a.date === b.date ? b.startedAt - a.startedAt : a.date < b.date ? 1 : -1);

/**
 * Your pace from past workouts. A superset or circuit (plan slots sharing a group) is learned as one block.
 * `exclude` leaves out one workout, such as the one being logged.
 */
export async function loadPace(db: WorkoutDB, today: string, exclude?: string): Promise<Pace> {
  const [sessions, logs, exercises, slots] = await Promise.all([db.sessions.toArray(), db.setLogs.toArray(), db.exercises.toArray(), db.planExercises.toArray()]);
  const kinds = new Map(exercises.map((e) => [e.id, e.kind]));
  const groupOf = new Map(slots.map((s) => [s.id, s.groupKey ?? null]));
  const bySession = new Map<string, SetLog[]>();
  for (const l of logs) bySession.set(l.sessionId, [...(bySession.get(l.sessionId) ?? []), l]);
  const history = sessions
    .filter((s) => s.startedAt > 0 && !s.loggedLater && s.id !== exclude && !(s.finishedAt === null && s.date === today))
    .sort(newestFirst)
    .map((session) => {
      const sets = (bySession.get(session.id) ?? []).sort((a, b) => a.loggedAt - b.loggedAt);
      const blockOf = new Map(sets.map((l) => [l.exerciseId, (l.planExerciseId && groupOf.get(l.planExerciseId)) || l.exerciseId]));
      return { session, sets, blockOf };
    })
    .filter((x) => x.sets.length);
  return paceFrom(history, (id) => kinds.get(id) ?? 'weight');
}

/** A plan's exercises as blocks to predict: a superset or circuit is one block. */
export function plannedBlocks(entries: PlanExercise[], exercises: Map<string, Exercise>): { entryId: string; slot: PlannedSlot }[][] {
  return planBlocks(entries).map((b) =>
    (b.type === 'group' ? b.entries : [b.entry]).map((e) => ({
      entryId: e.id,
      slot: { exerciseId: e.exerciseId, kind: exercises.get(e.exerciseId)?.kind ?? 'weight', sets: e.targetSets, repMin: e.repMin, repMax: e.repMax },
    })),
  );
}

export interface PlanPrediction {
  totalMs: number;
  /** Predicted time per plan slot (entry id). */
  perEntry: Map<string, number>;
}

/** Predict a plan from its entries and your pace. */
export function predictEntries(entries: PlanExercise[], exercises: Map<string, Exercise>, pace: Pace): PlanPrediction {
  const blocks = plannedBlocks(entries, exercises);
  const p = predictWorkout(blocks.map((b) => b.map((m) => m.slot)), pace);
  const perEntry = new Map<string, number>();
  blocks.forEach((b, i) => b.forEach((m, j) => perEntry.set(m.entryId, p.slotMs[i][j])));
  return { totalMs: p.totalMs, perEntry };
}

/** One plan's prediction. */
export async function predictPlan(db: WorkoutDB, planId: string, today: string): Promise<PlanPrediction> {
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  return predictEntries(await getEntries(db, planId), exercises, await loadPace(db, today));
}

/** A workout logged after the day (W-31): how long it probably took, from its exercises and your pace. */
export async function estimateSession(db: WorkoutDB, sessionId: string, today: string): Promise<number> {
  const session = await db.sessions.get(sessionId);
  if (!session) return 0;
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray();
  // Only what was really done, at the number of sets it was done for.
  const done = (await sessionEntries(db, session)).flatMap((e) => {
    const sets = logs.filter((l) => l.planExerciseId === e.id).length;
    return sets ? [{ ...e, exerciseId: activeExerciseId(session, e), targetSets: sets }] : [];
  });
  return done.length ? predictEntries(done, exercises, await loadPace(db, today, sessionId)).totalMs : 0;
}

/** Every plan's predicted total, by plan id (one-date copies included, under their own id). */
export async function planPredictions(db: WorkoutDB, today: string): Promise<Map<string, number>> {
  const [pace, exercisesList, entries] = await Promise.all([loadPace(db, today), db.exercises.toArray(), db.planExercises.toArray()]);
  const exercises = new Map(exercisesList.map((e) => [e.id, e]));
  const byPlan = new Map<string, PlanExercise[]>();
  for (const e of entries) byPlan.set(e.planId, [...(byPlan.get(e.planId) ?? []), e]);
  const out = new Map<string, number>();
  for (const [planId, list] of byPlan) {
    const total = predictEntries(list.sort((a, b) => a.order - b.order), exercises, pace).totalMs;
    if (total > 0) out.set(planId, total);
  }
  return out;
}

export interface ProgramPrediction {
  /** Predicted time per program day (split day id); rest days and days of deleted workouts are left out. */
  perDay: Map<string, number>;
  /** One cycle's total. */
  totalMs: number;
}

/** A program's prediction: each day is the sum of its workouts' predictions, and a cycle is the sum of its days (R-17.10). */
export function predictProgram(days: Pick<SplitDay, 'id' | 'workouts'>[], perPlan: Map<string, number>): ProgramPrediction {
  const perDay = new Map<string, number>();
  let totalMs = 0;
  for (const d of days) {
    const ms = d.workouts.reduce((a, w) => a + (perPlan.get(w.planId) ?? 0), 0);
    if (ms > 0) perDay.set(d.id, ms);
    totalMs += ms;
  }
  return { perDay, totalMs };
}

/** "about 42 min" under an hour, "about 4 h 40 min" (or "about 2 h") from an hour up. */
export function aboutDuration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `about ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `about ${h} h ${m} min` : `about ${h} h`;
}

/** How a cycle reads: "a week" for 7 days, "every 2 weeks", "every 10 days". */
export function cycleWords(cycleDays: number): string {
  if (cycleDays === 7) return 'a week';
  if (cycleDays % 7 === 0) return `every ${cycleDays / 7} weeks`;
  return cycleDays === 1 ? 'a day' : `every ${cycleDays} days`;
}

/** One program's prediction: each day and one cycle, from the same workout predictions as Home and the Library. */
export async function predictSplit(db: WorkoutDB, splitId: string, today: string): Promise<ProgramPrediction> {
  return predictProgram(await getSplitDays(db, splitId), await planPredictions(db, today));
}

/**
 * Time left in a workout being logged (R-17.11): the target sets not yet ticked,
 * in this workout's order and with its swaps, at your pace. `elapsedMs` is the
 * timer's time, so the set-up still to come shrinks before the first tick.
 */
export function sessionTimeLeft(session: Session, entries: PlanExercise[], logs: SetLog[], exercises: Map<string, Exercise>, pace: Pace, elapsedMs: number): number {
  const blocks = workoutUnits(orderedEntries(session, entries))
    .map((members) =>
      members.flatMap((e) => {
        const exId = activeExerciseId(session, e);
        const ex = exercises.get(exId);
        if (!ex) return [];
        const own = logs.filter((l) => l.planExerciseId === e.id && l.exerciseId === exId);
        const done = ex.kind === 'activity' ? (own.length ? e.targetSets : 0) : new Set(own.map((l) => l.setNumber)).size;
        return [{ slot: { exerciseId: exId, kind: ex.kind, sets: e.targetSets, repMin: e.repMin, repMax: e.repMax }, done }];
      }),
    )
    .filter((b) => b.length);
  return timeLeftMs(blocks, pace, { ticked: logs.length > 0, elapsedMs });
}
