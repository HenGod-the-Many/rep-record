import type { DateOverride, Exercise, ExerciseKind, PlanExercise, Session, SetLog, SetPart, WorkoutDB } from './db';
import { ValidationError } from './errors';
import { newId } from './ids';
import { localTimestamp } from './dates';
import { startingTargets } from './exerciseData';
import { getEntries } from './plans';
import { resolveDate, setDateWorkouts } from './schedule';
import { routineDone, routineFields, routineFor, sessionRoutine, type Part } from './routines';

/* ---------- sessions ---------- */

export interface StartInput {
  date: string;
  planId: string;
  time: string;
  /**
   * The times this plan is planned at on that date. A session whose time is no
   * longer among them (the workout's time was changed) is resumed rather than
   * a second one started.
   */
  plannedTimes?: string[];
  /** Today's date. When `date` is earlier, the workout is being logged after the day (W-31). */
  today?: string;
}

/** The session for this planned workout on this date, if one was started. */
export async function findSession(db: WorkoutDB, input: StartInput): Promise<Session | undefined> {
  const same = await db.sessions.where('[date+planId]').equals([input.date, input.planId]).toArray();
  const exact = same.find((s) => s.time === input.time);
  if (exact) return exact;
  const planned = new Set(input.plannedTimes ?? [input.time]);
  return same.find((s) => !planned.has(s.time));
}

/** What choosing a workout's warm-up and cool-down reads. */
const routineTables = (db: WorkoutDB) => [db.sessions, db.plans, db.planExercises, db.exercises, db.warmups, db.setLogs, db.settings];

/**
 * Bring an unfinished workout's warm-up and cool-down up to date. One that is
 * missing takes what was attached since Start (hotfix v0.12.1); one that came up
 * by itself follows the workout as it is now, exercises added on the way
 * included (W-33). One you picked, or began, stays as it is, and a warm-up stays
 * once a set is logged. Run whenever the workout is opened.
 */
export async function topUpRoutines(db: WorkoutDB, sessionId: string): Promise<void> {
  await db.transaction('rw', routineTables(db), async () => {
    const s = await db.sessions.get(sessionId);
    if (!s || s.finishedAt !== null) return;
    const plan = s.planId ? await db.plans.get(s.planId) : undefined;
    const opts = { fit: !s.loggedLater, swaps: s.swaps };
    const change: Partial<Session> = {};
    const refresh = async (part: Part, entries: PlanExercise[]) => {
      const now = sessionRoutine(s, part);
      const [chosen, fitted] = part === 'warmup' ? [s.warmupChosen, s.warmupFitted] : [s.cooldownChosen, s.cooldownFitted];
      if (chosen || (now.moves.length && !fitted) || routineDone(now)) return;
      const found = await routineFor(db, plan, part, entries, opts);
      if (JSON.stringify(found.routine?.moves ?? []) !== JSON.stringify(now.moves) || found.fitted !== !!fitted) Object.assign(change, routineFields(part, found));
    };
    // What a workout made up on the spot will train isn't known at its start, so only the plan's exercises count here.
    if (plan && !(await db.setLogs.where('sessionId').equals(s.id).count())) await refresh('warmup', await getEntries(db, plan.id));
    await refresh('cooldown', await sessionEntries(db, s));
    if (Object.keys(change).length) await db.sessions.update(s.id, change);
  });
}

