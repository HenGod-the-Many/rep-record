import type { Focus, Plan, PlanExercise, RoutineKind, Session, Warmup, WarmupMove, WorkoutDB } from './db';
import { ValidationError } from './errors';
import { focusOf, NEAREST } from './focus';

/**
 * Which warm-up and cool-down a workout gets (W-33), and what a workout keeps of
 * them. A plan can name one, name none, or say nothing: then it is the one that
 * fits what the day trains.
 */
export type Part = 'warmup' | 'cooldown';

const AUTO_KEY = 'fitRoutines';

/** Whether a workout with none picked gets the one that fits. On unless switched off in Settings. */
export async function fitsByItself(db: WorkoutDB): Promise<boolean> {
  return (await db.settings.get(AUTO_KEY))?.value !== false;
}
export async function setFitsByItself(db: WorkoutDB, on: boolean): Promise<void> {
  await db.settings.put({ key: AUTO_KEY, value: on });
}

export const kindOf = (w: Pick<Warmup, 'kind'>): RoutineKind => w.kind ?? 'warmup';

/**
 * What was picked for a plan: a routine's id, null for none, undefined for the
 * one that fits. A one-date copy follows the plan it came from, so a warm-up
 * attached to that plan later still arrives, unless one was picked for that date
 * (hotfix v0.12.1).
 */
export async function pickedFor(db: WorkoutDB, plan: Plan, part: Part): Promise<string | null | undefined> {
  const id = (p: Plan) => (part === 'warmup' ? p.warmupId : p.cooldownId);
  const chosen = part === 'warmup' ? plan.warmupChosen : plan.cooldownChosen;
  if (plan.hidden && plan.sourcePlanId && !chosen) {
    const source = await db.plans.get(plan.sourcePlanId);
    if (source) return id(source);
  }
  return id(plan);
}

/** What these exercises mostly train. */
export async function focusOfEntries(db: WorkoutDB, entries: Pick<PlanExercise, 'id' | 'exerciseId' | 'targetSets'>[], swaps: Session['swaps'] = {}): Promise<Focus | null> {
  const rows = await db.exercises.bulkGet(entries.map((e) => swaps[e.id] ?? e.exerciseId));
  return focusOf(rows.flatMap((ex, i) => (ex ? [{ ...ex, sets: entries[i].targetSets }] : [])));
}

/** The routine that comes up by itself for a focus, or the nearest one. */
export function bestFit(all: Warmup[], part: Part, focus: Focus | null): Warmup | undefined {
  if (!focus) return undefined;
  const list = all.filter((w) => kindOf(w) === part && w.fits && w.moves.length).sort((a, b) => a.name.localeCompare(b.name));
  for (const f of NEAREST[focus]) {
    const w = list.find((x) => x.fits === f);
    if (w) return w;
  }
  return undefined;
}

export interface RoutineFor {
  routine: Warmup | undefined;
  /** Nobody picked it: it fits. */
  fitted: boolean;
}

/** The warm-up or cool-down for a plan with these exercises. */
export async function routineFor(db: WorkoutDB, plan: Plan | undefined, part: Part, entries: Pick<PlanExercise, 'id' | 'exerciseId' | 'targetSets'>[], opts: { fit?: boolean; swaps?: Session['swaps'] } = {}): Promise<RoutineFor> {
  const picked = plan ? await pickedFor(db, plan, part) : undefined;
  if (picked === null) return { routine: undefined, fitted: false };
  const own = picked ? await db.warmups.get(picked) : undefined;
  if (own) return { routine: own, fitted: false };
  if (opts.fit === false || !(await fitsByItself(db))) return { routine: undefined, fitted: true };
  return { routine: bestFit(await db.warmups.toArray(), part, await focusOfEntries(db, entries, opts.swaps)), fitted: true };
}

/* ---------- in a workout ---------- */

/** A workout's own copy of its warm-up or cool-down. */
export interface SessionRoutine {
  name: string;
  moves: WarmupMove[];
  checked: number[];
  rounds: number;
  rest: number;
}

const PART_NAME: Record<Part, string> = { warmup: 'Warm-up', cooldown: 'Cool-down' };

export function sessionRoutine(s: Session, part: Part): SessionRoutine {
  return part === 'warmup'
    ? { name: s.warmupName ?? PART_NAME.warmup, moves: s.warmupMoves ?? [], checked: s.warmupChecked ?? [], rounds: s.warmupRounds ?? 1, rest: s.warmupRest ?? 0 }
    : { name: s.cooldownName ?? PART_NAME.cooldown, moves: s.cooldownMoves ?? [], checked: s.cooldownChecked ?? [], rounds: s.cooldownRounds ?? 1, rest: s.cooldownRest ?? 0 };
}

export const routineTotal = (r: Pick<SessionRoutine, 'moves' | 'rounds'>) => r.moves.length * r.rounds;
/** Moves ticked. Positions past the end (from a longer routine) don't count. */
export const routineDone = (r: SessionRoutine) => new Set(r.checked.filter((i) => i >= 0 && i < routineTotal(r))).size;

/** The session fields for a routine, nothing ticked. */
export function routineFields(part: Part, { routine: w, fitted }: RoutineFor): Partial<Session> {
  const moves = w ? w.moves.map((m) => ({ ...m })) : [];
  const rounds = w?.rounds ?? 1;
  return part === 'warmup'
    ? { warmupName: w?.name, warmupMoves: moves, warmupChecked: [], warmupRounds: rounds, warmupRest: w?.restSeconds ?? 0, warmupFitted: fitted }
    : { cooldownName: w?.name, cooldownMoves: moves, cooldownChecked: [], cooldownRounds: rounds, cooldownRest: w?.restSeconds ?? 0, cooldownFitted: fitted };
}

async function changeChecked(db: WorkoutDB, sessionId: string, part: Part, change: (checked: Set<number>) => void): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId);
    if (!s) throw new ValidationError('That workout no longer exists.');
    const checked = new Set(sessionRoutine(s, part).checked);
    change(checked);
    const next = [...checked].sort((a, b) => a - b);
    await db.sessions.update(sessionId, part === 'warmup' ? { warmupChecked: next } : { cooldownChecked: next });
  });
}

/** One tap on a move in a workout: ticks it, or takes the tick off. Saved at once. */
export const toggleMove = (db: WorkoutDB, sessionId: string, part: Part, index: number) =>
  changeChecked(db, sessionId, part, (c) => {
    if (!c.delete(index)) c.add(index);
  });
/** A move done, or not done after all. */
export const tickMove = (db: WorkoutDB, sessionId: string, part: Part, index: number, done = true) =>
  changeChecked(db, sessionId, part, (c) => {
    if (done) c.add(index);
    else c.delete(index);
  });

/** Use another routine (or none) in this workout only. */
export async function setSessionRoutine(db: WorkoutDB, sessionId: string, part: Part, routineId: string | null): Promise<void> {
  await db.transaction('rw', db.sessions, db.warmups, async () => {
    const w = routineId ? await db.warmups.get(routineId) : undefined;
    if (routineId && !w) throw new ValidationError('That routine no longer exists.');
    await db.sessions.update(sessionId, { ...routineFields(part, { routine: w, fitted: false }), ...(part === 'warmup' ? { warmupChosen: true } : { cooldownChosen: true }) });
  });
}
