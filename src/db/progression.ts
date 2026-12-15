import type { PlanExercise, Session, SetLog, WorkoutDB } from './db';
import { addDays, daysBetween } from './dates';
import { epley, exerciseHistory, type HistorySession } from './history';
import { displayNumber, fromDisplay, toDisplay, WEIGHT_STEP, type Unit } from './units';

/**
 * Progression advice (W-21, reworked by W-28): when to add weight, how much,
 * when to reset after a stall, and where the estimated 1-rep max is heading.
 * Advice only: nothing logged, stored or pre-filled changes without a tap.
 * History follows the exercise (keyed on SetLog.exerciseId).
 *
 * The rule is double progression (reach the top of the rep range, then add
 * load), judged as in NSCA's "2-for-2" rule and capped by effort (the set's
 * 1-10 difficulty read as RPE), with NSCA load increments and a 10% reset after
 * a stall. How strict it is comes from the Progression setting.
 */

/** The parts of a plan slot the rule needs. */
export type Range = Pick<PlanExercise, 'targetSets' | 'repMin' | 'repMax'>;

/* ---------- tuning (Settings → Progression) ---------- */

export type Level = 'off' | 'conservative' | 'standard' | 'aggressive';

export interface LevelRule {
  /** Qualifying sessions in a row at one weight before adding load (answer 1). */
  sessions: number;
  /** Highest effort (difficulty 1-10) a working set may have to qualify (answer 1). */
  effortCap: number;
  /** Load increase as a share of the working weight (answer 2, NSCA ranges). */
  upperPct: number;
  lowerPct: number;
  /** Sessions at one weight with no more reps before a reset (answer 4). */
  stallAfter: number;
}

export const LEVELS: Record<Exclude<Level, 'off'>, LevelRule> = {
  conservative: { sessions: 2, effortCap: 8, upperPct: 0.025, lowerPct: 0.05, stallAfter: 4 },
  standard: { sessions: 1, effortCap: 9, upperPct: 0.025, lowerPct: 0.05, stallAfter: 3 },
  aggressive: { sessions: 1, effortCap: 10, upperPct: 0.05, lowerPct: 0.1, stallAfter: 2 },
};

export const LEVEL_KEY = 'progressionLevel';
export const JUMP_KEY = 'weightJump';
export const DEFAULT_LEVEL: Level = 'standard';

/** Smallest weight jump choices, in the display unit (answer 2). */
export const JUMPS: Record<Unit, number[]> = { lb: [5, 2.5], kg: [2.5, 1.25] };

/** When one jump adds more than this share of the weight, aim for extra reps first (answer 3). */
export const BIG_JUMP = 0.1;
/** Extra reps over the top of the range before a big jump (answer 3). */
export const EXTRA_REPS = 2;
/** A reset suggests a range this much lighter (answer 4, widened 2026-12-14): 10% to 15%. */
export const RESET_LIGHTER = [0.1, 0.15] as const;
/** The reset range is rounded down to these steps (in the display unit), the finest common gym increment, so cables and microplates fit. */
export const RESET_STEP: Record<Unit, number> = { lb: 2.5, kg: 1.25 };

/** Muscle groups counted as lower body for the larger increment. */
const LOWER = new Set(['quads', 'hamstrings', 'glutes', 'calves', 'lower back', 'legs', 'adductors', 'abductors']);
export const isLowerBody = (muscleGroup: string | undefined) => LOWER.has((muscleGroup ?? '').trim().toLowerCase());

export interface Tuning {
  level: Level;
  /** Smallest weight jump, in the display unit. */
  jump: number;
  lower: boolean;
}

export const defaultTuning = (unit: Unit, lower = false): Tuning => ({ level: DEFAULT_LEVEL, jump: WEIGHT_STEP[unit], lower });

export async function getLevel(db: WorkoutDB): Promise<Level> {
  const v = (await db.settings.get(LEVEL_KEY))?.value;
  return v === 'off' || v === 'conservative' || v === 'standard' || v === 'aggressive' ? v : DEFAULT_LEVEL;
}

