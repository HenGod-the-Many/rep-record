/**
 * Local calendar dates as "YYYY-MM-DD" strings. All arithmetic goes through a
 * whole-day number computed in UTC, so daylight-saving changes and time zones
 * can never move a date by a day.
 */

const DAY_MS = 86_400_000;

export function toDayNum(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function fromDayNum(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromDayNum(toDayNum(date) + days);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return toDayNum(b) - toDayNum(a);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: string): number {
  return (((toDayNum(date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
}

/** Today's date on the phone's own clock. */
export function todayLocal(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** The seven dates of the week containing `date`, starting on weekStart (0 = Sunday). */
export function weekDates(date: string, weekStart: number): string[] {
  const back = (weekday(date) - weekStart + 7) % 7;
  const first = addDays(date, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** Whole weeks covering a month ("YYYY-MM"), for a calendar grid. */
export function monthGrid(month: string, weekStart: number): string[] {
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const start = weekDates(first, weekStart)[0];
  const lastWeekStart = weekDates(addDays(next, -1), weekStart)[0];
  const days = daysBetween(start, lastWeekStart) + 7;
  return Array.from({ length: days }, (_, i) => addDays(start, i));
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const total = y * 12 + (m - 1) + by;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekdayName(day: number): string {
  return WEEKDAY_SHORT[day];
}

/** Dates further from today than this show their year, so last year's November isn't read as this one. */
const YEAR_AFTER_DAYS = 300;

/** "Wed 18 Nov", or "Tue 18 Nov 2025" when it is not from the last year or so. */
export function formatDate(date: string, today: string = todayLocal()): string {
  const [y, m, d] = date.split('-').map(Number);
  const year = Math.abs(daysBetween(date, today)) > YEAR_AFTER_DAYS ? ` ${y}` : '';
  return `${WEEKDAY_SHORT[weekday(date)]} ${d} ${MONTH[m - 1]}${year}`;
}

const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "November 2026". */
export function formatMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTH_LONG[m - 1]} ${y}`;
}

export const weekdayLongName = (day: number) => WEEKDAY_LONG[day];
/** "Wednesday". */
export const weekdayLong = (date: string) => WEEKDAY_LONG[weekday(date)];

/** "Wednesday 18 November", with the year when it is not from the last year or so. */
export function formatDateLong(date: string, today: string = todayLocal()): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${weekdayLong(date)} ${d} ${MONTH_LONG[m - 1]}${Math.abs(daysBetween(date, today)) > YEAR_AFTER_DAYS ? ` ${y}` : ''}`;
}

/** "18 Nov", for a date beside something else. */
export function formatDay(date: string, today: string = todayLocal()): string {
  return formatDate(date, today).slice(4);
}

/** Named parts of the day, with the clock time used to order them. */
export const TIME_SLOTS: { value: string; label: string; minutes: number }[] = [
  { value: 'morning', label: 'Morning', minutes: 8 * 60 },
  { value: 'noon', label: 'Noon', minutes: 12 * 60 },
  { value: 'evening', label: 'Evening', minutes: 18 * 60 },
  { value: 'night', label: 'Night', minutes: 21 * 60 },
];

/** The part of the day it is now, for a workout added on the spot. */
export function slotNow(now: Date = new Date()): string {
  const h = now.getHours();
  return h < 11 ? 'morning' : h < 15 ? 'noon' : h < 20 ? 'evening' : 'night';
}

/** "17:05" now, as a custom time. */
export function clockNow(now: Date = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** A date and time of day on the phone's own clock, as epoch milliseconds. */
export function localTimestamp(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const minutes = Math.min(timeSortKey(time), 23 * 60);
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60).getTime();
}

export function isClockTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function timeSortKey(time: string): number {
  const slot = TIME_SLOTS.find((s) => s.value === time);
  if (slot) return slot.minutes;
  if (isClockTime(time)) {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  }
  return 24 * 60;
}

/** "Morning", or "6:15 am" for a custom time. */
export function timeLabel(time: string): string {
  const slot = TIME_SLOTS.find((s) => s.value === time);
  if (slot) return slot.label;
  if (isClockTime(time)) {
    const [h, m] = time.split(':').map(Number);
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  }
  return time;
}
