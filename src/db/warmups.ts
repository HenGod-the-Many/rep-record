import type { Focus, RoutineKind, Warmup, WarmupMove, WorkoutDB } from './db';
import { ValidationError } from './errors';
import { newId } from './ids';
import { kindOf, type Part } from './routines';

/**
 * Making and changing routines: warm-ups (W-16), cool-downs and stretching
 * sessions (W-33). Each is a named, ordered list of moves with reps or a time.
 * Moves are plain text, so they never appear in history or records. Starting a
 * workout copies its warm-up and cool-down into the workout (routines.ts).
 */
export const KIND_NAME: Record<RoutineKind, string> = { warmup: 'warm-up', cooldown: 'cool-down', stretch: 'stretching session' };
const GONE = 'That routine no longer exists.';

function cleanName(name: string, what: string): string {
  const n = name.trim().replace(/\s+/g, ' ');
  if (!n) throw new ValidationError(`Give the ${what} a name.`);
  return n;
}

/** A move must have a name and exactly one of reps or seconds, a whole number above 0. */
export function checkMove(m: WarmupMove): WarmupMove {
  const name = cleanName(m.name, 'move');
  const hasReps = m.reps !== null && m.reps !== undefined;
  const hasSecs = m.seconds !== null && m.seconds !== undefined;
  if (hasReps === hasSecs) throw new ValidationError('Give the move either reps or a time.');
  const v = (hasReps ? m.reps : m.seconds) as number;
  if (!Number.isInteger(v) || v < 1) throw new ValidationError(hasReps ? 'Reps must be a whole number above 0.' : 'The time must be at least 1 second.');
  return { name, reps: hasReps ? v : null, seconds: hasSecs ? v : null, ...(m.eachSide ? { eachSide: true } : {}), ...(m.moveId ? { moveId: m.moveId } : {}) };
}

