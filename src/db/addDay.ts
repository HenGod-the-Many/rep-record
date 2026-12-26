import type { Exercise, WorkoutDB } from './db';
import { logActivity } from './activities';
import { slotNow } from './dates';
import { ValidationError } from './errors';
import { findSession, finishSession, startOrResume } from './logging';
import { addEntry } from './plans';
import { createDateWorkout } from './reschedule';
import { setSessionRoutine } from './routines';
import { addWorkoutToDate, checkDate, resolveDate } from './schedule';
import { DEFAULT_TIME } from './seed';
import { startNow } from './startNow';

/** The Add button (W-34): put something on today or on a day gone by. */

/**
 * Open a saved workout, or an empty one (`planId` null), on a day. Today it
 * starts; an earlier day's is logged late. One planned that day and not done
 * yet is used as planned, not added twice.
 */
export async function openOn(db: WorkoutDB, date: string, today: string, planId: string | null): Promise<string> {
  if (date === today) return startNow(db, today, planId);
  checkDate(date);
  if (date > today) throw new ValidationError('That day is still to come. Plan it in the calendar.');
  const day = await resolveDate(db, date);
  if (planId) {
    const plannedTimes = day.workouts.filter((w) => w.planId === planId).map((w) => w.time);
    for (const time of plannedTimes) {
      if (!(await findSession(db, { date, planId, time, plannedTimes }))) return startOrResume(db, { date, planId, time, plannedTimes, today });
    }
  }
  const taken = new Set(day.workouts.filter((w) => w.planId === planId).map((w) => w.time));
  const time = [DEFAULT_TIME, 'noon', 'evening', 'night'].find((t) => !taken.has(t)) ?? '23:00';
  const id = planId ?? (await createDateWorkout(db, date, time));
  if (planId) await addWorkoutToDate(db, date, planId, time);
  const sessionId = await startOrResume(db, { date, planId: id, time, plannedTimes: [...taken, time], today });
  await db.sessions.update(sessionId, { startedNow: true }); // discarding it takes it off the day again
  return sessionId;
}

export interface CardioInput {
  exerciseId: string;
  seconds: number;
  distanceMi: number | null;
  effort: number | null;
  avgHr: number | null;
}

/** A run or ride already done, on today or an earlier day: a finished workout with just that in it. Returns its id. */
export async function addCardio(db: WorkoutDB, date: string, today: string, input: CardioInput): Promise<string> {
  checkDate(date);
  if (date > today) throw new ValidationError('That day is still to come.');
  const ex = await db.exercises.get(input.exerciseId);
  if (!ex) throw new ValidationError('That exercise no longer exists.');
  if (!Number.isFinite(input.seconds) || input.seconds <= 0) throw new ValidationError('Enter the minutes first.');
  // All of it or none of it: a wrong heart rate must not leave an empty workout behind.
  return db.transaction('rw', db.tables, async () => {
    const time = date === today ? slotNow() : DEFAULT_TIME;
    const planId = await createDateWorkout(db, date, time, ex.name);
    const minutes = Math.max(1, Math.round(input.seconds / 60));
    const slot = await addEntry(db, planId, ex.id, { targetSets: 1, repMin: minutes, repMax: minutes });
    const id = await startOrResume(db, { date, planId, time, plannedTimes: [time], today });
    await setSessionRoutine(db, id, 'warmup', null);
    await setSessionRoutine(db, id, 'cooldown', null);
    await logActivity(db, { sessionId: id, exerciseId: ex.id, planExerciseId: slot, seconds: input.seconds, distanceMi: input.distanceMi, difficulty: input.effort, avgHr: input.avgHr });
    await finishSession(db, id, input.seconds * 1000);
    await db.sessions.update(id, { startedNow: true, ...(date === today ? { startedAt: Date.now() - input.seconds * 1000 } : {}) });
    return id;
  });
}

/** Your activities, the ones done lately first. */
export async function activityChoices(db: WorkoutDB): Promise<Exercise[]> {
  const list = (await db.exercises.toArray()).filter((e) => e.kind === 'activity' && !e.archived);
  const dates = new Map((await db.sessions.toArray()).map((s) => [s.id, s.date]));
  const last = new Map<string, string>();
  for (const e of list) for (const l of await db.setLogs.where('exerciseId').equals(e.id).toArray()) {
    const d = dates.get(l.sessionId) ?? '';
    if (d > (last.get(e.id) ?? '')) last.set(e.id, d);
  }
  // Never done: in the order they came with the app, run and walk first.
  return list
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (last.get(b.e.id) ?? '').localeCompare(last.get(a.e.id) ?? '') || builtInAt(a.e.id) - builtInAt(b.e.id) || a.i - b.i)
    .map((x) => x.e);
}

const ORDER = ['activity-run', 'activity-walk', 'activity-bike', 'activity-hike', 'activity-swim', 'activity-row'];
const builtInAt = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
