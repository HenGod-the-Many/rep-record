import type { DayNote, Exercise, Metric, MetricEntry, SetLog, WorkoutDB } from './db';
import { isStrengthActivity } from './balance';
import { listMetrics, rollingAverage } from './body';
import { addDays, daysBetween } from './dates';
import { epley } from './history';
import type { Rating } from './journal';
import { dayKindsBetween, RATINGS } from './journal';
import { resolveRange } from './schedule';
import { newestOfEach, prEvents, type PrEvent } from './stats';
import { countedMs, ownMs } from './timing';
import { getUnit, type Unit } from './units';

/**
 * What Progress shows (W-34): lifts, cardio, body and recovery over a stretch of
 * time, each against your own usual. Everything is read once (`loadProgress`)
 * and worked out from there by plain functions, so the pages can't disagree.
 * "The last 7 days" is today and the six days before it, so a Monday isn't empty.
 */

// ---------- how far back ----------

export type RangeId = '4w' | '3m' | '1y' | 'all';
export const RANGES: { id: RangeId; label: string }[] = [
  { id: '4w', label: '4 weeks' },
  { id: '3m', label: '3 months' },
  { id: '1y', label: '1 year' },
  { id: 'all', label: 'All time' },
];
export const RANGE_KEY = 'progressRange';

/** A stretch of whole weeks that ends today or a whole number of weeks before it. */
export interface Bucket {
  from: string;
  to: string;
  weeks: number;
}

export interface Period {
  id: RangeId;
  /** "3 months" */
  label: string;
  from: string;
  to: string;
  /** Oldest first; the last one ends today. */
  buckets: Bucket[];
}

/** At most this many points on a graph; a longer time takes two or more weeks for each. */
const MOST_BUCKETS = 26;
const WEEKS: Record<Exclude<RangeId, 'all'>, number> = { '4w': 4, '3m': 13, '1y': 52 };

/** `first` is the day you started: a time before it is left out, so a graph isn't mostly empty, down to 4 weeks. */
export function periodOf(id: RangeId, today: string, first?: string | null): Period {
  const since = first ? Math.max(4, Math.ceil((daysBetween(first, today) + 1) / 7)) : null;
  const weeks = id === 'all' ? (since ?? 4) : Math.min(WEEKS[id], since ?? WEEKS[id]);
  const size = Math.ceil(weeks / MOST_BUCKETS);
  const count = Math.ceil(weeks / size);
  const buckets = Array.from({ length: count }, (_, i) => {
    const to = addDays(today, -(count - 1 - i) * size * 7);
    return { from: addDays(to, -(size * 7 - 1)), to, weeks: size };
  });
  return { id, label: RANGES.find((r) => r.id === id)!.label, from: buckets[0].from, to: today, buckets };
}

export async function getRange(db: WorkoutDB): Promise<RangeId> {
  const v = (await db.settings.get(RANGE_KEY))?.value;
  return RANGES.some((r) => r.id === v) ? (v as RangeId) : '3m';
}

const inside = (date: string, b: { from: string; to: string }) => date >= b.from && date <= b.to;
/** Today and the six days before. */
export const lastSeven = (today: string) => ({ from: addDays(today, -6), to: today });

// ---------- everything, read once ----------

/** One day of one exercise. */
export interface LiftDay {
  date: string;
  /** Best estimated 1-rep max, in pounds. */
  e1rm: number | null;
  heaviestLb: number | null;
  reps: number | null;
  seconds: number | null;
  sets: number;
}

/** One workout. */
export interface Trained {
  id: string;
  date: string;
  startedAt: number;
  name: string;
  finished: boolean;
  byHand: boolean;
  loggedLater: boolean;
  strengthMs: number;
  cardioMs: number;
  /** Lifting sets. */
  sets: number;
  volumeLb: number;
  /** Mean effort of its lifting sets and of its activities by their minutes; null when none was given. */
  strengthEffort: number | null;
  cardioEffort: number | null;
  /** True or false when it had one, null when it had none. */
  warmedUp: boolean | null;
  cooledDown: boolean | null;
}

/** One logged run, ride, swim... */
export interface Moved {
  exerciseId: string;
  date: string;
  seconds: number;
  distanceMi: number | null;
  avgHr: number | null;
  effort: number | null;
}

