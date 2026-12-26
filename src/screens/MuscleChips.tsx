/** What an exercise is looked up by: one of yours, or one from the library. */
export interface Findable {
  name: string;
  muscleGroup: string;
  equipment: string;
}

/** A row of muscle groups to narrow a list of exercises (W-31). Tap the chosen one again for all. */
export function MuscleChips({ exercises, value, onChange }: { exercises: Findable[]; value: string | null; onChange: (m: string | null) => void }) {
  const groups = [...new Set(exercises.map((e) => e.muscleGroup || 'Other'))].sort((a, b) => a.localeCompare(b));
  return <ChipRow label="Muscle group" options={groups} value={value} onChange={onChange} />;
}

export function ChipRow({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string | null; onChange: (v: string | null) => void }) {
  if (options.length < 2) return null;
  return (
    <div className="muscle-chips" role="group" aria-label={label}>
      {options.map((g) => (
        <button key={g} className={value === g ? 'on' : ''} aria-pressed={value === g} onClick={() => onChange(value === g ? null : g)}>
          {g}
        </button>
      ))}
    </div>
  );
}

export const matches = (e: Findable, term: string, muscle: string | null) =>
  (!muscle || (e.muscleGroup || 'Other') === muscle) &&
  // Every word anywhere, so "incline press" finds "Incline dumbbell press".
  term.split(/\s+/).every((w) => `${e.name} ${e.muscleGroup} ${e.equipment}`.toLowerCase().includes(w));
