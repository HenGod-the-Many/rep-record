import type { Exercise, WorkoutDB } from './db';
import { ValidationError } from './errors';
import { normalizeName } from './exercises';
import { LIBRARY, libraryEntry, type LibraryExercise, type Path } from './exerciseData';

/**
 * Using the exercise library (W-33). What you have is yours; the library is
 * everything else you could have. An exercise joins yours when you use it.
 */

/** An exercise to choose: one of yours, or one from the library that isn't yet. */
export interface Choice {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  kind: Exercise['kind'];
  /** Yours already. */
  mine: boolean;
  entry: LibraryExercise | undefined;
}

export const myChoice = (e: Exercise): Choice => ({ id: e.id, name: e.name, muscleGroup: e.muscleGroup, equipment: e.equipment, kind: e.kind, mine: true, entry: libraryEntry(e) });

/** The library's exercises you don't have. One you archived is offered again: choosing it brings it back. */
export function notMine(all: Exercise[]): Choice[] {
  const live = all.filter((e) => !e.archived);
  const ids = new Set(live.map((e) => e.id));
  const names = new Set(live.map((e) => normalizeName(e.name)));
  return LIBRARY.filter((l) => !ids.has(l.id) && !names.has(normalizeName(l.name))).map((l) => ({ id: l.id, name: l.name, muscleGroup: l.muscleGroup, equipment: l.equipment, kind: l.kind, mine: false, entry: l }));
}

/**
 * Make sure an exercise is among yours and return its id: one you have as it is,
 * one with the same name as in the library, or a new one from the library. An
 * archived one comes back.
 */
export async function takeExercise(db: WorkoutDB, id: string): Promise<string> {
  return db.transaction('rw', db.exercises, async () => {
    const l = LIBRARY.find((e) => e.id === id);
    const own = (await db.exercises.get(id)) ?? (l && (await db.exercises.filter((e) => normalizeName(e.name) === normalizeName(l.name)).first()));
    if (own) {
      if (own.archived) await db.exercises.update(own.id, { archived: false });
      return own.id;
    }
    if (!l) throw new ValidationError('That exercise no longer exists.');
    await db.exercises.add({
      id: l.id,
      name: l.name,
      muscleGroup: l.muscleGroup,
      equipment: l.equipment,
      kind: l.kind,
      archived: false,
      ...(l.kind === 'activity' ? { hasDistance: !!l.hasDistance, met: l.met } : {}),
    });
    return l.id;
  });
}

/* ---------- skills, step by step ---------- */

/** What a goal asks: "3 × 8 a side" is 3 sets of 8 in one workout, "30 s" one hold of 30 seconds. */
export function goalOf(text: string): { sets: number; reps: number } | { seconds: number } | null {
  const reps = /^(\d+) × (\d+)/.exec(text);
  if (reps) return { sets: Number(reps[1]), reps: Number(reps[2]) };
  const secs = /^(\d+) s/.exec(text);
  return secs ? { seconds: Number(secs[1]) } : null;
}

export interface PathPlace {
  /** The step to work on now; steps.length once every goal is met. */
  now: number;
  /** Steps you have logged at all, by position. */
  tried: Set<number>;
  /** Your exercise for each step, where you have one. */
  ids: (string | undefined)[];
}

/** Where you are on a path: the step after the last one whose goal you have met. */
export async function placeOnPath(db: WorkoutDB, path: Path): Promise<PathPlace> {
  const byName = new Map((await db.exercises.toArray()).map((e) => [normalizeName(e.name), e.id]));
  const ids = path.steps.map(([name]) => byName.get(normalizeName(name)));
  const tried = new Set<number>();
  let now = 0;
  for (let i = 0; i < path.steps.length; i++) {
    const id = ids[i];
    if (!id) continue;
    const logs = await db.setLogs.where('exerciseId').equals(id).toArray();
    if (!logs.length) continue;
    tried.add(i);
    // The last step has no goal written: doing it once is it.
    const goal = goalOf(path.steps[i][1]) ?? { sets: 1, reps: 1 };
    const most = (l: (typeof logs)[number], f: 'reps' | 'seconds') => l.parts.reduce((n, p) => n + (p[f] ?? 0), 0);
    let met = false;
    if ('seconds' in goal) met = logs.some((l) => most(l, 'seconds') >= goal.seconds);
    else {
      const good = new Map<string, number>(); // sets that count, by workout
      for (const l of logs) if (most(l, 'reps') >= goal.reps || (!path.steps[i][1] && most(l, 'seconds') > 0)) good.set(l.sessionId, (good.get(l.sessionId) ?? 0) + 1);
      met = [...good.values()].some((n) => n >= goal.sets);
    }
    if (met) now = i + 1;
  }
  return { now, tried, ids };
}