export async function listWarmups(db: WorkoutDB): Promise<Warmup[]> {
  return (await db.warmups.toArray()).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export async function createWarmup(db: WorkoutDB, name: string, kind: RoutineKind = 'warmup'): Promise<string> {
  const n = cleanName(name, KIND_NAME[kind]);
  const id = newId();
  await db.warmups.add({ id, name: n, kind, moves: [] });
  return id;
}

/** A copy to change, which comes up by itself nowhere until you say so. */
export async function duplicateWarmup(db: WorkoutDB, id: string): Promise<string> {
  return db.transaction('rw', db.warmups, async () => {
    const w = await db.warmups.get(id);
    if (!w) throw new ValidationError(GONE);
    const taken = new Set((await db.warmups.toArray()).map((x) => x.name));
    const base = `${w.name.replace(/ \(copy(?: \d+)?\)$/, '')} (copy)`;
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base.slice(0, -1)} ${n})`;
    const copy: Warmup = { ...w, id: newId(), name, moves: w.moves.map((m) => ({ ...m })) };
    delete copy.fits;
    await db.warmups.add(copy);
    return copy.id;
  });
}

export async function renameWarmup(db: WorkoutDB, id: string, name: string): Promise<void> {
  const n = cleanName(name, 'routine');
  if ((await db.warmups.update(id, { name: n })) === 0 && !(await db.warmups.get(id))) {
    throw new ValidationError(GONE);
  }
}

async function changeMoves(db: WorkoutDB, id: string, fn: (moves: WarmupMove[]) => WarmupMove[]): Promise<void> {
  await db.transaction('rw', db.warmups, async () => {
    const w = await db.warmups.get(id);
    if (!w) throw new ValidationError(GONE);
    await db.warmups.update(id, { moves: fn([...w.moves]) });
  });
}

export async function addMove(db: WorkoutDB, id: string, move: WarmupMove): Promise<void> {
  const m = checkMove(move);
  await changeMoves(db, id, (moves) => [...moves, m]);
}

export async function updateMove(db: WorkoutDB, id: string, index: number, move: WarmupMove): Promise<void> {
  const m = checkMove(move);
  await changeMoves(db, id, (moves) => {
    if (!moves[index]) throw new ValidationError('That move no longer exists.');
    moves[index] = m;
    return moves;
  });
}

export async function removeMove(db: WorkoutDB, id: string, index: number): Promise<void> {
  await changeMoves(db, id, (moves) => moves.filter((_, i) => i !== index));
}

/** Move a move up (-1) or down (+1). Moving past either end does nothing. */
export async function reorderMove(db: WorkoutDB, id: string, index: number, direction: -1 | 1): Promise<void> {
  await changeMoves(db, id, (moves) => {
    const to = index + direction;
    if (to < 0 || to >= moves.length || !moves[index]) return moves;
    [moves[index], moves[to]] = [moves[to], moves[index]];
    return moves;
  });
}

/** Names of the plans a routine was picked for (for the delete confirm). One-date copies are left out. */
export async function plansUsingWarmup(db: WorkoutDB, id: string): Promise<string[]> {
  return (await db.plans.filter((p) => (p.warmupId === id || p.cooldownId === id) && !p.hidden).toArray()).map((p) => p.name).sort();
}

/** Delete a routine. A plan (or one-date copy) it was picked for goes back to the one that fits. Past workouts keep their copy. */
export async function deleteWarmup(db: WorkoutDB, id: string): Promise<void> {
  await db.transaction('rw', db.warmups, db.plans, async () => {
    await db.plans
      .filter((p) => p.warmupId === id || p.cooldownId === id)
      .modify((p) => {
        if (p.warmupId === id) delete p.warmupId;
        if (p.cooldownId === id) delete p.cooldownId;
      });
    await db.warmups.delete(id);
  });
}

/** Pick a plan's warm-up or cool-down: a routine, null for none, undefined for the one that fits. */
export async function setPlanRoutine(db: WorkoutDB, planId: string, part: Part, routineId: string | null | undefined): Promise<void> {
  await db.transaction('rw', db.plans, db.warmups, async () => {
    const plan = await db.plans.get(planId);
    if (!plan) throw new ValidationError('That workout no longer exists.');
    if (routineId && !(await db.warmups.get(routineId))) throw new ValidationError(GONE);
    // On a one-date copy the pick is that date's own; it stops following the plan.
    const own = plan.hidden ? true : undefined;
    await db.plans.update(planId, part === 'warmup' ? { warmupId: routineId, warmupChosen: own } : { cooldownId: routineId, cooldownChosen: own });
  });
}

/** The days a routine comes up on by itself; null = none. One routine a kind for each, so the last one set has it. */
export async function setWarmupFits(db: WorkoutDB, id: string, fits: Focus | null): Promise<void> {
  await db.transaction('rw', db.warmups, async () => {
    const w = await db.warmups.get(id);
    if (!w) throw new ValidationError(GONE);
    if (fits) await db.warmups.filter((x) => x.id !== id && x.fits === fits && kindOf(x) === kindOf(w)).modify((x) => void delete x.fits);
    await db.warmups.update(id, { fits: fits ?? undefined });
  });
}

export const REST_BETWEEN = [0, 5, 10, 15, 20, 30, 45, 60];

/** Rest between moves, in seconds. */
export async function setWarmupRest(db: WorkoutDB, id: string, seconds: number): Promise<void> {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 600) throw new ValidationError('The rest should be between 0 and 10 minutes.');
  if (!(await db.warmups.get(id))) throw new ValidationError(GONE);
  await db.warmups.update(id, { restSeconds: seconds || undefined });
}

/** How many times through the moves (W-19): a whole number from 1 to 10. */
export async function setWarmupRounds(db: WorkoutDB, id: string, rounds: number): Promise<void> {
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 10) throw new ValidationError('Rounds must be a whole number from 1 to 10.');
  if (!(await db.warmups.get(id))) throw new ValidationError(GONE);
  await db.warmups.update(id, { rounds });
}

/** "10 reps", "2 min", "45 s", "1 min 30 s", and "8 each side", "30 s each side". */
export function moveAmount(m: WarmupMove): string {
  const each = m.eachSide ? ' each side' : '';
  if (m.reps !== null) return each ? `${m.reps}${each}` : `${m.reps} ${m.reps === 1 ? 'rep' : 'reps'}`;
  const s = m.seconds ?? 0;
  const min = Math.floor(s / 60);
  const sec = s % 60;
  return `${[min ? `${min} min` : '', sec || !min ? `${sec} s` : ''].filter(Boolean).join(' ')}${each}`;
}