/** Start a workout, or resume it if it was already started that day. Returns the session id. */
export async function startOrResume(db: WorkoutDB, input: StartInput): Promise<string> {
  return db.transaction('rw', routineTables(db), async () => {
    const existing = await findSession(db, input);
    if (existing) {
      if (existing.time !== input.time) await db.sessions.update(existing.id, { time: input.time });
      await topUpRoutines(db, existing.id);
      return existing.id;
    }
    const plan = await db.plans.get(input.planId);
    if (!plan) throw new ValidationError('That workout no longer exists.');
    const id = newId();
    const later = input.today !== undefined && input.date < input.today;
    // A day filled in afterwards only gets what was picked for it by hand.
    const entries = await getEntries(db, plan.id);
    const warmup = await routineFor(db, plan, 'warmup', entries, { fit: !later });
    const cooldown = await routineFor(db, plan, 'cooldown', entries, { fit: !later });
    await db.sessions.add({
      id,
      date: input.date,
      time: input.time,
      planId: input.planId,
      planName: plan.name,
      splitId: null,
      journalNote: '',
      startedAt: later ? localTimestamp(input.date, input.time) : Date.now(),
      finishedAt: null,
      ...(later ? { loggedLater: true } : {}),
      swaps: {},
      ...routineFields('warmup', warmup),
      ...routineFields('cooldown', cooldown),
    });
    return id;
  });
}

/**
 * Finish a workout. One logged after the day (W-31) has no real times, so it
 * takes `estimateMs` as its time (Edit time still changes it).
 */
export async function finishSession(db: WorkoutDB, sessionId: string, estimateMs?: number): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId);
    if (s?.loggedLater) {
      const ms = s.timeOverrideMs ?? estimateMs;
      await db.sessions.update(sessionId, { finishedAt: s.startedAt + (ms ?? 0), ...(ms ? { timeOverrideMs: Math.round(ms) } : {}) });
      return;
    }
    // A pause still open at Finish ends there.
    const pauses = s?.pauses?.map((p) => (p.to === null ? { ...p, to: now } : p));
    await db.sessions.update(sessionId, pauses ? { finishedAt: now, pauses } : { finishedAt: now });
  });
}

/* ---------- times set by hand (W-26) ---------- */

async function finishedSession(db: WorkoutDB, sessionId: string): Promise<Session> {
  const s = await db.sessions.get(sessionId);
  if (!s) throw new Error('No such workout');
  if (s.finishedAt === null) throw new Error('A time can be set by hand only on a finished workout');
  return s;
}

/** Set a finished workout's time by hand, in ms; null clears it and the worked-out time comes back. */
export async function setWorkoutTime(db: WorkoutDB, sessionId: string, ms: number | null): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await finishedSession(db, sessionId);
    const next: Session = { ...s };
    if (ms === null) delete next.timeOverrideMs;
    else next.timeOverrideMs = Math.max(0, Math.round(ms));
    await db.sessions.put(next);
  });
}

/** Set one exercise's time in a finished workout by hand, in ms; null clears it. */
export async function setExerciseTime(db: WorkoutDB, sessionId: string, exerciseId: string, ms: number | null): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await finishedSession(db, sessionId);
    const overrides = { ...(s.exerciseTimeOverrides ?? {}) };
    if (ms === null) delete overrides[exerciseId];
    else overrides[exerciseId] = Math.max(0, Math.round(ms));
    const next: Session = { ...s };
    if (Object.keys(overrides).length) next.exerciseTimeOverrides = overrides;
    else delete next.exerciseTimeOverrides;
    await db.sessions.put(next);
  });
}

/* ---------- workout timer (W-25) ---------- */

/** The timer is paused: the last pause has not been resumed. */
export function isPaused(session: Pick<Session, 'pauses'>): boolean {
  const last = session.pauses?.[session.pauses.length - 1];
  return !!last && last.to === null;
}

/** Pause the workout timer. Does nothing if it is already paused. */
export async function pauseTimer(db: WorkoutDB, sessionId: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId);
    if (!s || isPaused(s)) return;
    await db.sessions.update(sessionId, { pauses: [...(s.pauses ?? []), { from: now, to: null }] });
  });
}

/** Resume the workout timer. Does nothing if it is not paused. */
export async function resumeTimer(db: WorkoutDB, sessionId: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId);
    if (!s || !isPaused(s)) return;
    const pauses = s.pauses!.slice();
    pauses[pauses.length - 1] = { ...pauses[pauses.length - 1], to: Math.max(now, pauses[pauses.length - 1].from) };
    await db.sessions.update(sessionId, { pauses });
  });
}