export async function setLevel(db: WorkoutDB, level: Level): Promise<void> {
  await db.settings.put({ key: LEVEL_KEY, value: level });
}

/** The smallest jump in the display unit; the unit's default when unset or not one of the choices. */
export async function getJump(db: WorkoutDB, unit: Unit): Promise<number> {
  const v = (await db.settings.get(JUMP_KEY))?.value as { lb?: number; kg?: number } | undefined;
  const j = v?.[unit];
  return typeof j === 'number' && JUMPS[unit].includes(j) ? j : WEIGHT_STEP[unit];
}

export async function setJump(db: WorkoutDB, unit: Unit, jump: number): Promise<void> {
  if (!JUMPS[unit].includes(jump)) return;
  const v = ((await db.settings.get(JUMP_KEY))?.value ?? {}) as Record<string, number>;
  await db.settings.put({ key: JUMP_KEY, value: { ...v, [unit]: jump } });
}

/* ---------- the rule ---------- */

/**
 * weight: add load. reps: top of the range reached, but the next jump is big,
 * so aim for extra reps first. reset: stalled, go 10-15% lighter. hold: keep
 * going at this weight (nothing shown on the card, R-06.9).
 */
export type AdviceKind = 'weight' | 'reps' | 'reset' | 'hold';

/** Why a hold: short of the reps; at the top but effort above the cap or failure; or waiting for more sessions in a row. */
export type HoldReason = 'reps' | 'effort' | 'waiting';

export interface Advice {
  kind: AdviceKind;
  reason?: HoldReason;
  /** The workout the advice comes from. */
  date: string;
  /** The heaviest first-part weight of that workout's sets. */
  workingLb: number;
  /** The weight to use next: up for weight, down for reset, else the working weight. */
  nextLb: number;
  /** Reps to reach on every working set before the next step. */
  targetReps: number;
  /** Reps (first part) of each judged set, in set order. */
  reps: number[];
  repMax: number;
  /** Sets the verdict is judged on: the target, or fewer for a top set or pyramid. */
  judgedSets: number;
  /** Qualifying sessions in a row at this weight, and how many the level needs. */
  streak: number;
  needed: number;
  effortCap: number;
  /** For a reset: sessions at this weight without more reps. */
  stalledFor?: number;
  /** For a reset: the lightest weight of the suggested range (nextLb is the heaviest). */
  resetLowLb?: number;
  /**
   * The weight the Use button fills (Taylor, 2026-12-14): for a reset, the
   * nearest multiple of the smallest jump to the target, within or below the
   * range (60 lb gives 50-52.5 lb and Use 50 lb); for add weight, the next weight.
   */
  useLb?: number;
}

const EPS = 1e-6;
const weightOf = (l: SetLog) => l.parts[0]?.weightLb ?? null;
const repsOf = (l: SetLog) => l.parts[0]?.reps ?? 0;
const same = (a: number, b: number) => Math.abs(a - b) < EPS;

interface Judged {
  date: string;
  workingLb: number;
  sets: SetLog[];
  judged: number;
}

/**
 * Working sets (R-06.10): the sets at the session's heaviest weight. If fewer
 * than the target were done there and lighter sets were done too (a top set
 * with back-offs, or a pyramid), the heaviest sets are judged on their own.
 */
function judge(h: HistorySession, range: Range): Judged | null {
  const weighted = h.sets.filter((l) => (weightOf(l) ?? 0) > 0);
  if (!weighted.length) return null;
  const workingLb = Math.max(...weighted.map((l) => weightOf(l)!));
  const sets = [...weighted].sort((a, b) => a.setNumber - b.setNumber).filter((l) => same(weightOf(l)!, workingLb));
  const lighter = weighted.length > sets.length;
  const judged = sets.length < range.targetSets && lighter ? sets.length : range.targetSets;
  return { date: h.session.date, workingLb, sets, judged };
}

