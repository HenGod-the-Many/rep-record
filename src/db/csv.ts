import type { WorkoutDB } from './db';
import { displayNumber, getUnit } from './units';
import { toShownDistance, distanceUnit } from './activities';

/**
 * Every logged set as a spreadsheet (W-31). This is for reading your numbers
 * elsewhere; the JSON backup is what restores the app.
 */

const HEAD = ['Date', 'Workout', 'Exercise', 'Muscle group', 'Equipment', 'Set', 'Part'] as const;

/** Quoted when needed. Text a spreadsheet would run as a formula gets a leading apostrophe. */
export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v);
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function setsCsv(db: WorkoutDB): Promise<string> {
  const unit = await getUnit(db);
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const sessions = new Map((await db.sessions.toArray()).map((s) => [s.id, s]));
  const rows = (await db.setLogs.toArray())
    .flatMap((l) => {
      const s = sessions.get(l.sessionId);
      return s ? [{ l, s }] : [];
    })
    .sort((a, b) => (a.s.date === b.s.date ? a.s.startedAt - b.s.startedAt || a.l.loggedAt - b.l.loggedAt : a.s.date < b.s.date ? -1 : 1));
  const lines = [[...HEAD, `Weight (${unit})`, 'Reps', 'Seconds', `Distance (${distanceUnit(unit)})`, 'Difficulty (1-10)', 'To failure', 'Workout note'].map(csvCell).join(',')];
  for (const { l, s } of rows) {
    const e = exercises.get(l.exerciseId);
    l.parts.forEach((p, i) => {
      lines.push(
        [
          s.date, s.planName, e?.name ?? 'Unknown exercise', e?.muscleGroup ?? '', e?.equipment ?? '', l.setNumber, i + 1,
          p.weightLb === null ? null : Number(displayNumber(p.weightLb, unit)), p.reps, p.seconds,
          l.distanceMi && i === 0 ? Math.round(toShownDistance(l.distanceMi, unit) * 100) / 100 : null,
          l.difficulty, l.toFailure ? 'yes' : '', s.journalNote,
        ].map(csvCell).join(','),
      );
    });
  }
  // The byte-order mark makes Excel read accents and × correctly.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