export async function reopenSession(db: WorkoutDB, sessionId: string): Promise<void> {
  await db.sessions.update(sessionId, { finishedAt: null });
}

/* ---------- unfinished, discarded (W-31) ---------- */

/** An unfinished workout stays "in progress" this long after it was started, so one left open overnight can still be picked up. */
export const OPEN_FOR_MS = 36 * 60 * 60 * 1000;

/** The workout in progress: the newest one started in the last day and a half and not finished. */
export async function activeSession(db: WorkoutDB, now = Date.now()): Promise<Session | null> {
  const open = await db.sessions
    .filter((s) => s.finishedAt === null && !s.loggedLater && s.startedAt > now - OPEN_FOR_MS)
    .toArray();
  return open.reduce<Session | null>((a, s) => (!a || s.startedAt > a.startedAt ? s : a), null);
}

export interface DiscardedSession {
  session: Session;
  logs: SetLog[];
  /** The day as it was, when starting this workout is what put it there. */
  day?: DateOverride;
}

/**
 * Remove a workout and its sets. One started on the spot also leaves the day,
 * so a mistake doesn't stay behind as a plan. Returns what was removed, so it
 * can be put back.
 */
export async function discardSession(db: WorkoutDB, sessionId: string): Promise<DiscardedSession | null> {
  return db.transaction('rw', [db.sessions, db.setLogs, db.dateOverrides, db.schedules, db.splits, db.splitDays, db.plans], async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return null;
    const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray();
    await db.setLogs.bulkDelete(logs.map((l) => l.id));
    await db.sessions.delete(sessionId);
    const day = session.startedNow ? await db.dateOverrides.get(session.date) : undefined;
    const at = day ? day.workouts.findIndex((w) => w.planId === session.planId && w.time === session.time) : -1;
    if (!day || at < 0) return { session, logs };
    const left = day.workouts.filter((_, i) => i !== at);
    // Nothing else changed by hand: the day goes back to the program, or to nothing.
    await db.dateOverrides.delete(day.date);
    const same = (a: DateOverride['workouts'], b: DateOverride['workouts']) => a.length === b.length && a.every((w, i) => w.planId === b[i].planId && w.time === b[i].time);
    if (!same((await resolveDate(db, day.date)).workouts, left)) await setDateWorkouts(db, day.date, left);
    return { session, logs, day };
  });
}

export async function restoreSession(db: WorkoutDB, gone: DiscardedSession): Promise<void> {
  await db.transaction('rw', [db.sessions, db.setLogs, db.dateOverrides], async () => {
    // Started again since: a second one in the same place would hide one of the two.
    const { date, planId, time } = gone.session;
    if (await db.sessions.where('date').equals(date).filter((s) => s.planId === planId && s.time === time).count()) {
      throw new ValidationError('That workout was started again, so the discarded one was not put back.');
    }
    await db.sessions.put(gone.session);
    await db.setLogs.bulkPut(gone.logs);
    if (gone.day) await db.dateOverrides.put(gone.day);
  });
}

/* ---------- exercises added to this workout only (W-31) ---------- */

/** A workout's slots: its plan's, then the exercises added to this workout only. */
export async function sessionEntries(db: WorkoutDB, session: Pick<Session, 'planId' | 'extraEntries'>): Promise<PlanExercise[]> {
  return [...(session.planId ? await getEntries(db, session.planId) : []), ...(session.extraEntries ?? [])];
}