/** The session qualifies: the judged number of sets reached `reps`, none to failure, none above the effort cap (a missing rating passes). */
function qualifies(j: Judged, reps: number, cap: number): { ok: boolean; reason?: HoldReason } {
  const atTop = j.sets.filter((l) => repsOf(l) >= reps);
  if (atTop.length < j.judged) return { ok: false, reason: 'reps' };
  if (j.sets.some((l) => l.toFailure || (l.difficulty ?? 0) > cap)) return { ok: false, reason: 'effort' };
  return { ok: true };
}

/**
 * The next weight (R-06.11): the working weight plus the level's share, rounded
 * up to the jump, and always at least one jump more, so 139 lb never becomes a
 * 1 lb "increase".
 */
export function nextWeight(workingLb: number, pct: number, jump: number, unit: Unit): number {
  const shown = toDisplay(workingLb, unit);
  const up = (x: number) => Math.ceil(x / jump - EPS) * jump;
  return fromDisplay(Math.max(up(shown * (1 + pct)), up(shown + jump)), unit);
}

/**
 * The reset range (R-06.12, changed 2026-12-14 at Taylor's request): 10% to 15%
 * lighter, each end rounded down to 2.5 lb (1.25 kg), so you pick what your
 * equipment allows. The two ends can be the same weight. Null when nothing fits.
 */
export function resetRange(workingLb: number, unit: Unit): { lowLb: number; highLb: number } | null {
  const shown = toDisplay(workingLb, unit);
  const step = RESET_STEP[unit];
  const down = (x: number) => Math.floor(x / step + EPS) * step;
  const high = down(shown * (1 - RESET_LIGHTER[0]));
  const low = Math.min(high, Math.max(down(shown * (1 - RESET_LIGHTER[1])), step));
  if (high <= 0) return null;
  return { lowLb: fromDisplay(low, unit), highLb: fromDisplay(high, unit) };
}

/** The heaviest multiple of the jump at or below `lb` (the nearest one to it from below); `lb` itself when none is above zero. */
function onJump(lb: number, jump: number, unit: Unit): number {
  const v = Math.floor(toDisplay(lb, unit) / jump + EPS) * jump;
  return v > 0 ? fromDisplay(v, unit) : lb;
}

/**
 * The advice from `history` (newest first). Null with no range, no weighted
 * set, or the level set to Off.
 */
export function adviseFrom(history: HistorySession[], range: Range | null, unit: Unit, tuning: Tuning = defaultTuning(unit)): Advice | null {
  if (!range || tuning.level === 'off') return null;
  const rule = LEVELS[tuning.level];
  const judgedAll = history.map((h) => judge(h, range)).filter((j): j is Judged => !!j);
  const latest = judgedAll[0];
  if (!latest) return null;
  // Sessions in a row at the latest working weight, newest first.
  const run: Judged[] = [];
  for (const j of judgedAll) {
    if (!same(j.workingLb, latest.workingLb)) break;
    run.push(j);
  }
  const up = nextWeight(latest.workingLb, tuning.lower ? rule.lowerPct : rule.upperPct, tuning.jump, unit);
  // One jump is more than 10% of the weight (light dumbbells): reps first (answer 3).
  const big = tuning.jump > BIG_JUMP * toDisplay(latest.workingLb, unit) + EPS;
  const target = big ? range.repMax + EXTRA_REPS : range.repMax;

  let streak = 0;
  for (const j of run) {
    if (!qualifies(j, target, rule.effortCap).ok) break;
    streak++;
  }
  const first = qualifies(latest, target, rule.effortCap);
  const base = {
    date: latest.date,
    workingLb: latest.workingLb,
    reps: latest.sets.map(repsOf),
    repMax: range.repMax,
    judgedSets: latest.judged,
    streak,
    needed: rule.sessions,
    effortCap: rule.effortCap,
  };
  if (streak >= rule.sessions) return { ...base, kind: 'weight', nextLb: up, useLb: up, targetReps: range.repMax };
  // Qualified, but the level needs more sessions in a row.
  if (first.ok) return { ...base, kind: 'hold', reason: 'waiting', nextLb: latest.workingLb, targetReps: target };
  // Stall (R-06.12): the last `stallAfter` sessions at this weight, none with more reps than the oldest of them.
  // Checked before "add reps", so light dumbbells that stop gaining reps also get a reset.
  if (run.length >= rule.stallAfter) {
    const window = run.slice(0, rule.stallAfter);
    const total = (j: Judged) => j.sets.reduce((n, l) => n + repsOf(l), 0);
    const oldest = total(window[window.length - 1]);
    const r = resetRange(latest.workingLb, unit);
    if (r && window.slice(0, -1).every((j) => total(j) <= oldest)) {
      return { ...base, kind: 'reset', nextLb: r.highLb, resetLowLb: r.lowLb, useLb: onJump(r.highLb, tuning.jump, unit), targetReps: range.repMax, stalledFor: rule.stallAfter };
    }
  }
  // A big jump: the top of the range at the cap says "add reps" (answer 3).
  if (big && qualifies(latest, range.repMax, rule.effortCap).ok) {
    return { ...base, kind: 'reps', nextLb: latest.workingLb, targetReps: target };
  }
  // Not yet at the top of the range: aim for the top first, even when a big jump will later ask for 2 more.
  const reason = big ? qualifies(latest, range.repMax, rule.effortCap).reason : first.reason;
  return { ...base, kind: 'hold', reason, nextLb: latest.workingLb, targetReps: range.repMax };
}

