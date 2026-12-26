import type { Exercise, Session, SetLog, WorkoutDB } from './db';
import { sessionEntries } from './logging';
import { finishedWorkouts, marksBefore, marksOf, weekRange, type PrEvent } from './stats';
import { countedMs } from './timing';

/** What a finished workout came to (W-31): shown right after Finish. */
export interface WorkoutSummary {
  session: Session;
  ms: number;
  sets: number;
  /** Weight × reps over the weight exercises, in pounds. */
  volumeLb: number;
  records: PrEvent[];
  exercises: { exercise: Exercise; logs: SetLog[] }[];
  /** The last time this workout was finished before this one, if ever. */
  previous: { date: string; volumeLb: number; sets: number } | null;
  /** Finished workouts in this workout's week, this one included. */
  workoutsThisWeek: number;
}

/** A one-date copy counts as the workout it was copied from. */
async function sourceOf(db: WorkoutDB): Promise<(planId: string | null) => string | null> {
  const plans = new Map((await db.plans.toArray()).map((p) => [p.id, p]));
  return (id) => {
    const p = id ? plans.get(id) : undefined;
    return p?.hidden && p.sourcePlanId ? p.sourcePlanId : id;
  };
}

export async function workoutSummary(db: WorkoutDB, sessionId: string): Promise<WorkoutSummary | null> {
  const session = await db.sessions.get(sessionId);
  if (!session) return null;
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const kindOf = (id: string) => exercises.get(id)?.kind ?? 'weight';
  const logsOf = (id: string) => db.setLogs.where('sessionId').equals(id).toArray();
  const volume = (list: SetLog[]) =>
    list.filter((l) => kindOf(l.exerciseId) === 'weight').reduce((n, l) => n + l.parts.reduce((m, p) => m + (p.weightLb ?? 0) * (p.reps ?? 0), 0), 0);
  const liftingSets = (list: SetLog[]) => list.filter((l) => kindOf(l.exerciseId) !== 'activity').length;

  // In the order done; sets with the same time (a workout logged later in one go) follow the workout's order.
  const slot = new Map((await sessionEntries(db, session)).map((e, i) => [e.id, i]));
  const place = (l: SetLog) => slot.get(l.planExerciseId ?? '') ?? slot.size;
  const logs = (await logsOf(sessionId)).sort((a, b) => a.loggedAt - b.loggedAt || place(a) - place(b) || a.setNumber - b.setNumber);
  const byExercise = new Map<string, SetLog[]>();
  for (const l of logs) byExercise.set(l.exerciseId, [...(byExercise.get(l.exerciseId) ?? []), l]);

  const records: PrEvent[] = [];
  for (const [exId, own] of byExercise) {
    const ex = exercises.get(exId);
    if (ex?.kind !== 'weight') continue;
    const before = await marksBefore(db, sessionId, exId);
    if (!before) continue;
    const now = marksOf(own);
    if (now.heaviest > before.heaviest) records.push({ exerciseId: exId, name: ex.name, date: session.date, record: 'heaviest', valueLb: now.heaviest });
    if (now.e1rm > before.e1rm) records.push({ exerciseId: exId, name: ex.name, date: session.date, record: 'e1rm', valueLb: now.e1rm });
  }

  const source = await sourceOf(db);
  const key = source(session.planId);
  const earlier = key
    ? (await db.sessions.where('date').belowOrEqual(session.date).toArray())
        .filter((s) => s.id !== session.id && s.finishedAt !== null && source(s.planId) === key && (s.date < session.date || s.startedAt < session.startedAt))
        .sort((a, b) => (a.date === b.date ? b.startedAt - a.startedAt : a.date < b.date ? 1 : -1))[0]
    : undefined;
  const before = earlier ? await logsOf(earlier.id) : [];
  const { from, to } = await weekRange(db, session.date);
  return {
    session,
    ms: countedMs(session, logs, kindOf),
    sets: liftingSets(logs),
    volumeLb: volume(logs),
    records,
    exercises: [...byExercise].flatMap(([id, own]) => (exercises.has(id) ? [{ exercise: exercises.get(id)!, logs: own }] : [])),
    previous: earlier && before.length ? { date: earlier.date, volumeLb: volume(before), sets: liftingSets(before) } : null,
    workoutsThisWeek: await finishedWorkouts(db, from, to),
  };
}

/** Target sets of a workout and how many are logged, for "4 of 19 sets" and the check at Finish. */
export async function sessionProgress(db: WorkoutDB, session: Session): Promise<{ done: number; target: number }> {
  const entries = await sessionEntries(db, session);
  const kinds = new Map((await db.exercises.toArray()).map((e) => [e.id, e.kind]));
  const logs = await db.setLogs.where('sessionId').equals(session.id).toArray();
  let done = 0;
  let target = 0;
  for (const e of entries) {
    const want = kinds.get(session.swaps[e.id] ?? e.exerciseId) === 'activity' ? 1 : Math.max(1, e.targetSets);
    target += want;
    done += Math.min(want, new Set(logs.filter((l) => l.planExerciseId === e.id).map((l) => l.setNumber)).size);
  }
  return { done, target };
}
