import type { Exercise } from '../db/db';

/** A row of muscle groups to narrow a list of exercises (W-31). Tap the chosen one again for all. */
export function MuscleChips({ exercises, value, onChange }: { exercises: Exercise[]; value: string | null; onChange: (m: string | null) => void }) {
  const groups = [...new Set(exercises.map((e) => e.muscleGroup || 'Other'))].sort((a, b) => a.localeCompare(b));
  if (groups.length < 2) return null;
  return (
    <div className="muscle-chips" role="group" aria-label="Muscle group">
      {groups.map((g) => (
        <button key={g} className={value === g ? 'on' : ''} aria-pressed={value === g} onClick={() => onChange(value === g ? null : g)}>
          {g}
        </button>
      ))}
    </div>
  );
}

export const matches = (e: Exercise, term: string, muscle: string | null) =>
  (!muscle || (e.muscleGroup || 'Other') === muscle) &&
  // Every word anywhere, so "incline press" finds "Incline dumbbell press".
  term.split(/\s+/).every((w) => `${e.name} ${e.muscleGroup} ${e.equipment}`.toLowerCase().includes(w));
