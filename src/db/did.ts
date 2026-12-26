import type { ExerciseKind, SetLog } from './db';
import { formatDistance, formatDuration } from './activities';
import { displayNumber, type Unit } from './units';

/**
 * What was done for one exercise, as you'd write it down (W-32): sets at the
 * same weight share it, "180 × 8, 8, 7", and a new weight starts again,
 * "135 × 8, 155 × 6". Short on purpose: no units, since the list says so once.
 */
export function setsLine(logs: SetLog[], kind: ExerciseKind, unit: Unit): string {
  const sorted = [...logs].sort((a, b) => a.setNumber - b.setNumber);
  if (kind === 'activity') {
    const l = sorted[0];
    return l ? `${formatDuration(l.parts[0]?.seconds ?? 0)}${l.distanceMi ? `, ${formatDistance(l.distanceMi, unit)}` : ''}` : '';
  }
  if (kind === 'timed') return `${sorted.flatMap((l) => l.parts.map((p) => p.seconds ?? 0)).join(', ')} s`;
  const out: { weight: string; reps: number[] }[] = [];
  for (const p of sorted.flatMap((l) => l.parts)) {
    const w = p.weightLb ? `${kind === 'bodyweight' ? '+' : ''}${displayNumber(p.weightLb, unit)}` : '';
    const last = out[out.length - 1];
    if (last && last.weight === w) last.reps.push(p.reps ?? 0);
    else out.push({ weight: w, reps: [p.reps ?? 0] });
  }
  return out.map((o) => (o.weight ? `${o.weight} × ${o.reps.join(', ')}` : `${o.reps.join(', ')}${kind === 'bodyweight' && out.length === 1 ? ' reps' : ''}`)).join(', ');
}