/** Add an exercise to this workout only, at the end. Returns its slot id. */
export async function addExtraExercise(db: WorkoutDB, sessionId: string, exerciseId: string): Promise<string> {
  return db.transaction('rw', [db.sessions, db.exercises], async () => {
    const s = await db.sessions.get(sessionId);
    if (!s) throw new ValidationError('That workout no longer exists.');
    const ex = await db.exercises.get(exerciseId);
    if (!ex) throw new ValidationError('That exercise no longer exists.');
    const extras = s.extraEntries ?? [];
    const target = ex.kind === 'activity' ? { targetSets: 1, repMin: 30, repMax: 30 } : (startingTargets(ex) ?? { targetSets: 3, repMin: 8, repMax: 12 });
    const entry: PlanExercise = {
      id: newId(),
      planId: s.planId ?? s.id,
      exerciseId,
      // After every slot the plan has or may get.
      order: 10_000 + extras.reduce((m, e) => Math.max(m, e.order - 9_999), 0),
      ...target,
      alternateIds: [],
      note: '',
    };
    await db.sessions.update(sessionId, { extraEntries: [...extras, entry] });
    return entry.id;
  });
}

/** Take an added exercise back out. Refused once it has sets, so a set never loses its place. */
export async function removeExtraExercise(db: WorkoutDB, sessionId: string, slotId: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.setLogs], async () => {
    const s = await db.sessions.get(sessionId);
    if (!s) throw new ValidationError('That workout no longer exists.');
    const used = await db.setLogs.where('sessionId').equals(sessionId).filter((l) => l.planExerciseId === slotId).count();
    if (used) throw new ValidationError('Delete its sets first.');
    await db.sessions.update(sessionId, { extraEntries: (s.extraEntries ?? []).filter((e) => e.id !== slotId) });
  });
}

export async function sessionsOn(db: WorkoutDB, date: string): Promise<Session[]> {
  return db.sessions.where('date').equals(date).toArray();
}

/* ---------- session-only swap ---------- */

/** The exercise a plan slot uses in this session (the substitute, if swapped). */
export function activeExerciseId(session: Session, entry: PlanExercise): string {
  return session.swaps[entry.id] ?? entry.exerciseId;
}

/** Swap a slot's exercise for this session only. Swapping back to the plan's exercise clears the swap. */
export async function swapForSession(db: WorkoutDB, sessionId: string, entry: PlanExercise, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.exercises], async () => {
    const s = await db.sessions.get(sessionId);
    if (!s) throw new ValidationError('That workout no longer exists.');
    const ex = await db.exercises.get(exerciseId);
    if (!ex) throw new ValidationError('That exercise no longer exists.');
    const swaps = { ...s.swaps };
    if (exerciseId === entry.exerciseId) delete swaps[entry.id];
    else swaps[entry.id] = exerciseId;
    await db.sessions.update(sessionId, { swaps });
  });
}

/** Swap choices: the slot's alternates first, then the rest of the active library by name. */
export async function swapChoices(db: WorkoutDB, entry: PlanExercise, current: string): Promise<{ alternates: Exercise[]; others: Exercise[] }> {
  const all = await db.exercises.toArray();
  const byId = new Map(all.map((e) => [e.id, e]));
  const alternates = entry.alternateIds
    .map((id) => byId.get(id))
    .filter((e): e is Exercise => !!e && !e.archived && e.id !== current);
  const skip = new Set([current, ...alternates.map((e) => e.id)]);
  // An activity slot swaps to other activities; a lifting slot to lifting exercises.
  const slotIsActivity = byId.get(entry.exerciseId)?.kind === 'activity';
  const others = all
    .filter((e) => !e.archived && !skip.has(e.id) && (e.kind === 'activity') === slotIsActivity)
    .sort((a, b) => a.name.localeCompare(b.name));
  return { alternates, others };
}

/* ---------- as-run order (W-17) ---------- */

/**
 * The plan's slots in the order they were done in this workout: slots in the
 * session's saved order first, then any the order doesn't know (added to the
 * plan since) in plan order. Slots no longer in the plan drop out.
 */