export interface ProgressData {
  today: string;
  unit: Unit;
  exercises: Map<string, Exercise>;
  /** By exercise, oldest day first. Activities are in `moved`. */
  lifts: Map<string, LiftDay[]>;
  /** Oldest first. */
  trained: Trained[];
  moved: Moved[];
  records: PrEvent[];
  notes: DayNote[];
  /** Weigh-ins, oldest first, each with the mean of the 7 days up to it. */
  weighIns: { date: string; lb: number; averageLb: number }[];
  /** Measurements that are on, and their values, newest first. */
  metrics: Metric[];
  entries: Map<string, MetricEntry[]>;
  photosOn: boolean;
  photos: { id: string; date: string }[];
  /** The lifts you chose, or null while Progress picks them. */
  chosen: string[] | null;
  lit: string | null;
  goalMin: number;
  /** The first day you trained, weighed in or said how you felt. */
  first: string | null;
}

export const LIFTS_KEY = 'progressLifts';
/** The lift lit up in the graph. It was the one lift shown before W-34. */
export const LIT_KEY = 'progressLift';
export const GOAL_KEY = 'cardioGoalMin';
/** Minutes a week. The World Health Organization's 150 to 300 of moderate activity, at the low end. */
export const DEFAULT_GOAL = 150;
export const GOALS = [60, 90, 120, 150, 200, 250, 300];

const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const max = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));

