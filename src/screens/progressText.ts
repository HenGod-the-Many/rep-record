import { toShownDistance, distanceUnit } from '../db/activities';
import { daysBetween, formatDay, weekdayLong } from '../db/dates';
import type { LiftLine, Usual } from '../db/progress';
import { against } from '../db/progress';
import { toDisplay, type Unit } from '../db/units';

/** How Progress writes its numbers (W-34). */

export const whole = (n: number) => Math.round(n).toLocaleString('en-US');
export const one = (n: number) => String(Math.round(n * 10) / 10);

/** A lift's number as shown: an estimate or a whole kilo is close enough, reps and seconds are exact. */
export function liftNumber(l: Pick<LiftLine, 'measure'>, v: number, unit: Unit): number {
  return l.measure === 'e1rm' ? Math.round(toDisplay(v, unit)) : l.measure === 'heaviestLb' ? Math.round(toDisplay(v, unit) * 10) / 10 : v;
}
export const liftUnit = (l: Pick<LiftLine, 'measure'>, unit: Unit) => (l.measure === 'reps' ? 'reps' : l.measure === 'seconds' ? 'sec' : unit);
export const MEASURE_SAID = { e1rm: 'best for one rep, estimated', heaviestLb: 'heaviest weight', reps: 'most in one set', seconds: 'longest hold' };

/** "Up 38 lb", "Down 4.6 lb", "No change". The difference of the two numbers as they are shown. */
export function moved(from: number, to: number, unit: string): string {
  const d = Math.round((to - from) * 10) / 10;
  return d > 0 ? `Up ${d} ${unit}` : d < 0 ? `Down ${-d} ${unit}` : 'No change';
}

/** "in your usual 1,500 to 2,250", "above your usual 3.2 to 3.6". */
export function besideUsual(v: number, u: Usual, say: (n: number) => string): string {
  const where = against(v, u);
  return `${where === 'in' ? 'in' : where} your usual ${say(u.from)}\u00a0to\u00a0${say(u.to)}`;
}

/** Miles an hour as a pace ("10:45 a mile") for going on foot, else a speed ("16.2 mi/h"). */
export function paceText(name: string, mph: number, unit: Unit): { value: string; unit: string } {
  const perHour = toShownDistance(mph, unit);
  if (!/run|walk|hike|jog/i.test(name)) return { value: one(perHour), unit: `${distanceUnit(unit)}/h` };
  const s = Math.round(3600 / perHour);
  return { value: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, unit: unit === 'kg' ? 'a km' : 'a mile' };
}

/** "Today", "Yesterday", "Thursday", then "3 Dec"; `inside` a sentence, "today" and "yesterday". */
export function lately(date: string, today: string, inside = false): string {
  const ago = daysBetween(date, today);
  return ago === 0 ? (inside ? 'today' : 'Today') : ago === 1 ? (inside ? 'yesterday' : 'Yesterday') : ago > 0 && ago < 7 ? weekdayLong(date) : formatDay(date, today);
}

export const times = (n: number) => (n === 1 ? 'Once' : n === 2 ? 'Twice' : `${n} times`);

/** What part of 1 to 5 a rating's little graph shows: all it moved between, and at least 2 of the 5. */
export function ratingRange(f: { values: (number | null)[]; usual: Usual | null }): { lo: number; hi: number } {
  const all = f.values.filter((v): v is number => v !== null).concat(f.usual ? [f.usual.from, f.usual.to] : []);
  if (!all.length) return { lo: 1, hi: 5 };
  const [min, max] = [Math.min(...all), Math.max(...all)];
  const span = Math.max(2, max - min);
  const lo = Math.max(1, Math.min(5 - span, (min + max) / 2 - span / 2));
  return { lo, hi: lo + span };
}