/** Advice worth showing on a card (R-06.9): everything but a hold. */
export const isActionable = (a: Advice | null | undefined): a is Advice => !!a && a.kind !== 'hold';

export type When = 'Today' | 'Next time';

const wt = (lb: number, unit: Unit) => `${displayNumber(lb, unit)} ${unit}`;
/** "112.5–120 lb", or one weight when both ends are the same. */
const span = (a: Advice, unit: Unit) =>
  a.resetLowLb === undefined || displayNumber(a.resetLowLb, unit) === displayNumber(a.nextLb, unit)
    ? wt(a.nextLb, unit)
    : `${displayNumber(a.resetLowLb, unit)}–${wt(a.nextLb, unit)}`;

/** One line for the logging card; only for actionable advice. */
export function adviceLine(a: Advice, unit: Unit, when: When): string {
  switch (a.kind) {
    case 'weight':
      return `${when}: try ${wt(a.nextLb, unit)}`;
    case 'reps':
      return `${when}: ${wt(a.workingLb, unit)} × ${a.targetReps} on every set, then go heavier`;
    case 'reset':
      return `${when}: reset to ${span(a, unit)} and build back`;
    default:
      return `${when}: ${wt(a.workingLb, unit)} × ${a.targetReps} on every set`;
  }
}

/** The History panel's line, with last time's reps. */
export function adviceDetail(a: Advice, unit: Unit): string {
  const last = a.reps.join(', ');
  const at = wt(a.workingLb, unit);
  const sets = a.judgedSets === 1 ? 'your top set' : 'every set';
  switch (a.kind) {
    case 'weight':
      return a.needed > 1
        ? `Ready to add weight: top of the range at ${at} ${a.streak} sessions in a row (last time ${last}). Next: ${wt(a.nextLb, unit)}.`
        : `Ready to add weight: ${last} at ${at} last time. Next: ${wt(a.nextLb, unit)}.`;
    case 'reps':
      return `Top of the range at ${at} (${last}), but the next weight is a big jump. Next: ${a.targetReps} reps on ${sets}, then go heavier.`;
    case 'reset':
      return `Stalled: ${a.stalledFor} sessions at ${at} without more reps (last time ${last}). Next: ${span(a, unit)} (10–15% lighter, whatever your equipment allows), then build back.`;
    default:
      if (a.reason === 'effort') return `Top of the range at ${at}, but harder than ${a.effortCap}/10 or to failure. Repeat ${at} until it feels easier.`;
      if (a.reason === 'waiting') return `On track: top of the range at ${at} (${a.streak} of ${a.needed} sessions). One more like it, then add weight.`;
      return `On track: ${at}, last time ${last}. Aim for ${a.targetReps} on ${sets}.`;
  }
}