export function orderedEntries(session: Session, entries: PlanExercise[]): PlanExercise[] {
  const order = session.slotOrder ?? [];
  if (order.length === 0) return entries;
  const byId = new Map(entries.map((e) => [e.id, e]));
  const listed = order.map((id) => byId.get(id)).filter((e): e is PlanExercise => !!e);
  const known = new Set(order);
  return [...listed, ...entries.filter((e) => !known.has(e.id))];
}

/**
 * The workout's slots as blocks: a single slot, or all the members of a
 * superset/circuit together at the place of the first one (W-19).
 */
export function workoutUnits(ordered: PlanExercise[]): PlanExercise[][] {
  const units: PlanExercise[][] = [];
  const byKey = new Map<string, PlanExercise[]>();
  for (const e of ordered) {
    if (!e.groupKey) {
      units.push([e]);
      continue;
    }
    const unit = byKey.get(e.groupKey);
    if (unit) unit.push(e);
    else {
      const u = [e];
      byKey.set(e.groupKey, u);
      units.push(u);
    }
  }
  // Members keep the plan's order inside their group.
  for (const u of byKey.values()) u.sort((a, b) => a.order - b.order);
  return units;
}

/**
 * Move a slot's block up (-1) or down (+1) in this workout only; a group moves
 * as one block. The plan keeps its order.
 */
export async function moveSlot(db: WorkoutDB, sessionId: string, entries: PlanExercise[], slotId: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId);
    if (!s) throw new ValidationError('That workout no longer exists.');
    const units = workoutUnits(orderedEntries(s, entries));
    const i = units.findIndex((u) => u.some((e) => e.id === slotId));
    const j = i + direction;
    if (i < 0 || j < 0 || j >= units.length) return;
    [units[i], units[j]] = [units[j], units[i]];
    await db.sessions.update(sessionId, { slotOrder: units.flat().map((e) => e.id) });
  });
}

/** Every target set of the slot is logged (an activity: it is logged once). */
export function slotDone(entry: PlanExercise, logs: SetLog[], kind: ExerciseKind): boolean {
  if (kind === 'activity') return logs.length > 0;
  return new Set(logs.map((l) => l.setNumber)).size >= Math.max(1, entry.targetSets);
}

/* ---------- set parts (pure) ---------- */

export const totalReps = (parts: SetPart[]) => parts.reduce((n, p) => n + (p.reps ?? 0), 0);

/**
 * Weight changed during the set: from rep `atRep` (1-based, counted across the
 * whole set) onward the weight is `newWeightLb`. Reps before it keep their
 * weight. E.g. 8 × 135, change at rep 6 to 115 -> 5 × 135 then 3 × 115.
 */
export function changeWeightAt(parts: SetPart[], atRep: number, newWeightLb: number): SetPart[] {
  const total = totalReps(parts);
  if (!Number.isInteger(atRep) || atRep < 1 || atRep > total) {
    throw new ValidationError(`Pick a rep from 1 to ${total}.`);
  }
  if (!Number.isFinite(newWeightLb) || newWeightLb < 0) throw new ValidationError('Enter the new weight.');
  const before: SetPart[] = [];
  let left = atRep - 1;
  for (const p of parts) {
    if (left <= 0) break;
    const r = Math.min(p.reps ?? 0, left);
    if (r > 0) before.push({ ...p, reps: r });
    left -= r;
  }
  const after: SetPart = { weightLb: newWeightLb, reps: total - (atRep - 1), seconds: null };
  return mergeSameWeight([...before, after]);
}

/** Set how many reps were done in total. Fewer trims from the end; more go on the last part. */
export function setTotalReps(parts: SetPart[], reps: number): SetPart[] {
  if (!Number.isInteger(reps) || reps < 1) throw new ValidationError('Reps must be a whole number of at least 1.');
  const out: SetPart[] = [];
  let left = reps;
  for (const p of parts) {
    if (left <= 0) break;
    const r = Math.min(p.reps ?? 0, left);
    if (r > 0) out.push({ ...p, reps: r });
    left -= r;
  }
  if (left > 0) {
    if (out.length === 0) out.push({ ...parts[0], reps: left });
    else out[out.length - 1] = { ...out[out.length - 1], reps: (out[out.length - 1].reps ?? 0) + left };
  }
  return out;
}

