import type { Exercise, Plan, PlanExercise, Warmup } from './db';
import { BUILT_IN_ACTIVITIES } from './activityData';

/**
 * Ready-made general sessions (W-27, R-18.1 to R-18.4): a calisthenics and a
 * kettlebell workout, each one activity logged by duration, and a warm-up for
 * each. Fixed ids, so the first-launch seed, the version-8 upgrade and restored
 * backups agree. Added once: a new install through the seed, existing data
 * through the version-8 upgrade. Anything already there with the same name is
 * left alone, and something deleted later is not added back.
 */

/** Target minutes for both general workouts (answer 3). */
export const GENERAL_TARGET_MIN = 30;

export const GENERAL_WORKOUTS = [
  { planId: 'plan-general-calisthenics', name: 'Calisthenics (general)', activityId: 'activity-calisthenics' },
  { planId: 'plan-general-kettlebell', name: 'Kettlebell (general)', activityId: 'activity-kettlebell' },
];

/**
 * The two warm-ups as version 8 first added them (answer 4), still made this way
 * when old data passes through version 8. Version 9 replaces them (routineData.ts).
 */
export const GENERAL_WARMUPS: Warmup[] = [
  {
    id: 'warmup-calisthenics',
    name: 'Calisthenics warm-up',
    moves: [
      { name: 'Arm circles', reps: null, seconds: 30 },
      { name: 'Leg swings (each side)', reps: 10, seconds: null },
      { name: 'Cat-cow', reps: 8, seconds: null },
      { name: 'Inchworms', reps: 5, seconds: null },
      { name: 'Bodyweight squats', reps: 10, seconds: null },
      { name: 'Scapular push-ups', reps: 10, seconds: null },
      { name: 'Glute bridges', reps: 10, seconds: null },
    ],
  },
  {
    id: 'warmup-kettlebell',
    name: 'Kettlebell warm-up',
    moves: [
      { name: 'Arm circles', reps: null, seconds: 30 },
      { name: 'Hip hinges (no weight)', reps: 10, seconds: null },
      { name: 'Halos (each way)', reps: 5, seconds: null },
      { name: 'Goblet squats (light)', reps: 8, seconds: null },
      { name: 'Deadlifts (light)', reps: 8, seconds: null },
      { name: 'Swings (light)', reps: 10, seconds: null },
    ],
  },
];

type Table<T> = {
  toArray(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  add(row: T): Promise<unknown>;
};

const key = (name: string) => name.trim().toLowerCase();

/**
 * Add the general workouts and warm-ups that are missing. Each workout uses its
 * built-in activity, or an activity of yours with the same name; with neither,
 * that workout is skipped. Callers run this once (seed or upgrade).
 */
export async function addGeneralSessions(t: {
  exercises: Table<Exercise>;
  plans: Table<Plan>;
  planExercises: Table<PlanExercise>;
  warmups: Table<Warmup>;
}): Promise<void> {
  const exercises = await t.exercises.toArray();
  const plans = new Set((await t.plans.toArray()).filter((p) => !p.hidden).map((p) => key(p.name)));
  const warmups = new Set((await t.warmups.toArray()).map((w) => key(w.name)));
  for (const w of GENERAL_WORKOUTS) {
    if (plans.has(key(w.name)) || (await t.plans.get(w.planId))) continue;
    const builtIn = BUILT_IN_ACTIVITIES.find((a) => a.id === w.activityId)!;
    const activity =
      exercises.find((e) => e.id === w.activityId) ?? exercises.find((e) => e.kind === 'activity' && key(e.name) === key(builtIn.name));
    if (!activity) continue;
    await t.plans.add({ id: w.planId, name: w.name, notes: '' });
    await t.planExercises.add({
      id: `${w.planId}-1`,
      planId: w.planId,
      exerciseId: activity.id,
      order: 0,
      targetSets: 1,
      repMin: GENERAL_TARGET_MIN,
      repMax: GENERAL_TARGET_MIN,
      alternateIds: [],
      targetDistanceMi: null,
      note: '',
    });
  }
  for (const w of GENERAL_WARMUPS) {
    if (warmups.has(key(w.name)) || (await t.warmups.get(w.id))) continue;
    await t.warmups.add({ ...w, moves: w.moves.map((m) => ({ ...m })) });
  }
}
