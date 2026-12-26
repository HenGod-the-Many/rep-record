import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Exercise, type ExerciseKind } from '../db/db';
import { listExercises } from '../db/exercises';
import { navigate } from '../router';
import { LibraryTop } from './Library';
import { ListRow } from '../ui/components';
import { bestWeights } from '../db/stats';
import { formatWeight, getUnit } from '../db/units';
import { matches, MuscleChips } from './MuscleChips';

export function groupByMuscle(list: Exercise[]): [string, Exercise[]][] {
  const groups = new Map<string, Exercise[]>();
  for (const e of list) {
    const g = e.muscleGroup || 'Other';
    groups.set(g, [...(groups.get(g) ?? []), e]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/** Said only when it isn't the usual weight and reps, or the equipment doesn't already say it. */
const KIND_WORD: Record<ExerciseKind, string> = { weight: '', bodyweight: '', timed: 'timed', activity: 'activity' };

export function ExerciseList() {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [muscle, setMuscle] = useState<string | null>(null);
  const all = useLiveQuery(() => listExercises(db, { includeArchived: showArchived }), [showArchived]);

  // What you have lifted most, beside each one.
  const best = useLiveQuery(async () => ({ weights: await bestWeights(db), unit: await getUnit(db) }), []);

  const term = search.trim().toLowerCase();
  const shown = (all ?? []).filter((e) => matches(e, term, muscle));

  return (
    <div className="screen">
      <LibraryTop part="exercises" addLabel="New exercise" onAdd={() => navigate('/exercises/new')} />
      <input
        className="search"
        type="search"
        placeholder="Search exercises"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search exercises"
      />
      <MuscleChips exercises={all ?? []} value={muscle} onChange={setMuscle} />
      {all && shown.length === 0 && <p className="muted">No exercises match.</p>}
      {groupByMuscle(shown).map(([group, items]) => (
        <section key={group}>
          <h2 className="group-title">{group}</h2>
          <ul className="list">
            {items.map((e) => (
              <li key={e.id}>
                <ListRow
                  title={<>{e.name} {e.archived && <span className="tag">archived</span>}</>}
                  caption={[e.equipment, KIND_WORD[e.kind]].filter(Boolean).join(', ') || undefined}
                  end={e.kind === 'weight' && best?.weights.has(e.id) ? formatWeight(best.weights.get(e.id)!, best.unit) : undefined}
                  onClick={() => navigate(`/exercises/${e.id}/history`)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <label className="switch-row switch-label">
        <span>Show archived</span>
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
      </label>
    </div>
  );
}
