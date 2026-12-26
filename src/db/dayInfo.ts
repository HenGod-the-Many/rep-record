import type { DayKind, DayNote, Exercise, PlanExercise, Plan, Session, WorkoutDB } from './db';
import { dayStatuses, type DayStatus } from './dayStatus';
import { setsLine } from './did';
import { getDayNote } from './journal';
import { activeExerciseId, findSession, orderedEntries, sessionEntries } from './logging';
import { getEntries } from './plans';
import { planPredictions } from './predictions';
import { loadCalendar, resolveFrom } from './schedule';
import { workoutSummary } from './summary';
import { getUnit, type Unit } from './units';
import { formatTargets } from '../format';

/**
 * What a day holds (W-32): its workouts, what was done or is planned in each,
 * and its note. Home, the calendar and the day's list all read it from here,
 * so they always say the same thing.
 */

/** One line of a workout: an exercise with its sets, or what is planned. */
export interface DayRow {
  key: string;
  name: string;
  text: string;
  /** Sets were logged (not just planned). */
  did: boolean;
  /** It beat every earlier one. */
  best: boolean;
}

export type WorkoutState = 'done' | 'open' | 'planned';

export interface DayWorkout {
  key: string;
  planId: string | null;
  plan: Plan | undefined;
  name: string;
  time: string;
  plannedTimes: string[];
  session: Session | undefined;
  state: WorkoutState;
  sets: number;
  /** How long it took, or null when it isn't done (or has no time). */
  ms: number | null;
  /** How long it is likely to take, when known. */
  expectedMs: number | null;
  exercises: number;
  rows: DayRow[];
}

export interface DayInfo {
  date: string;
  unit: Unit;
  status: DayStatus;
  kind: DayKind | null;
  scheduled: boolean;
  overridden: boolean;
  workouts: DayWorkout[];
  note: DayNote;
}

export async function dayInfo(db: WorkoutDB, date: string, today: string): Promise<DayInfo> {
  const day = resolveFrom(await loadCalendar(db), date);
  const [unit, list, status, note, predictions] = await Promise.all([
    getUnit(db),
    db.exercises.toArray(),
    dayStatuses(db, [date], today),
    getDayNote(db, date),
    planPredictions(db, today),
  ]);
  const exercises = new Map(list.map((e) => [e.id, e]));
  const workouts: DayWorkout[] = [];
  const used = new Set<string>();
  for (const [i, w] of day.workouts.entries()) {
    const plannedTimes = day.workouts.filter((x) => x.planId === w.planId).map((x) => x.time);
    const session = await findSession(db, { date, planId: w.planId, time: w.time, plannedTimes });
    if (session) used.add(session.id);
    const plan = await db.plans.get(w.planId);
    const done = await describe(db, exercises, unit, session, session ? [] : await getEntries(db, w.planId));
    workouts.push({ key: `${w.planId}:${i}`, planId: w.planId, plan, name: plan?.name ?? session?.planName ?? 'Deleted workout', time: w.time, plannedTimes, session, expectedMs: predictions.get(w.planId) ?? null, ...done });
  }
  // Done that day but no longer on its plan (the program changed since): what you did still shows.
  for (const session of await db.sessions.where('date').equals(date).toArray()) {
    if (used.has(session.id) || session.finishedAt === null) continue;
    const plan = session.planId ? await db.plans.get(session.planId) : undefined;
    workouts.push({ key: session.id, planId: session.planId, plan, name: session.planName, time: session.time, plannedTimes: [session.time], session, expectedMs: null, ...(await describe(db, exercises, unit, session, [])) });
  }
  return { date, unit, status: status[date], kind: note.dayKind ?? null, scheduled: !!day.scheduled, overridden: day.overridden, workouts, note };
}