function liftDays(exercise: Exercise, logs: { date: string; log: SetLog }[]): LiftDay[] {
  const byDate = new Map<string, LiftDay>();
  for (const { date, log } of logs) {
    const d = byDate.get(date) ?? { date, e1rm: null, heaviestLb: null, reps: null, seconds: null, sets: 0 };
    d.sets++;
    let reps = 0;
    let seconds = 0;
    for (const p of log.parts) {
      reps += p.reps ?? 0;
      seconds += p.seconds ?? 0;
      if (p.weightLb && p.reps) d.heaviestLb = max(d.heaviestLb, p.weightLb);
      if (exercise.kind === 'weight') d.e1rm = max(d.e1rm, epley(p.weightLb, p.reps));
    }
    if (reps) d.reps = max(d.reps, reps);
    if (seconds) d.seconds = max(d.seconds, seconds);
    byDate.set(date, d);
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export async function loadProgress(db: WorkoutDB, today: string): Promise<ProgressData> {
  const [unit, exerciseList, sessions, logs, notes, allMetrics, allEntries, photoIds, settings] = await Promise.all([
    getUnit(db),
    db.exercises.toArray(),
    db.sessions.where('date').belowOrEqual(today).toArray(),
    db.setLogs.toArray(),
    db.dayNotes.where('date').belowOrEqual(today).toArray(),
    listMetrics(db),
    db.metricEntries.toArray(),
    // Only which there are and when: the pictures themselves are big.
    db.photos.orderBy('date').primaryKeys(),
    db.settings.bulkGet([LIFTS_KEY, LIT_KEY, GOAL_KEY]),
  ]);
  const photoDates = await db.photos.orderBy('date').keys();
  const exercises = new Map(exerciseList.map((e) => [e.id, e]));
  const kindOf = (id: string) => exercises.get(id)?.kind ?? 'weight';
  const cardio = new Set(exerciseList.filter((e) => e.kind === 'activity' && !isStrengthActivity(e)).map((e) => e.id));

  const bySession = new Map<string, SetLog[]>();
  for (const l of logs) {
    const list = bySession.get(l.sessionId);
    if (list) list.push(l);
    else bySession.set(l.sessionId, [l]);
  }
  sessions.sort((a, b) => (a.date === b.date ? a.startedAt - b.startedAt : a.date < b.date ? -1 : 1));

  const byExercise = new Map<string, { date: string; log: SetLog }[]>();
  const moved: Moved[] = [];
  const trained: Trained[] = [];
  for (const s of sessions) {
    const own = bySession.get(s.id) ?? [];
    if (s.finishedAt === null && !own.length) continue; // opened, and nothing done yet
    let cardioMs = 0;
    let cardioEffortMs = 0;
    let ratedMs = 0;
    let volumeLb = 0;
    let sets = 0;
    const efforts: number[] = [];
    for (const l of own) {
      const e = exercises.get(l.exerciseId);
      if (!e) continue;
      if (e.kind === 'activity') {
        const ms = ownMs(l, 'activity');
        moved.push({ exerciseId: e.id, date: s.date, seconds: ms / 1000, distanceMi: l.distanceMi || null, avgHr: l.avgHr || null, effort: l.difficulty });
        if (!cardio.has(e.id)) {
          if (l.difficulty) efforts.push(l.difficulty);
          continue;
        }
        cardioMs += ms;
        if (l.difficulty) {
          cardioEffortMs += l.difficulty * ms;
          ratedMs += ms;
        }
        continue;
      }
      sets++;
      if (l.difficulty) efforts.push(l.difficulty);
      if (e.kind === 'weight') for (const p of l.parts) volumeLb += (p.weightLb ?? 0) * (p.reps ?? 0);
      const list = byExercise.get(e.id);
      if (list) list.push({ date: s.date, log: l });
      else byExercise.set(e.id, [{ date: s.date, log: l }]);
    }
    const counted = countedMs(s, own, kindOf);
    cardioMs = Math.min(cardioMs, counted); // a time set by hand caps it (W-26)
    trained.push({
      id: s.id,
      date: s.date,
      startedAt: s.startedAt,
      name: s.planName,
      finished: s.finishedAt !== null,
      byHand: s.timeOverrideMs != null && !s.loggedLater,
      loggedLater: !!s.loggedLater,
      strengthMs: counted - cardioMs,
      cardioMs,
      sets,
      volumeLb,
      strengthEffort: mean(efforts),
      cardioEffort: ratedMs ? cardioEffortMs / ratedMs : null,
      warmedUp: s.warmupMoves?.length ? !!s.warmupChecked?.length : null,
      cooledDown: s.cooldownMoves?.length ? !!s.cooldownChecked?.length : null,
    });
  }

  const entries = new Map<string, MetricEntry[]>();
  for (const e of allEntries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))) entries.set(e.metricId, [...(entries.get(e.metricId) ?? []), e]);
  const weights = [...(entries.get('bodyweight') ?? [])].reverse();
  const averages = rollingAverage(weights);
  const [chosen, lit, goal] = settings.map((s) => s?.value);
  const dates = [sessions[0]?.date, weights[0]?.date, ...notes.map((n) => n.date).sort().slice(0, 1)].filter((d): d is string => !!d).sort();

  return {
    today,
    unit,
    exercises,
    lifts: new Map([...byExercise].map(([id, list]) => [id, liftDays(exercises.get(id)!, list)])),
    trained,
    moved,
    records: prEvents(exerciseList, sessions, logs),
    notes: notes.sort((a, b) => (a.date < b.date ? -1 : 1)),
    weighIns: weights.map((e, i) => ({ date: e.date, lb: e.value, averageLb: averages[i].value })),
    metrics: allMetrics.filter((m) => (m.alwaysOn || m.enabled) && m.kind !== 'photos'),
    entries,
    photosOn: allMetrics.some((m) => m.id === 'photos' && m.enabled),
    photos: photoIds.map((id, i) => ({ id: String(id), date: String(photoDates[i]) })),
    chosen: Array.isArray(chosen) ? (chosen as string[]) : null,
    lit: typeof lit === 'string' ? lit : null,
    goalMin: typeof goal === 'number' && goal > 0 ? goal : DEFAULT_GOAL,
    first: dates[0] ?? null,
  };
}

// ---------- lifts ----------

/** The most lifts on the graph at once: more can't be told apart. */
export const MOST_LIFTS = 8;

const muscleOf = (e: Exercise) => e.muscleGroup.trim().toLowerCase();
/** The movements most programs are built on, in the order they are always shown. */
const MOVEMENTS: ((e: Exercise) => boolean)[] = [
  (e) => ['quads', 'glutes'].includes(muscleOf(e)) && !/deadlift/i.test(e.name),
  (e) => muscleOf(e) === 'chest',
  (e) => /deadlift/i.test(e.name) || ['hamstrings', 'lower back'].includes(muscleOf(e)),
  (e) => muscleOf(e) === 'back',
  (e) => muscleOf(e) === 'shoulders',
];
/** Moves that use the whole limb or more: worth following before a raise or a curl. */
const BIG = /squat|press|deadlift|row|pull-?down|pull-?up|chin-?up|dip|push-?up|thrust|clean|snatch|muscle-?up/i;
const LATELY = 182;

