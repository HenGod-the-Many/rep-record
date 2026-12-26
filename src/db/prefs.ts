import type { Exercise, Plan, WorkoutDB } from './db';
import { fromDisplay, toDisplay, type Unit } from './units';

/** Settings for logging a workout (W-31), kept in the settings table so a backup carries them. */

export interface LoggingPrefs {
  /** Rest after a set, in seconds; 0 = off. */
  restSeconds: number;
  /** A short sound when the rest is over (the app must be open). */
  restSound: boolean;
  /** Keep the screen on while a workout is open. */
  keepAwake: boolean;
  /** Bar weight for the plates line, in pounds; 0 = the line is off. */
  barLb: number;
}

/** 90 seconds: the middle of the advice in the training tips (2-3 min for heavy lifts, 60-90 s for the rest). */
export const DEFAULT_REST = 90;
export const REST_CHOICES = [0, 30, 45, 60, 90, 120, 180];
/** Bars offered, in the unit shown. */
export const BARS: Record<Unit, number[]> = { lb: [45, 35], kg: [20, 15] };

export async function getLoggingPrefs(db: WorkoutDB): Promise<LoggingPrefs> {
  const [rest, sound, awake, bar] = await db.settings.bulkGet(['restSeconds', 'restSound', 'keepAwake', 'barLb']);
  const num = (v: unknown, fallback: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : fallback);
  return {
    restSeconds: num(rest?.value, DEFAULT_REST, 3600),
    restSound: sound?.value !== false,
    keepAwake: awake?.value !== false,
    barLb: num(bar?.value, 45, 500),
  };
}

export async function setLoggingPref<K extends keyof LoggingPrefs>(db: WorkoutDB, key: K, value: LoggingPrefs[K]): Promise<void> {
  await db.settings.put({ key, value });
}

/** Rest after a set of this exercise: its own choice, else the setting. */
export const restFor = (ex: Pick<Exercise, 'restSeconds'>, prefs: Pick<LoggingPrefs, 'restSeconds'>) => ex.restSeconds ?? prefs.restSeconds;

/** "1:30", "45 s", "No rest timer". */
export function restLabel(seconds: number): string {
  if (seconds === 0) return 'Off';
  return seconds % 60 === 0 ? `${seconds / 60} min` : seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/* ---------- plates ---------- */

const PLATES: Record<Unit, number[]> = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };

export interface PlateLoad {
  /** Plates for one side, biggest first, in the unit shown. */
  perSide: number[];
  /** What can't be made with these plates, over the whole bar, in the unit shown. */
  leftOver: number;
}

/** Nobody has lifted this much on a bar; it is also about as many plates as fit on one. */
const MOST_ON_A_BAR_LB = 1200;

/** The plates for each side of a bar (W-31). Null when the weight is under the bar, or more than fits on it. */
export function platesFor(weightLb: number, barLb: number, unit: Unit): PlateLoad | null {
  const total = Math.round(toDisplay(weightLb, unit) * 100) / 100;
  // A bar is a whole number in its own unit: 45 lb is the 20 kg bar, 35 lb the 15 kg one.
  const bar = barShown(barLb, unit);
  // Past what a bar can hold it is a slip of the finger, not something to load.
  if (total < bar || toDisplay(MOST_ON_A_BAR_LB, unit) < total) return null;
  let side = Math.round(((total - bar) / 2) * 1000) / 1000;
  const perSide: number[] = [];
  for (const p of PLATES[unit]) {
    while (side >= p - 1e-6) {
      perSide.push(p);
      side = Math.round((side - p) * 1000) / 1000;
    }
  }
  return { perSide, leftOver: Math.round(side * 2 * 100) / 100 };
}

/** The bar in the unit shown, to the standard bar nearest to it. */
export function barShown(barLb: number, unit: Unit): number {
  const v = toDisplay(barLb, unit);
  return BARS[unit].reduce((best, b) => (Math.abs(b - v) < Math.abs(best - v) ? b : best));
}

export const barToLb = (shown: number, unit: Unit) => fromDisplay(shown, unit);

/** "Each side: 45 + 10 + 2.5", "Just the bar", or "". */
export function platesText(weightLb: number | null, barLb: number, unit: Unit): string {
  if (weightLb === null || barLb === 0) return '';
  const load = platesFor(weightLb, barLb, unit);
  if (!load) return '';
  if (!load.perSide.length) return load.leftOver ? '' : `Just the ${barShown(barLb, unit)} ${unit} bar`;
  return `Each side: ${load.perSide.join(' + ')}${load.leftOver ? ` (${load.leftOver} ${unit} short)` : ''}`;
}

/* ---------- starting a workout on the spot ---------- */

export interface PlanChoice {
  plan: Plan;
  exercises: number;
  /** When it was last started, if ever. */
  lastDate: string | null;
}

/** Saved workouts to start from Home, the ones done most recently first, then by name. */
export async function planChoices(db: WorkoutDB): Promise<PlanChoice[]> {
  const plans = await db.plans.toArray();
  const source = new Map(plans.map((p) => [p.id, p.hidden && p.sourcePlanId ? p.sourcePlanId : p.id]));
  const last = new Map<string, string>();
  for (const s of await db.sessions.toArray()) {
    const id = s.planId ? source.get(s.planId) : undefined;
    if (id && s.date > (last.get(id) ?? '')) last.set(id, s.date);
  }
  const counts = new Map<string, number>();
  for (const e of await db.planExercises.toArray()) counts.set(e.planId, (counts.get(e.planId) ?? 0) + 1);
  return plans
    .filter((p) => !p.hidden)
    .map((plan) => ({ plan, exercises: counts.get(plan.id) ?? 0, lastDate: last.get(plan.id) ?? null }))
    .sort((a, b) => (b.lastDate ?? '').localeCompare(a.lastDate ?? '') || a.plan.name.localeCompare(b.plan.name));
}