/** The lines of one workout: what was done, or what is planned. */
async function describe(db: WorkoutDB, exercises: Map<string, Exercise>, unit: Unit, session: Session | undefined, planned: PlanExercise[]): Promise<Pick<DayWorkout, 'state' | 'sets' | 'ms' | 'exercises' | 'rows'>> {
  const plan = (e: PlanExercise, ex: Exercise | undefined): DayRow => ({ key: e.id, name: ex?.name ?? 'Unknown exercise', text: ex ? formatTargets(e, ex.kind, unit) : '', did: false, best: false });
  if (!session) return { state: 'planned', sets: 0, ms: null, exercises: planned.length, rows: planned.map((e) => plan(e, exercises.get(e.exerciseId))) };
  const summary = (await workoutSummary(db, session.id))!;
  const records = new Set(summary.records.map((r) => r.exerciseId));
  if (session.finishedAt !== null) {
    return {
      state: 'done',
      sets: summary.sets,
      ms: summary.ms || null,
      exercises: summary.exercises.length,
      rows: summary.exercises.map(({ exercise, logs }) => ({ key: exercise.id, name: exercise.name, text: setsLine(logs, exercise.kind, unit), did: true, best: records.has(exercise.id) })),
    };
  }
  // Still open: every exercise, with the sets logged so far.
  const logs = await db.setLogs.where('sessionId').equals(session.id).toArray();
  const entries = orderedEntries(session, await sessionEntries(db, session));
  return {
    state: 'open',
    sets: logs.length,
    ms: null,
    exercises: entries.length,
    rows: entries.map((e) => {
      const ex = exercises.get(activeExerciseId(session, e));
      const own = logs.filter((l) => l.planExerciseId === e.id && l.exerciseId === ex?.id);
      return ex && own.length ? { key: e.id, name: ex.name, text: setsLine(own, ex.kind, unit), did: true, best: records.has(ex.id) } : plan(e, ex);
    }),
  };
}

export interface WeekDay {
  date: string;
  status: DayStatus;
  /** A word or two for under its circle: the workout's name, "Rest". */
  short: string;
  names: string[];
  overridden: boolean;
  note: boolean;
}

/** First word of a workout's name, so it fits under a small circle: "Chest, Back, Arms" gives "Chest". */
export function shortName(name: string): string {
  return name.split(/[ ,&]+/)[0] || name;
}

const SHORT: Partial<Record<DayStatus, string>> = { rest: 'Rest', none: '', sick: 'Sick', resting: 'Resting' };

/** The given days in short, for the week on Home and the month in Calendar. */
export async function daysInShort(db: WorkoutDB, dates: string[], today: string): Promise<WeekDay[]> {
  if (!dates.length) return [];
  const sorted = [...dates].sort();
  const [cal, plans, status, notes, sessions] = await Promise.all([
    loadCalendar(db),
    db.plans.toArray(),
    dayStatuses(db, dates, today),
    db.dayNotes.where('date').anyOf(dates).toArray(),
    db.sessions.where('date').between(sorted[0], sorted[sorted.length - 1], true, true).toArray(),
  ]);
  const names = new Map(plans.map((p) => [p.id, p.name]));
  // A sick or resting mark alone isn't a note (W-30): the day shows the mark itself.
  const noted = new Set([
    ...notes.filter((n) => n.note.trim() || n.energy !== null || n.sleep !== null || n.soreness !== null).map((n) => n.date),
    ...sessions.filter((s) => s.journalNote.trim()).map((s) => s.date),
  ]);
  return dates.map((date) => {
    const day = resolveFrom(cal, date);
    const st = status[date];
    const done = sessions.filter((s) => s.date === date && s.finishedAt !== null).sort((a, b) => a.startedAt - b.startedAt);
    const all = st === 'done' && !day.workouts.length ? done.map((s) => s.planName) : day.workouts.map((w) => names.get(w.planId) ?? '?');
    return { date, status: st, names: all, short: SHORT[st] ?? shortName(all[0] ?? ''), overridden: day.overridden, note: noted.has(date) };
  });
}