/** One lift for each movement, the one you do most, then your most done bodyweight moves. */
export function mainLiftsOf(data: ProgressData): string[] {
  const since = addDays(data.today, -LATELY);
  const all = [...data.lifts].map(([id, days]) => {
    const e = data.exercises.get(id)!;
    const lately = days.filter((d) => d.date > since).length;
    // Something not done for half a year only counts when there is nothing newer.
    return { e, score: (lately || days.length / 1000) * (BIG.test(e.name) ? 3 : 1) * (e.equipment === 'Barbell' ? 1.5 : 1), days: lately };
  });
  const best = (list: typeof all) => [...list].sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name));
  const out: string[] = [];
  for (const fits of MOVEMENTS) {
    const top = best(all.filter((x) => x.e.kind === 'weight' && fits(x.e) && !out.includes(x.e.id)))[0];
    if (top) out.push(top.e.id);
  }
  const own = best(all.filter((x) => x.e.kind !== 'weight')).sort((a, b) => Number(muscleOf(a.e) === 'abs') - Number(muscleOf(b.e) === 'abs'));
  out.push(...own.slice(0, out.length ? 2 : 5).map((x) => x.e.id));
  // Nothing that fits a movement: whatever there is.
  return out.length ? out : best(all).slice(0, 5).map((x) => x.e.id);
}

/** The lifts Progress follows: yours if you chose them, always in the same order. */
export function liftsShown(data: ProgressData): string[] {
  const kept = data.chosen?.filter((id) => data.exercises.has(id)) ?? [];
  return kept.length ? kept : mainLiftsOf(data);
}

export async function setLifts(db: WorkoutDB, ids: string[]): Promise<void> {
  await db.settings.put({ key: LIFTS_KEY, value: ids.slice(0, MOST_LIFTS) });
}

/** What a lift is followed by: the estimated best for one rep, else the weight, reps or seconds. */
export type Measure = 'e1rm' | 'heaviestLb' | 'reps' | 'seconds';

export interface LiftLine {
  id: string;
  name: string;
  measure: Measure;
  /** The best of each bucket; null where it wasn't done. */
  values: (number | null)[];
  first: number | null;
  last: number | null;
  /** From the first to the last, in percent; null with fewer than two points. */
  pct: number | null;
}

const bestOf = (days: LiftDay[], b: Bucket, m: Measure) => days.reduce<number | null>((n, d) => (inside(d.date, b) ? max(n, d[m]) : n), null);

export function liftLine(data: ProgressData, period: Period, id: string): LiftLine {
  const e = data.exercises.get(id)!;
  const days = data.lifts.get(id) ?? [];
  const here = days.filter((d) => inside(d.date, period));
  const measure: Measure = e.kind === 'timed' ? 'seconds' : e.kind === 'bodyweight' ? 'reps' : here.some((d) => d.e1rm !== null) || !here.some((d) => d.heaviestLb !== null) ? 'e1rm' : 'heaviestLb';
  const values = period.buckets.map((b) => bestOf(days, b, measure));
  const known = values.filter((v): v is number => v !== null);
  const first = known[0] ?? null;
  const last = known[known.length - 1] ?? null;
  return { id, name: e.name, measure, values, first, last, pct: known.length > 1 ? ((last! - first!) / first!) * 100 : null };
}

export const isWeight = (l: Pick<LiftLine, 'measure'>) => l.measure === 'e1rm' || l.measure === 'heaviestLb';

/** What goes on the percent graph: the weights, or the bodyweight moves of someone who lifts nothing else. */
export function graphed(lines: LiftLine[]): LiftLine[] {
  const known = lines.filter((l) => l.last !== null);
  const weights = known.filter(isWeight);
  return weights.length ? weights : known;
}

/** Percent changed since the lift's first point, for each bucket. */
export const pctOf = (l: LiftLine): (number | null)[] => l.values.map((v) => (v === null || !l.first ? null : ((v - l.first) / l.first) * 100));

/** All of them as one line. Between two points a lift stays where it was, and one not started yet counts as no change. */
export function averagePct(lines: LiftLine[]): number[] {
  if (!lines.length) return [];
  const filled = lines.map((l) => {
    let at = 0;
    return pctOf(l).map((v) => (at = v ?? at));
  });
  return filled[0].map((_, i) => filled.reduce((n, f) => n + f[i], 0) / filled.length);
}

const GEAR = /^(barbell|dumbbell|machine|cable|kettlebell|smith|seated|standing|weighted|ez|bar|rope)$/i;
const PLAIN_END = /^(press|raise|extension|curl|fly|flyes|pull|walk|hold|pushdown)$/i;
const FITS = 11;

