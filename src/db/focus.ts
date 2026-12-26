import type { ExerciseKind, Focus } from './db';
import { isSkill } from './exerciseData';

/**
 * What a workout mostly trains, from its exercises (W-33). It decides which
 * warm-up and cool-down come up, so a day whose exercises change gets the right
 * one without anyone choosing.
 */
export interface FocusEntry {
  name: string;
  muscleGroup: string;
  equipment: string;
  kind: ExerciseKind;
  sets: number;
}

const PUSH = new Set(['chest', 'shoulders', 'triceps']);
const PULL = new Set(['back', 'traps', 'biceps', 'forearms']);
const LEGS = new Set(['quads', 'hamstrings', 'glutes', 'inner thighs', 'calves']);
/** Trained with nothing but yourself and something to hang from. */
const OWN_WEIGHT = new Set(['bodyweight', 'rings']);

/** Shoulder exercises that pull: they sit in most people's back day. */
const PULLS_ANYWAY = /rear delt|face pull|y raise/i;

export const FOCUS_NAME: Record<Focus, string> = {
  push: 'Push days',
  pull: 'Pull days',
  legs: 'Leg days',
  upper: 'Upper-body days',
  whole: 'Whole-body days',
  calisthenics: 'Calisthenics days',
  skills: 'Skill days',
  kettlebell: 'Kettlebell days',
  cardio: 'Cardio days',
};
export const FOCUSES = Object.keys(FOCUS_NAME) as Focus[];

/** Null when there is nothing in it to go by. */
export function focusOf(list: FocusEntry[]): Focus | null {
  const activities = list.filter((e) => e.kind === 'activity');
  const work = list.filter((e) => e.kind !== 'activity');
  if (!work.length) {
    if (!activities.length) return null;
    const named = (n: string) => activities.some((e) => e.name.toLowerCase().includes(n));
    return named('calisthenics') ? 'calisthenics' : named('kettlebell') ? 'kettlebell' : 'cardio';
  }
  const sum = (test: (e: FocusEntry) => boolean) => work.reduce((n, e) => n + (test(e) ? Math.max(1, e.sets) : 0), 0);
  const all = sum(() => true);
  if (sum((e) => isSkill(e.name)) >= all / 4) return 'skills';
  if (sum((e) => e.equipment.toLowerCase().includes('kettlebell')) > all / 2) return 'kettlebell';

  const muscle = (e: FocusEntry) => e.muscleGroup.trim().toLowerCase();
  const pulls = (e: FocusEntry) => PULL.has(muscle(e)) || PULLS_ANYWAY.test(e.name);
  const legs = sum((e) => LEGS.has(muscle(e)));
  const pull = sum(pulls);
  const push = sum((e) => PUSH.has(muscle(e)) && !pulls(e));
  const upper = push + pull;
  // Abs and lower back go with any day; "Full body" moves count for both halves.
  const both = sum((e) => muscle(e) === 'full body');
  const own = sum((e) => OWN_WEIGHT.has(e.equipment.trim().toLowerCase())) >= all * 0.7;
  if (!legs && !upper && !both) return own ? 'calisthenics' : 'whole';
  const share = legs / (legs + upper + both * 2);
  if (both <= (legs + upper) / 4) {
    if (share >= 0.65) return 'legs';
    if (own) return 'calisthenics';
    if (share <= 0.2) return push >= upper * 0.7 ? 'push' : pull >= upper * 0.7 ? 'pull' : 'upper';
  }
  return own ? 'calisthenics' : 'whole';
}

/** With no routine for a focus, the nearest one that has: a push day takes an upper-body warm-up. */
export const NEAREST: Record<Focus, Focus[]> = {
  push: ['push', 'upper', 'whole'],
  pull: ['pull', 'upper', 'whole'],
  legs: ['legs', 'whole'],
  upper: ['upper', 'whole'],
  whole: ['whole'],
  calisthenics: ['calisthenics', 'whole'],
  skills: ['skills', 'calisthenics', 'whole'],
  kettlebell: ['kettlebell', 'whole'],
  cardio: ['cardio'],
};
