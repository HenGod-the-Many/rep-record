import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { PATHS } from '../db/exerciseData';
import { listExercises } from '../db/exercises';
import { myChoice, notMine } from '../db/library';
import { navigate } from '../router';
import { LibraryTop } from './Library';
import { ListRow } from '../ui/components';
import { bestWeights } from '../db/stats';
import { formatWeight, getUnit } from '../db/units';
import { aboutChoice, aboutWithMuscle, groupByMuscle } from './Exercises';
import { matches, MuscleChips } from './MuscleChips';

/** Library, Exercises: the ones you use, and the way to all the others (W-33). */
export function ExerciseList() {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [muscle, setMuscle] = useState<string | null>(null);
  const all = useLiveQuery(() => listExercises(db, { includeArchived: showArchived }), [showArchived]);
  const others = useLiveQuery(async () => notMine(await db.exercises.toArray()), []);

  // What you have lifted most, beside each one.
  const best = useLiveQuery(async () => ({ weights: await bestWeights(db), unit: await getUnit(db) }), []);

  const term = search.trim().toLowerCase();
  const shown = (all ?? []).filter((e) => matches(e, term, muscle));
  // A search looks further than your own.
  const more = term ? (others ?? []).filter((c) => matches(c, term, muscle)) : [];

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
      {!term && (
        <div className="doors">
          <ListRow title="All exercises" caption="From a first push-up to a full planche" end={all && others ? String(all.filter((e) => !e.archived).length + others.length) : ''} onClick={() => navigate('/exercises/all')} />
          <ListRow title="Skills, step by step" caption="Handstand, muscle-up, front lever and more" end={String(PATHS.length)} onClick={() => navigate('/skills')} />
        </div>
      )}
      <h2 className="yours-title">Yours</h2>
      <MuscleChips exercises={all ?? []} value={muscle} onChange={setMuscle} />
      {all && shown.length === 0 && <p className="muted">{more.length ? 'None of yours match.' : 'No exercises match.'}</p>}
      {groupByMuscle(shown).map(([group, items]) => (
        <section key={group}>
          <h3 className="group-title">{group}</h3>
          <ul className="list">
            {items.map((e) => (
              <li key={e.id}>
                <ListRow
                  title={<>{e.name} {e.archived && <span className="tag">archived</span>}</>}
                  caption={aboutChoice(myChoice(e), false) || undefined}
                  end={e.kind === 'weight' && best?.weights.has(e.id) ? formatWeight(best.weights.get(e.id)!, best.unit) : undefined}
                  onClick={() => navigate(`/exercises/${e.id}/history`)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {more.length > 0 && (
        <section aria-label="More to add">
          <h2 className="yours-title">More to add</h2>
          <ul className="list">
            {more.map((c) => (
              <li key={c.id}><ListRow title={c.name} caption={aboutWithMuscle(c)} onClick={() => navigate(`/exercises/${c.id}/history`)} /></li>
            ))}
          </ul>
        </section>
      )}
      <label className="switch-row switch-label">
        <span>Show archived</span>
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
      </label>
    </div>
  );
}