/* ---------- forecast (changes R-06.7) ---------- */

export interface Forecast {
  /** The latest real estimate (not the trend line). */
  nowLb: number;
  /** Its date. */
  nowDate: string;
  /** Now plus 4 weeks at the rate; null with fewer than 4 sessions. */
  in4WeeksLb: number | null;
  /** Robust weekly rate (Theil-Sen), capped at 2.5% of now a week. */
  perWeekLb: number;
  /** Sessions the rate was worked out from. */
  workouts: number;
}

export const FORECAST_WEEKS_BACK = 8;
export const FORECAST_WEEKS_AHEAD = 4;
export const FORECAST_MIN_WORKOUTS = 3;
export const FORECAST_MIN_DAYS = 14;
export const FORECAST_MIN_FOR_AHEAD = 4;
/** Sets above this many reps make a poor 1-rep max estimate. */
export const FORECAST_MAX_REPS = 10;
/** Sessions below this share of the window's best are deloads or light days. */
export const FORECAST_LIGHT = 0.9;
/** Weekly rate cap, as a share of now. */
export const FORECAST_RATE_CAP = 0.025;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Each session's best estimated 1-rep max (Epley, 1 to 10 reps) in the last 8
 * weeks, light sessions left out; now = the latest; rate = the median slope
 * between every pair (Theil-Sen). Null unless 3 sessions span 14 days.
 */
export function forecastE1rm(history: HistorySession[], today: string): Forecast | null {
  const from = addDays(today, -FORECAST_WEEKS_BACK * 7);
  let points: { x: number; y: number; date: string }[] = [];
  for (const h of history) {
    if (!h.session.date || h.session.date < from || h.session.date > today) continue;
    let best = 0;
    for (const l of h.sets) {
      const reps = repsOf(l);
      if (reps > FORECAST_MAX_REPS) continue;
      best = Math.max(best, epley(weightOf(l), reps) ?? 0);
    }
    if (best > 0) points.push({ x: daysBetween(from, h.session.date), y: best, date: h.session.date });
  }
  if (!points.length) return null;
  const top = Math.max(...points.map((p) => p.y));
  points = points.filter((p) => p.y >= FORECAST_LIGHT * top - EPS).sort((a, b) => a.x - b.x);
  if (points.length < FORECAST_MIN_WORKOUTS) return null;
  if (points[points.length - 1].x - points[0].x < FORECAST_MIN_DAYS) return null;
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) if (points[j].x !== points[i].x) slopes.push((points[j].y - points[i].y) / (points[j].x - points[i].x));
  const now = points[points.length - 1];
  const cap = FORECAST_RATE_CAP * now.y;
  const perWeekLb = Math.max(-cap, Math.min(cap, median(slopes) * 7));
  return {
    nowLb: now.y,
    nowDate: now.date,
    in4WeeksLb: points.length >= FORECAST_MIN_FOR_AHEAD ? now.y + perWeekLb * FORECAST_WEEKS_AHEAD : null,
    perWeekLb,
    workouts: points.length,
  };
}

/** "Estimated 1-rep max about 262 lb; +3 lb a week; in 4 weeks about 274 lb". */
export function forecastLine(f: Forecast | null, unit: Unit): string {
  if (!f) return `Not enough workouts yet for a forecast (${FORECAST_MIN_WORKOUTS} over ${FORECAST_MIN_DAYS / 7} weeks)`;
  const r = (lb: number) => Math.round(toDisplay(lb, unit));
  const week = r(f.perWeekLb);
  const sign = week > 0 ? '+' : week < 0 ? '−' : '';
  const ahead = f.in4WeeksLb === null ? '' : `; in 4 weeks about ${r(f.in4WeeksLb)} ${unit}`;
  return `Estimated 1-rep max about ${r(f.nowLb)} ${unit}; ${sign}${Math.abs(week)} ${unit} a week${ahead}`;
}

/* ---------- from the database ---------- */