/** Names short enough for the end of a line, all different: "Incline dumbbell press" becomes "Incline". */
export function shortNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const words = name.split(/\s+/);
    const bare = words.filter((w) => !GEAR.test(w));
    const own = bare.length ? bare : words;
    const last = own[own.length - 1];
    const tries = [name, own.join(' '), ...(PLAIN_END.test(last) && own.length > 1 ? [own.slice(0, -1).join(' ')] : []), last, own[0], words[0]].map((t) => t[0].toUpperCase() + t.slice(1));
    const pick = tries.find((t) => t.length <= FITS && !used.has(t)) ?? `${name.slice(0, FITS - 1).trimEnd()}…`;
    used.add(pick);
    return pick;
  });
}

// ---------- sets by muscle ----------

export interface MuscleNow {
  muscle: string;
  /** In the last 7 days. */
  sets: number;
  /** In a usual 7 days, or null before there is a usual. */
  usual: number | null;
}

/** Weeks looked at for what is usual, before the last 7 days. */
const USUAL_WEEKS = 8;

/** Lifting sets by muscle in the last 7 days beside your usual. Weeks without any training (ill, away) don't count toward it. */
export function musclesNow(data: ProgressData): MuscleNow[] {
  const weeks = Array.from({ length: USUAL_WEEKS + 1 }, (_, i) => {
    const to = addDays(data.today, -7 * i);
    return { from: addDays(to, -6), to };
  });
  const tally = weeks.map(() => new Map<string, number>());
  for (const [id, days] of data.lifts) {
    const muscle = data.exercises.get(id)!.muscleGroup || 'Other';
    for (const d of days) {
      const i = Math.floor(daysBetween(d.date, data.today) / 7);
      if (i >= 0 && i <= USUAL_WEEKS) tally[i].set(muscle, (tally[i].get(muscle) ?? 0) + d.sets);
    }
  }
  const [now, ...before] = tally;
  const trainedWeeks = before.filter((t) => t.size > 0);
  const muscles = new Set(tally.flatMap((t) => [...t.keys()]));
  return [...muscles]
    .map((muscle) => ({
      muscle,
      sets: now.get(muscle) ?? 0,
      usual: trainedWeeks.length >= 2 ? Math.round(trainedWeeks.reduce((n, t) => n + (t.get(muscle) ?? 0), 0) / trainedWeeks.length) : null,
    }))
    .filter((m) => m.sets > 0 || (m.usual ?? 0) > 0)
    .sort((a, b) => Math.max(b.sets, b.usual ?? 0) - Math.max(a.sets, a.usual ?? 0) || b.sets - a.sets || a.muscle.localeCompare(b.muscle));
}

// ---------- numbers over some days ----------

export interface Totals {
  workouts: number;
  sets: number;
  volumeLb: number;
  strengthMin: number;
  cardioMin: number;
}

/** Strength takes what is left after rounding, so the two always add up to the minutes trained. */
export function totals(data: ProgressData, days: { from: string; to: string }): Totals {
  const list = data.trained.filter((t) => inside(t.date, days));
  const sum = (f: (t: Trained) => number) => list.reduce((n, t) => n + f(t), 0);
  const allMin = Math.round(sum((t) => t.strengthMs + t.cardioMs) / 60_000);
  const cardioMin = Math.min(allMin, Math.round(sum((t) => t.cardioMs) / 60_000));
  return { workouts: list.filter((t) => t.finished).length, sets: sum((t) => t.sets), volumeLb: sum((t) => t.volumeLb), strengthMin: allMin - cardioMin, cardioMin };
}

/** Weight lifted in the last 7 days, and against the 7 before, in percent; null with nothing to compare. */
export function volumeNow(data: ProgressData): { volumeLb: number; changePct: number | null } {
  const { from, to } = lastSeven(data.today);
  const { volumeLb } = totals(data, { from, to });
  const before = totals(data, { from: addDays(from, -7), to: addDays(to, -7) }).volumeLb;
  return { volumeLb, changePct: before && volumeLb ? Math.round(((volumeLb - before) / before) * 100) : null };
}

/** Minutes in a usual 7 days of each bucket. */
export const minutesByBucket = (data: ProgressData, period: Period) =>
  period.buckets.map((b) => {
    const t = totals(data, b);
    return { strengthMin: Math.round(t.strengthMin / b.weeks), cardioMin: Math.round(t.cardioMin / b.weeks) };
  });

