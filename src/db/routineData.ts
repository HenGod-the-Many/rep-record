import type { Focus, RoutineKind, Warmup, WarmupMove } from './db';
import { moveById } from './moveData';

/**
 * Ready-made warm-ups, cool-downs and stretching sessions (W-33). They are added
 * once as ordinary routines, so every one can be changed, copied or deleted.
 * `fits` is the kind of day a routine comes up on by itself.
 *
 * Warm-ups go from easy movement, through the joints the day needs, to waking up
 * the muscles, and end with a light set. Cool-downs hold each stretch 30 to 45 s.
 */

/** "arm-circles", or with its own dose: "arm-circles 45s", "cat-cow 6". */
export function movesFrom(list: string[]): WarmupMove[] {
  return list.map((text) => {
    const [id, dose] = text.split(' ');
    const m = moveById(id);
    if (!m) throw new Error(`Unknown move "${id}"`);
    const n = dose ? parseInt(dose, 10) : null;
    const timed = dose ? dose.endsWith('s') : m.seconds !== null;
    return {
      name: m.name,
      reps: timed ? null : (n ?? m.reps),
      seconds: timed ? (n ?? m.seconds) : null,
      ...(m.eachSide ? { eachSide: true } : {}),
      moveId: m.id,
    };
  });
}

const make = (kind: RoutineKind, id: string, name: string, fits: Focus | undefined, list: string[], rounds?: number): Warmup => ({
  id,
  name,
  kind,
  ...(fits ? { fits } : {}),
  moves: movesFrom(list),
  ...(rounds ? { rounds } : {}),
});

export const PRESET_ROUTINES: Warmup[] = [
  /* ---------- before ---------- */
  make('warmup', 'warmup-push', 'Push warm-up', 'push', ['jumping-jacks', 'arm-circles', 'open-books 5', 'inchworms', 'pull-aparts', 'external-rotations 10', 'scap-push-ups', 'easy-push-ups 8', 'light-set']),
  make('warmup', 'warmup-pull', 'Pull warm-up', 'pull', ['jumping-jacks', 'cat-cow', 'thread-needle', 'pass-throughs', 'dead-hang', 'scap-pull-ups', 'band-face-pulls', 'hip-hinges', 'light-set']),
  make('warmup', 'warmup-legs', 'Leg warm-up', 'legs', ['high-knees', 'leg-swings', 'ankle-rocks', 'ninety-switches', 'glute-bridges', 'greatest-stretch 3', 'bodyweight-squats', 'pogos', 'light-set']),
  make('warmup', 'warmup-upper', 'Upper-body warm-up', 'upper', ['jumping-jacks', 'arm-circles', 'thread-needle', 'pull-aparts', 'scap-push-ups', 'dead-hang', 'scap-pull-ups 6', 'easy-push-ups 8', 'light-set']),
  make('warmup', 'warmup-whole', 'Whole-body warm-up', 'whole', ['high-knees', 'arm-circles', 'greatest-stretch 3', 'squat-to-stand', 'pull-aparts', 'glute-bridges', 'reverse-lunges', 'scap-push-ups', 'light-set']),
  make('warmup', 'warmup-calisthenics', 'Calisthenics warm-up', 'calisthenics', ['jumping-jacks', 'wrist-circles', 'arm-circles', 'leg-swings', 'cat-cow', 'inchworms', 'bodyweight-squats 10', 'scap-push-ups', 'scap-pull-ups', 'glute-bridges 10', 'hollow-ready']),
  make('warmup', 'warmup-skills', 'Skills warm-up', 'skills', ['jumping-jacks', 'wrist-circles', 'wrist-rocks', 'wrist-rocks-back', 'palm-pulses', 'pass-throughs', 'cat-cow 6', 'scap-push-ups', 'scap-pull-ups', 'hollow-ready', 'arch-ready', 'planche-lean-ready', 'wall-handstand-ready']),
  make('warmup', 'warmup-kettlebell', 'Kettlebell warm-up', 'kettlebell', ['jumping-jacks', 'arm-circles', 'greatest-stretch 3', 'hip-hinges', 'halos', 'goblet-light', 'light-deadlifts', 'light-swings']),
  make('warmup', 'warmup-cardio', 'Run and cardio warm-up', 'cardio', ['easy-walk', 'leg-swings', 'leg-swings-side', 'ankle-rocks', 'reverse-lunges', 'butt-kicks', 'a-skips', 'pogos']),
  make('warmup', 'warmup-quick', 'Quick warm-up', undefined, ['jumping-jacks 30s', 'arm-circles 20s', 'greatest-stretch 2', 'squat-to-stand 6', 'scap-push-ups 8']),

  /* ---------- after ---------- */
  make('cooldown', 'cooldown-push', 'Push cool-down', 'push', ['doorway-chest', 'cross-body', 'triceps-stretch', 'sleeper', 'puppy-pose', 'long-exhales']),
  make('cooldown', 'cooldown-pull', 'Pull cool-down', 'pull', ['lat-stretch', 'biceps-wall', 'forearm-under', 'upper-back-hug', 'neck-side', 'childs-pose', 'long-exhales']),
  make('cooldown', 'cooldown-legs', 'Leg cool-down', 'legs', ['hip-flexor', 'standing-quad', 'lying-hamstring', 'figure-four', 'butterfly', 'wall-calf', 'long-exhales']),
  make('cooldown', 'cooldown-upper', 'Upper-body cool-down', 'upper', ['doorway-chest', 'cross-body', 'triceps-stretch', 'lat-stretch', 'biceps-wall', 'forearm-under', 'childs-pose', 'long-exhales']),
  make('cooldown', 'cooldown-whole', 'Whole-body cool-down', 'whole', ['doorway-chest', 'cross-body', 'hip-flexor', 'lying-hamstring', 'figure-four', 'wall-calf', 'childs-pose', 'long-exhales']),
  make('cooldown', 'cooldown-calisthenics', 'Calisthenics cool-down', 'calisthenics', ['doorway-chest', 'lat-stretch', 'forearm-under', 'cobra', 'hip-flexor', 'forward-fold', 'childs-pose', 'long-exhales']),
  make('cooldown', 'cooldown-skills', 'Skills cool-down', 'skills', ['forearm-under', 'forearm-top', 'shoulder-extension', 'wall-shoulder-opener', 'biceps-wall', 'hip-flexor', 'pike 45s', 'long-exhales']),
  make('cooldown', 'cooldown-kettlebell', 'Kettlebell cool-down', 'kettlebell', ['forearm-under', 'cross-body', 'hip-flexor', 'lying-hamstring', 'figure-four', 'lying-twist', 'long-exhales']),
  make('cooldown', 'cooldown-cardio', 'Run and cardio cool-down', 'cardio', ['slow-walk', 'wall-calf', 'wall-calf-bent', 'standing-quad', 'hip-flexor', 'lying-hamstring', 'figure-four']),
  make('cooldown', 'cooldown-quick', 'Quick cool-down', undefined, ['doorway-chest', 'hip-flexor', 'forward-fold 30s', 'childs-pose 30s']),

  /* ---------- on their own ---------- */
  make('stretch', 'stretch-morning', 'Morning mobility', undefined, ['cat-cow', 'thread-needle', 'down-up-dog', 'greatest-stretch', 'ninety-switches', 'adductor-rocks', 'squat-hold-ready', 'squat-reach', 'wrist-rocks', 'shoulder-circles-slow']),
  make('stretch', 'stretch-desk', 'After a day of sitting', undefined, ['open-books', 'hip-flexor 45s', 'glute-bridges', 'bench-extension', 'doorway-chest 45s', 'neck-side', 'figure-four 45s']),
  make('stretch', 'stretch-whole', 'Whole-body stretch', undefined, ['down-dog', 'lizard', 'half-split', 'pigeon', 'butterfly', 'couch-stretch', 'puppy-pose', 'lying-twist', 'long-exhales']),
  make('stretch', 'stretch-hips', 'Deep hips', undefined, ['hip-circles', 'adductor-rocks', 'ninety-hold', 'couch-stretch 60s', 'pigeon 60s', 'frog', 'squat-hold', 'happy-baby']),
  make('stretch', 'stretch-front-split', 'Front split session', undefined, ['leg-swings', 'lunge-pulses', 'elephant-walks', 'half-split', 'lizard', 'couch-stretch 60s', 'front-split-blocks', 'front-split']),
  make('stretch', 'stretch-pancake', 'Pancake and middle split session', undefined, ['leg-swings-side', 'adductor-rocks', 'cossacks-ready', 'horse-stance', 'frog', 'pancake-good-mornings', 'pancake-pnf', 'pancake', 'middle-split']),
  make('stretch', 'stretch-pike', 'Pike and compression session', undefined, ['toy-soldiers', 'elephant-walks', 'jefferson-light', 'lying-hamstring 45s', 'pike-pnf', 'pike', 'leg-lift-compressions', 'down-dog']),
  make('stretch', 'stretch-bridge', 'Shoulders and bridge session', undefined, ['cat-cow-slow', 'pass-throughs', 'wall-shoulder-opener', 'puppy-pose 60s', 'shoulder-extension', 'couch-stretch', 'segmented-bridge', 'bridge-feet-up', 'bridge-hold', 'childs-pose']),
];

