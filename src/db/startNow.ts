import type { WorkoutDB } from './db';
import { clockNow, slotNow } from './dates';
import { ValidationError } from './errors';
import { newId } from './ids';
import { findSession, sessionEntries, startOrResume } from './logging';
import { createPlan } from './plans';
import { createDateWorkout } from './reschedule';
import { addWorkoutToDate, resolveDate } from './schedule';

/**
 * Start a saved workout, or an empty one (`planId` null), right now (W-31). It
 * is put on today's plan at the part of the day it is. A workout already
 * planned today and not started yet is started as planned, not added twice.
 */
export async function startNow(db: WorkoutDB, today: string, planId: string | null, now: Date = new Date()): Promise<string> {
  const day = await resolveDate(db, today);
  if (planId) {
    const plannedTimes = day.workouts.filter((w) => w.planId === planId).map((w) => w.time);
    for (const time of plannedTimes) {
      if (!(await findSession(db, { date: today, planId, time, plannedTimes }))) return startOrResume(db, { date: today, planId, time, plannedTimes, today });
    }
  }
  // A second go at the same workout in the same part of the day gets its clock time, so the two stay apart.
  const slot = slotNow(now);
  const taken = planId !== null && (day.workouts.some((w) => w.planId === planId && w.time === slot) || !!(await findSession(db, { date: today, planId, time: slot, plannedTimes: [slot] })));
  const time = taken ? clockNow(now) : slot;
  const id = planId ?? (await createDateWorkout(db, today, time));
  if (planId) await addWorkoutToDate(db, today, planId, time);
  const sessionId = await startOrResume(db, { date: today, planId: id, time, plannedTimes: [...day.workouts.filter((w) => w.planId === id).map((w) => w.time), time], today });
  await db.sessions.update(sessionId, { startedNow: true });
  return sessionId;
}

/**
 * Keep a workout made up on the spot as one of your workouts, to do again
 * (W-31): its exercises in order, with the sets that were done. A workout that
 * had no name yet takes the new one.
 */
export async function saveAsWorkout(db: WorkoutDB, sessionId: string, name: string): Promise<string> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new ValidationError('That workout no longer exists.');
  const from = session.planId ? await db.plans.get(session.planId) : undefined;
  const entries = await sessionEntries(db, session);
  if (!entries.length) throw new ValidationError('Add an exercise first.');
  const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray();
  const planId = await createPlan(db, name);
  const saved = (await db.plans.get(planId))!.name;
  await db.planExercises.bulkAdd(
    entries.map((e, order) => {
      const done = new Set(logs.filter((l) => l.planExerciseId === e.id).map((l) => l.setNumber)).size;
      const exerciseId = session.swaps[e.id] ?? e.exerciseId;
      // A group's sets are its rounds, the same for all its exercises.
      return { ...e, id: newId(), planId, order, exerciseId, alternateIds: e.alternateIds.filter((x) => x !== exerciseId), targetSets: e.groupKey || !done ? e.targetSets : done };
    }),
  );
  if (from?.hidden && !from.sourcePlanId) {
    await db.plans.update(from.id, { name: saved, sourcePlanId: planId });
    await db.sessions.update(sessionId, { planName: saved });
  }
  return planId;
}