/**
 * Workouts done in the last 7 days out of those planned. A sick day's plan is
 * left out unless you trained anyway (W-30), and today's counts once it is done.
 * `more` is what you did on top of the plan.
 */
export async function lastSevenPlan(db: WorkoutDB, data: ProgressData): Promise<{ done: number; planned: number; more: number } | null> {
  const { from, to } = lastSeven(data.today);
  const [days, marks] = await Promise.all([resolveRange(db, from, addDays(to, 1)), dayKindsBetween(db, from, to)]);
  const doneOn = new Map<string, number>();
  for (const t of data.trained) if (t.finished && inside(t.date, { from, to })) doneOn.set(t.date, (doneOn.get(t.date) ?? 0) + 1);
  let planned = 0;
  let done = 0;
  for (const d of days) {
    const ofPlan = Math.min(doneOn.get(d.date) ?? 0, d.workouts.length);
    done += ofPlan;
    planned += marks.get(d.date) === 'sick' || d.date === data.today ? ofPlan : d.workouts.length;
  }
  return planned ? { done, planned, more: [...doneOn.values()].reduce((a, b) => a + b, 0) - done } : null;
}

// ---------- cardio ----------

export interface KindOfCardio {
  exerciseId: string;
  name: string;
  times: number;
  seconds: number;
  distanceMi: number;
}

/** One activity in depth: how fast, how far, how hard on the heart. */
export interface CardioInDepth {
  exerciseId: string;
  name: string;
  /** Only the easy ones (effort 5 or less), when enough of them say how hard they were. */
  easy: boolean;
  /** Miles an hour, by bucket. */
  speed: (number | null)[];
  /** Miles, by bucket. */
  longest: (number | null)[];
  /** Beats a minute, by bucket. */
  heart: (number | null)[];
}

/** Effort up to here is easy: you could talk. */
const EASY = 5;

/** What you did in the period, most minutes first, strength-like activities left out. */
export function cardioKinds(data: ProgressData, period: Period): KindOfCardio[] {
  const out = new Map<string, KindOfCardio>();
  for (const m of data.moved) {
    const e = data.exercises.get(m.exerciseId)!;
    if (!inside(m.date, period) || isStrengthActivity(e)) continue;
    const k = out.get(e.id) ?? { exerciseId: e.id, name: e.name, times: 0, seconds: 0, distanceMi: 0 };
    k.times++;
    k.seconds += m.seconds;
    k.distanceMi += m.distanceMi ?? 0;
    out.set(e.id, k);
  }
  return [...out.values()].sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name));
}

export function cardioInDepth(data: ProgressData, period: Period): CardioInDepth | null {
  const kinds = cardioKinds(data, period).filter((k) => k.distanceMi > 0);
  const main = kinds.sort((a, b) => b.times - a.times || b.seconds - a.seconds)[0];
  if (!main) return null;
  const all = data.moved.filter((m) => m.exerciseId === main.exerciseId && inside(m.date, period));
  const easyOnes = all.filter((m) => m.effort !== null && m.effort <= EASY);
  const easy = easyOnes.filter((m) => m.distanceMi).length >= 2;
  const paced = easy ? easyOnes : all;
  return {
    exerciseId: main.exerciseId,
    name: main.name,
    easy,
    speed: period.buckets.map((b) => {
      const list = paced.filter((m) => inside(m.date, b) && m.distanceMi && m.seconds);
      const hours = list.reduce((n, m) => n + m.seconds, 0) / 3600;
      return hours ? list.reduce((n, m) => n + m.distanceMi!, 0) / hours : null;
    }),
    longest: period.buckets.map((b) => all.reduce<number | null>((n, m) => (inside(m.date, b) ? max(n, m.distanceMi) : n), null)),
    heart: period.buckets.map((b) => mean(paced.filter((m) => inside(m.date, b) && m.avgHr).map((m) => m.avgHr!))),
  };
}

// ---------- body ----------

export interface WeightTrend {
  points: { date: string; lb: number; averageLb: number }[];
  /** The 7-day average at the last weigh-in, and at the first of the period. */
  nowLb: number;
  startLb: number;
  /** Pounds a week over the period; null when it is too short to say. */
  perWeekLb: number | null;
}