/** The two warm-ups from W-27 as they were first made. One still like this takes the new version. */
const FIRST_MADE: Record<string, string> = {
  'warmup-calisthenics': 'Arm circles 30s|Leg swings (each side) 10|Cat-cow 8|Inchworms 5|Bodyweight squats 10|Scapular push-ups 10|Glute bridges 10',
  'warmup-kettlebell': 'Arm circles 30s|Hip hinges (no weight) 10|Halos (each way) 5|Goblet squats (light) 8|Deadlifts (light) 8|Swings (light) 10',
};
const asText = (moves: WarmupMove[]) => moves.map((m) => `${m.name} ${m.seconds !== null ? `${m.seconds}s` : m.reps}`).join('|');

type Table<T> = { toArray(): Promise<T[]>; put(row: T): Promise<unknown> };
const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Add the ready-made routines that are missing. Run once: by the seed on a new
 * install, by the version-9 upgrade on existing data. A routine of yours with
 * the same name is left as it is; so is one of the first two if you changed it.
 */
export async function addRoutines(t: { warmups: Table<Warmup> }): Promise<void> {
  const all = await t.warmups.toArray();
  const byId = new Map(all.map((w) => [w.id, w]));
  const names = new Set(all.map((w) => key(w.name)));
  for (const p of PRESET_ROUTINES) {
    const own = byId.get(p.id);
    const fresh = { ...p, moves: p.moves.map((m) => ({ ...m })) };
    if (!own) {
      if (!names.has(key(p.name))) await t.warmups.put(fresh);
    } else if (own.kind === undefined) {
      const untouched = (own.rounds ?? 1) === 1 && asText(own.moves) === FIRST_MADE[p.id];
      await t.warmups.put(untouched ? { ...fresh, name: own.name } : { ...own, kind: p.kind, ...(p.fits ? { fits: p.fits } : {}) });
    }
  }
}