function mergeSameWeight(parts: SetPart[]): SetPart[] {
  const out: SetPart[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && last.weightLb === p.weightLb) out[out.length - 1] = { ...last, reps: (last.reps ?? 0) + (p.reps ?? 0) };
    else out.push({ ...p });
  }
  return out;
}

/** Above these a number is a typing slip ("1755" for 175.5), and one slip would sit in your records for good. */
export const MAX_WEIGHT_LB = 2500;
export const MAX_REPS = 1000;
export const MAX_SECONDS = 24 * 60 * 60;

/** A set's parts are complete enough, and believable enough, to log for this kind of exercise. */
export function checkParts(parts: SetPart[], kind: ExerciseKind): void {
  if (parts.length === 0) throw new ValidationError('A set needs at least one part.');
  for (const p of parts) {
    if (kind === 'timed' || kind === 'activity') {
      if (!p.seconds || p.seconds <= 0) throw new ValidationError(kind === 'activity' ? 'Enter the duration first.' : 'Enter the seconds first.');
      if (p.seconds > MAX_SECONDS) throw new ValidationError('That time is too long. Check the number.');
    } else {
      if (!p.reps || p.reps < 1 || !Number.isInteger(p.reps)) throw new ValidationError('Enter the reps first.');
      if (kind === 'weight' && (p.weightLb === null || p.weightLb < 0)) throw new ValidationError('Enter the weight first.');
      if (p.weightLb !== null && p.weightLb < 0) throw new ValidationError('Weight cannot be negative.');
      if (p.weightLb !== null && p.weightLb > MAX_WEIGHT_LB) throw new ValidationError('That weight is too high. Check the number.');
      if (p.reps > MAX_REPS) throw new ValidationError('That is too many reps. Check the number.');
    }
  }
}

function checkDifficulty(d: number | null): void {
  if (d !== null && (!Number.isInteger(d) || d < 1 || d > 10)) throw new ValidationError('Difficulty is 1 to 10.');
}

/* ---------- logging sets ---------- */

export interface LogInput {
  sessionId: string;
  exerciseId: string;
  planExerciseId: string | null;
  setNumber: number;
  parts: SetPart[];
  difficulty?: number | null;
  toFailure?: boolean;
}