/** Your weight in the period, by its 7-day average, so one salty dinner doesn't read as a change. */
export function weightTrend(data: ProgressData, period: Period): WeightTrend | null {
  const points = data.weighIns.filter((w) => inside(w.date, period));
  if (!points.length) return null;
  const [a, z] = [points[0], points[points.length - 1]];
  const days = daysBetween(a.date, z.date);
  return { points, nowLb: z.averageLb, startLb: a.averageLb, perWeekLb: days >= 14 ? (z.averageLb - a.averageLb) / (days / 7) : null };
}

export interface ThenNow {
  now: number;
  /** The first of the period, when it is another one. */
  was: number | null;
  date: string;
}

/** A measurement: the latest, and what it was at the start of the period (or the last before it). */
export function metricChange(data: ProgressData, period: Period, metricId: string): ThenNow | null {
  const list = data.entries.get(metricId) ?? [];
  if (!list.length) return null;
  const start = [...list].reverse().find((e) => inside(e.date, period)) ?? list[0];
  return { now: list[0].value, was: start.id === list[0].id ? (list[1]?.value ?? null) : start.value, date: list[0].date };
}

/** Waist divided by height, both in inches; under 0.5 is the healthy range. */
export function waistToHeight(data: ProgressData, period: Period): ThenNow | null {
  const waist = metricChange(data, period, 'waist');
  const tall = data.entries.get('height')?.[0]?.value;
  return waist && tall ? { now: waist.now / tall, was: waist.was === null ? null : waist.was / tall, date: waist.date } : null;
}

/** Your first weight lift divided by what you weigh. */
export function liftForWeight(lines: LiftLine[], trend: WeightTrend | null): { line: LiftLine; now: number; was: number | null } | null {
  const line = lines.find((l) => l.measure === 'e1rm' && l.last !== null);
  if (!line || !trend) return null;
  return { line, now: line.last! / trend.nowLb, was: line.pct === null ? null : line.first! / trend.startLb };
}

// ---------- recovery ----------

export interface Usual {
  from: number;
  to: number;
}

/** The middle half of the weeks before this one; null until there are enough of them. */
function usualOf(weeks: number[], least = 0): Usual | null {
  if (weeks.length < 4) return null;
  const sorted = [...weeks].sort((a, b) => a - b);
  const at = (q: number) => {
    const x = (sorted.length - 1) * q;
    const lo = Math.floor(x);
    return sorted[lo] + (sorted[Math.ceil(x)] - sorted[lo]) * (x - lo);
  };
  const [from, to] = [at(0.25), at(0.75)];
  const short = Math.max(0, least - (to - from)) / 2;
  return { from: from - short, to: to + short };
}

/** The 12 weeks of 7 days before the last one, newest first. */
const weeksBefore = (today: string) => Array.from({ length: 12 }, (_, i) => ({ from: addDays(today, -7 * (i + 2) + 1), to: addDays(today, -7 * (i + 1)) }));

export type Against = 'below' | 'in' | 'above';
export const against = (v: number, u: Usual): Against => (v < u.from ? 'below' : v > u.to ? 'above' : 'in');

export interface Felt {
  rating: Rating;
  /** The mean of the last 7 days; null when none was given. */
  now: number | null;
  /** By bucket. */
  values: (number | null)[];
  usual: Usual | null;
}

/** Sleep, energy and soreness, 1 to 5, as you rated them. */
export function feltOf(data: ProgressData, period: Period): Felt[] {
  const of = (r: Rating, days: { from: string; to: string }) => mean(data.notes.filter((n) => n[r] !== null && inside(n.date, days)).map((n) => n[r]!));
  const order: Rating[] = ['sleep', 'energy', 'soreness'];
  return order.filter((r) => RATINGS.includes(r)).map((rating) => ({
    rating,
    now: of(rating, lastSeven(data.today)),
    values: period.buckets.map((b) => of(rating, b)),
    usual: usualOf(weeksBefore(data.today).map((w) => of(rating, w)).filter((v): v is number => v !== null), 0.4),
  }));
}

export interface Load {
  now: number;
  /** In a usual 7 days of each bucket. */
  values: number[];
  usual: Usual | null;
  /** At least one workout said how hard it was. */
  rated: boolean;
}

/**
 * Training load: minutes times how hard they were (1 to 10), lifting and cardio
 * together. A workout nobody rated counts with your own average.
 */
