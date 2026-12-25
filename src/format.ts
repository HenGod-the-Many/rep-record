import type { ExerciseKind, PlanExercise } from './db/db';
import { toDisplay, type Unit } from './db/units';

/** "4 × 6–8", "3 × 15", "3 × 45–60 s", "3 × 10 per leg". */
export function formatTargets(entry: Pick<PlanExercise, 'targetSets' | 'repMin' | 'repMax' | 'note'> & { targetDistanceMi?: number | null }, kind: ExerciseKind, displayUnit: 'lb' | 'kg' = 'lb') {
  if (kind === 'activity') {
    // "45 min", "45 min · 12 mi" (km when the unit setting is kg).
    const d = entry.targetDistanceMi;
    const dist = d ? ` · ${Math.round((displayUnit === 'kg' ? d * 1.609344 : d) * 10) / 10} ${displayUnit === 'kg' ? 'km' : 'mi'}` : '';
    return `${entry.repMin} min${dist}`;
  }
  const range = entry.repMin === entry.repMax ? `${entry.repMin}` : `${entry.repMin}–${entry.repMax}`;
  const unit = kind === 'timed' ? ' s' : '';
  const note = entry.note ? ` ${entry.note}` : '';
  return `${entry.targetSets} × ${range}${unit}${note}`;
}

export const KIND_LABEL: Record<ExerciseKind, string> = {
  weight: 'Weight × reps',
  bodyweight: 'Bodyweight reps',
  timed: 'Timed (seconds)',
  activity: 'Activity (time, distance)',
};

/** A record's weight: what was lifted to one decimal; an estimated 1-rep max is an estimate, so whole numbers. */
export function recordWeight(r: { record: 'heaviest' | 'e1rm'; valueLb: number }, unit: Unit): string {
  const v = toDisplay(r.valueLb, unit);
  return `${r.record === 'e1rm' ? Math.round(v) : Math.round(v * 10) / 10} ${unit}`;
}