export interface Progression {
  advice: Advice | null;
  forecast: Forecast | null;
}

/** The tuning for one exercise: the setting, the smallest jump, and upper or lower body. */
export async function tuningFor(db: WorkoutDB, exerciseId: string, unit: Unit): Promise<Tuning> {
  const [level, jump, exercise] = await Promise.all([getLevel(db), getJump(db, unit), db.exercises.get(exerciseId)]);
  return { level, jump, lower: isLowerBody(exercise?.muscleGroup) };
}

/**
 * Advice and forecast for one exercise from the database. Leaves out
 * `excludeSessionId` (the workout being logged) and any workout still in
 * progress today. `range` is the plan slot to judge against; when it is not
 * given (the History screen), the slot the exercise was last logged in is used,
 * and with no slot there is no advice. Weight exercises only.
 */
export async function progressionFor(
  db: WorkoutDB,
  exerciseId: string,
  opts: { today: string; unit: Unit; excludeSessionId?: string; range?: Range | null },
): Promise<Progression> {
  const exercise = await db.exercises.get(exerciseId);
  if (exercise?.kind !== 'weight') return { advice: null, forecast: null };
  const all = await exerciseHistory(db, exerciseId);
  const sessions = new Map(
    (await db.sessions.bulkGet(all.map((h) => h.session.id))).filter((s): s is Session => !!s).map((s) => [s.id, s]),
  );
  const history = all.filter((h) => {
    if (h.session.id === opts.excludeSessionId) return false;
    const s = sessions.get(h.session.id);
    return !(s && s.finishedAt === null && s.date === opts.today);
  });
  let range = opts.range;
  if (range === undefined) {
    const last = history.find((h) => h.sets.some((l) => (weightOf(l) ?? 0) > 0));
    const slotId = last?.sets.find((l) => l.planExerciseId)?.planExerciseId;
    range = slotId ? ((await db.planExercises.get(slotId)) ?? null) : null;
  }
  const tuning = await tuningFor(db, exerciseId, opts.unit);
  return { advice: adviseFrom(history, range, opts.unit, tuning), forecast: forecastE1rm(history, opts.today) };
}

/**
 * The logging card's advice (answer 8 of W-21): today's aim from earlier
 * workouts until today's target sets are logged at today's heaviest weight (or
 * the workout is finished); then next time's advice, from today's sets and the
 * workouts before (so the sessions-in-a-row rule counts today). Null for
 * anything but a weight exercise. Callers show only actionable advice (R-06.9).
 */
export async function cardAdviceFor(
  db: WorkoutDB,
  sessionId: string,
  exerciseId: string,
  range: Range,
  today: string,
  unit: Unit,
): Promise<{ when: When; advice: Advice } | null> {
  const [exercise, session] = await Promise.all([db.exercises.get(exerciseId), db.sessions.get(sessionId)]);
  if (exercise?.kind !== 'weight' || !session) return null;
  const tuning = await tuningFor(db, exerciseId, unit);
  if (tuning.level === 'off') return null;
  // Only workouts up to this one's date: a reopened older workout is not judged by later ones.
  const upTo = session.date < today ? session.date : today;
  const before = (await exerciseHistory(db, exerciseId)).filter((h) => h.session.id !== sessionId && h.session.date <= upTo);
  const aim = adviseFrom(before, range, unit, tuning);
  const todaySets = (await db.setLogs.where('sessionId').equals(sessionId).toArray()).filter((l) => l.exerciseId === exerciseId);
  const heaviest = Math.max(0, ...todaySets.map((l) => weightOf(l) ?? 0));
  const atHeaviest = todaySets.filter((l) => heaviest > 0 && same(weightOf(l) ?? 0, heaviest)).length;
  if (heaviest > 0 && (atHeaviest >= range.targetSets || session.finishedAt !== null)) {
    const advice = adviseFrom([{ session, sets: todaySets }, ...before], range, unit, tuning);
    if (advice) return { when: 'Next time', advice };
  }
  return aim ? { when: 'Today', advice: aim } : null;
}