export function loadOf(data: ProgressData, period: Period): Load {
  const strength = mean(data.trained.map((t) => t.strengthEffort).filter((v): v is number => v !== null));
  const cardio = mean(data.trained.map((t) => t.cardioEffort).filter((v): v is number => v !== null));
  const any = strength ?? cardio ?? 5;
  const of = (days: { from: string; to: string }) =>
    data.trained.filter((t) => inside(t.date, days)).reduce((n, t) => n + ((t.strengthMs * (t.strengthEffort ?? strength ?? any) + t.cardioMs * (t.cardioEffort ?? cardio ?? any)) / 60_000), 0);
  return {
    now: of(lastSeven(data.today)),
    values: period.buckets.map((b) => of(b) / b.weeks),
    usual: usualOf(weeksBefore(data.today).map(of).filter((v) => v > 0)),
    rated: strength !== null || cardio !== null,
  };
}

export interface RestAndCare {
  /** Of the last 7 days, those without a workout and not sick. */
  restDays: number;
  /** In the period. */
  sickDays: number;
  warmups: { done: number; of: number };
  cooldowns: { done: number; of: number };
}

export function restAndCare(data: ProgressData, period: Period): RestAndCare {
  const days = lastSeven(data.today);
  const sick = data.notes.filter((n) => n.dayKind === 'sick');
  const taken = new Set([...data.trained, ...sick].map((d) => d.date).filter((d) => inside(d, days)));
  const here = data.trained.filter((t) => inside(t.date, period));
  const part = (f: (t: Trained) => boolean | null) => ({ done: here.filter((t) => f(t) === true).length, of: here.filter((t) => f(t) !== null).length });
  return {
    restDays: 7 - taken.size,
    sickDays: sick.filter((n) => inside(n.date, period)).length,
    warmups: part((t) => t.warmedUp),
    cooldowns: part((t) => t.cooledDown),
  };
}

// ---------- worth knowing ----------

export type Worth =
  | { kind: 'record'; record: PrEvent }
  | { kind: 'stuck'; exerciseId: string; name: string; weeks: number }
  | { kind: 'muscle'; muscle: string; sets: number; usual: number }
  | { kind: 'load'; now: number; usual: Usual };

const STUCK_WEEKS = 4;

/** Weeks since a lift's best got better, for one you still train; null when it isn't stuck. */
export function stuckFor(days: LiftDay[], today: string): number | null {
  const marks = days.filter((d) => d.e1rm !== null && daysBetween(d.date, today) <= LATELY);
  const last = marks[marks.length - 1];
  if (!last || daysBetween(last.date, today) > 14) return null;
  const best = marks.reduce((a, b) => (b.e1rm! > a.e1rm! + 0.01 ? b : a));
  const weeks = Math.floor(daysBetween(best.date, today) / 7);
  return weeks >= STUCK_WEEKS && marks.filter((d) => d.date > best.date).length >= 3 ? weeks : null;
}

/** A few things to notice, most useful first. Your own lifts before any others. */
export function worthKnowing(data: ProgressData, period: Period, lifts: string[]): Worth[] {
  const out: Worth[] = [];
  const mine = (id: string) => lifts.includes(id);
  const fresh = newestOfEach(data.records).filter((r) => daysBetween(r.date, data.today) < 14);
  const record = fresh.find((r) => mine(r.exerciseId)) ?? fresh[0];
  if (record) out.push({ kind: 'record', record });

  const stuck = lifts
    .map((id) => ({ id, weeks: stuckFor(data.lifts.get(id) ?? [], data.today) }))
    .filter((s): s is { id: string; weeks: number } => s.weeks !== null)
    .sort((a, b) => b.weeks - a.weeks)[0];
  if (stuck) out.push({ kind: 'stuck', exerciseId: stuck.id, name: data.exercises.get(stuck.id)!.name, weeks: stuck.weeks });

  const short = musclesNow(data)
    .filter((m): m is MuscleNow & { usual: number } => (m.usual ?? 0) >= 4 && m.sets <= m.usual! * 0.6)
    .sort((a, b) => b.usual - b.sets - (a.usual - a.sets))[0];
  // After a week off everything is short: that needs no telling.
  if (short && totals(data, lastSeven(data.today)).workouts > 1) out.push({ kind: 'muscle', ...short });

  const load = loadOf(data, period);
  if (load.rated && load.usual && load.now > load.usual.to * 1.3) out.push({ kind: 'load', now: load.now, usual: load.usual });
  return out;
}