/** The sets logged in this session for one exercise in one slot, by set number. */
export async function setsFor(db: WorkoutDB, sessionId: string, exerciseId: string, planExerciseId: string | null): Promise<SetLog[]> {
  const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray();
  return logs
    .filter((l) => l.exerciseId === exerciseId && l.planExerciseId === planExerciseId)
    .sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * Log a set and save it at once. Logging a set number that is already logged
 * replaces its values (a second tap never makes a duplicate).
 */
export async function logSet(db: WorkoutDB, input: LogInput): Promise<string> {
  return db.transaction('rw', [db.setLogs, db.exercises, db.sessions], async () => {
    const ex = await db.exercises.get(input.exerciseId);
    if (!ex) throw new ValidationError('That exercise no longer exists.');
    const session = await db.sessions.get(input.sessionId);
    if (!session) throw new ValidationError('That workout no longer exists.');
    checkParts(input.parts, ex.kind);
    checkDifficulty(input.difficulty ?? null);
    const existing = (await setsFor(db, input.sessionId, input.exerciseId, input.planExerciseId)).find(
      (l) => l.setNumber === input.setNumber,
    );
    const parts = input.parts.map((p) => ({ weightLb: p.weightLb, reps: p.reps, seconds: p.seconds }));
    if (existing) {
      await db.setLogs.update(existing.id, {
        parts,
        ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
        ...(input.toFailure !== undefined ? { toFailure: input.toFailure } : {}),
      });
      return existing.id;
    }
    // A new tick resumes a paused timer, so the set counts (Taylor, 2026-11-29).
    let now = Date.now();
    if (session.loggedLater) {
      // No real times here: a second after the last one keeps the sets in the order they were entered.
      const sofar = await db.setLogs.where('sessionId').equals(session.id).toArray();
      now = sofar.reduce((m, l) => Math.max(m, l.loggedAt), session.startedAt) + 1000;
    }
    if (isPaused(session)) {
      const pauses = session.pauses!.slice();
      pauses[pauses.length - 1] = { ...pauses[pauses.length - 1], to: Math.max(now, pauses[pauses.length - 1].from) };
      await db.sessions.update(session.id, { pauses });
    }
    const id = newId();
    await db.setLogs.add({
      id,
      sessionId: input.sessionId,
      exerciseId: input.exerciseId,
      planExerciseId: input.planExerciseId,
      setNumber: input.setNumber,
      parts,
      difficulty: input.difficulty ?? null,
      toFailure: input.toFailure ?? false,
      note: '',
      loggedAt: now,
    });
    return id;
  });
}

/** Change a logged set's numbers. */
export async function updateSetParts(db: WorkoutDB, setId: string, parts: SetPart[]): Promise<void> {
  await db.transaction('rw', [db.setLogs, db.exercises], async () => {
    const log = await db.setLogs.get(setId);
    if (!log) throw new ValidationError('That set no longer exists.');
    const ex = await db.exercises.get(log.exerciseId);
    checkParts(parts, ex?.kind ?? 'weight');
    await db.setLogs.update(setId, { parts });
  });
}

/**
 * Change one part of a logged set from its current saved value (used by the ±
 * buttons, so quick repeated taps each count even before the screen refreshes).
 * The other parts of a weight-changed set stay as they are.
 */
export async function adjustSet(db: WorkoutDB, setId: string, change: (part: SetPart) => SetPart, partIndex = 0): Promise<void> {
  await db.transaction('rw', [db.setLogs, db.exercises], async () => {
    const log = await db.setLogs.get(setId);
    if (!log) throw new ValidationError('That set no longer exists.');
    if (!log.parts[partIndex]) throw new ValidationError('That part of the set no longer exists.');
    const parts = log.parts.map((p, i) => (i === partIndex ? change(p) : p));
    const ex = await db.exercises.get(log.exerciseId);
    checkParts(parts, ex?.kind ?? 'weight');
    await db.setLogs.update(setId, { parts });
  });
}

export async function setDifficulty(db: WorkoutDB, setId: string, difficulty: number | null): Promise<void> {
  checkDifficulty(difficulty);
  await db.setLogs.update(setId, { difficulty });
}

export async function setToFailure(db: WorkoutDB, setId: string, toFailure: boolean): Promise<void> {
  await db.setLogs.update(setId, { toFailure });
}

/** Delete a logged set; later sets of the same exercise move up one number. Returns the set, for undoDeleteSet. */
export async function deleteSet(db: WorkoutDB, setId: string): Promise<SetLog | null> {
  return db.transaction('rw', [db.setLogs], async () => {
    const log = await db.setLogs.get(setId);
    if (!log) return null;
    await db.setLogs.delete(setId);
    const later = (await setsFor(db, log.sessionId, log.exerciseId, log.planExerciseId)).filter((l) => l.setNumber > log.setNumber);
    for (const l of later) await db.setLogs.update(l.id, { setNumber: l.setNumber - 1 });
    return log;
  });
}

/** Put a deleted set back where it was; the sets that moved up move down again. */
export async function undoDeleteSet(db: WorkoutDB, log: SetLog): Promise<void> {
  await db.transaction('rw', [db.setLogs, db.sessions], async () => {
    if (!(await db.sessions.get(log.sessionId))) throw new ValidationError('That workout no longer exists.');
    if (await db.setLogs.get(log.id)) return;
    const others = await setsFor(db, log.sessionId, log.exerciseId, log.planExerciseId);
    // Only make room if the number was taken since.
    if (others.some((l) => l.setNumber === log.setNumber)) {
      for (const l of others.filter((x) => x.setNumber >= log.setNumber)) await db.setLogs.update(l.id, { setNumber: l.setNumber + 1 });
    }
    await db.setLogs.add(log);
  });
}

/* ---------- pre-fill ---------- */

export interface Prefill {
  /** What to put in the row: weight (first part), total reps, seconds. */
  weightLb: number | null;
  reps: number | null;
  seconds: number | null;
  /** Last time's set, for the "last:" line. */
  last: SetLog;
}

/**
 * Pre-fill rows from the most recent earlier session in which this exercise
 * was logged, in any plan (keyed on exerciseId). Row n uses set n; if last
 * time had fewer sets, the extra rows use its last set. A set taken to failure
 * keeps its weight but not its reps (see below). Empty list = first time.
 */
export async function prefillFor(db: WorkoutDB, sessionId: string, exerciseId: string, rows: number): Promise<Prefill[]> {
  const current = await db.sessions.get(sessionId);
  const all = (await db.setLogs.where('exerciseId').equals(exerciseId).toArray()).filter((l) => l.sessionId !== sessionId);
  if (all.length === 0) return [];
  const sessions = new Map(
    (await db.sessions.bulkGet([...new Set(all.map((l) => l.sessionId))])).filter((s): s is Session => !!s).map((s) => [s.id, s]),
  );
  // Order sessions by date, then start time; only those before this one count.
  const order = (s: Session | undefined) => [s?.date ?? '', s?.startedAt ?? 0] as const;
  const before = (a: readonly [string, number], b: readonly [string, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const logs = current ? all.filter((l) => before(order(sessions.get(l.sessionId)), order(current))) : all;
  if (logs.length === 0) return [];
  const ids = [...new Set(logs.map((l) => l.sessionId))];
  const lastLogged = new Map<string, number>();
  for (const l of logs) lastLogged.set(l.sessionId, Math.max(lastLogged.get(l.sessionId) ?? 0, l.loggedAt));
  const key = (id: string) => [...order(sessions.get(id)), lastLogged.get(id) ?? 0] as const;
  const latestId = ids.reduce((best, id) => {
    const [a, b] = [key(id), key(best)];
    return a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))) ? id : best;
  });
  // If the exercise filled two slots that day, use the slot with the most sets.
  const bySlot = new Map<string, SetLog[]>();
  for (const l of logs.filter((x) => x.sessionId === latestId)) {
    const k = l.planExerciseId ?? '';
    bySlot.set(k, [...(bySlot.get(k) ?? []), l]);
  }
  const lastSets = [...bySlot.values()].reduce((a, b) => (b.length > a.length ? b : a)).sort((a, b) => a.setNumber - b.setNumber);
  // A set taken to failure shows what was reached, not what to aim for: it
  // pre-fills the reps (or seconds) of the nearest earlier set that wasn't a
  // failure, or nothing (the screen then uses the plan's target).
  const aim = (i: number) => {
    for (let j = i - 1; j >= 0; j--) if (!lastSets[j].toFailure) return lastSets[j];
    return null;
  };
  const out: Prefill[] = [];
  for (let i = 0; i < rows; i++) {
    const at = Math.min(i, lastSets.length - 1);
    const l = lastSets[at];
    const counts = l.toFailure ? aim(at) : l;
    out.push({
      weightLb: l.parts[0]?.weightLb ?? null,
      reps: counts ? totalReps(counts.parts) || null : null,
      seconds: counts ? (counts.parts[0]?.seconds ?? null) : null,
      last: l,
    });
  }
  return out;
}
