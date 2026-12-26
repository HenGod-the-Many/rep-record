import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Exercise } from '../db/db';
import { listExercises } from '../db/exercises';
import { recentExercises } from '../db/home';
import { addExtraExercise } from '../db/logging';
import { addAlternate, addEntry, replaceEntryExercise } from '../db/plans';
import { takeMade } from '../madeExercise';
import { goBack, navigate } from '../router';
import { attempt, ErrorText, Header } from './common';
import { toast } from '../ui/overlays';
import { groupByMuscle } from './ExerciseList';
import { matches, MuscleChips } from './MuscleChips';

type Mode = 'add' | 'replace' | 'alt' | 'session';

const TITLES: Record<Mode, string> = {
  add: 'Add exercise',
  replace: 'Replace with…',
  alt: 'Add alternate',
  session: 'Add exercise',
};

const RECENT = 5;

/**
 * Choose an exercise from the active library, then add/replace/alternate in a
 * plan, or add it to the workout being logged. One that isn't there yet can be
 * made on the way: it comes back here already chosen.
 */
export function ExercisePicker({ query }: { query: URLSearchParams }) {
  const mode = (query.get('mode') ?? 'add') as Mode;
  const planId = query.get('plan') ?? '';
  const entryId = query.get('entry') ?? '';
  const sessionId = query.get('session') ?? '';
  const [picked] = useState(takeMade);
  const asked = query.get('back');
  const back = mode === 'session' && asked?.startsWith('/') ? asked : mode === 'add' ? `/plans/${planId}` : `/plans/${planId}/entry/${entryId}`;

  const exercises = useLiveQuery(() => listExercises(db), []);
  const recentIds = useLiveQuery(async () => (await recentExercises(db, 30)).map((r) => r.exerciseId), []);
  const entry = useLiveQuery(() => (entryId ? db.planExercises.get(entryId) : undefined), [entryId]);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const excluded = new Set<string>(entry ? [entry.exerciseId, ...entry.alternateIds] : []);
  const term = search.trim().toLowerCase();
  const usable = (exercises ?? []).filter((e) => !excluded.has(e.id));
  const shown = usable.filter((e) => matches(e, term, muscle));
  const byId = new Map(usable.map((e) => [e.id, e]));
  const recent = term || muscle ? [] : (recentIds ?? []).map((id) => byId.get(id)).filter((e): e is Exercise => !!e).slice(0, RECENT);

  const choose = async (exerciseId: string) => {
    const ok = await attempt(async () => {
      if (mode === 'session') {
        await addExtraExercise(db, sessionId, exerciseId);
        const added = await db.exercises.get(exerciseId);
        toast(`${added?.name ?? 'Exercise'} added at the end`);
      } else if (mode === 'add') {
        const ex = await db.exercises.get(exerciseId);
        const timed = ex?.kind === 'timed';
        await addEntry(db, planId, exerciseId, timed ? { targetSets: 3, repMin: 30, repMax: 60 } : undefined);
      } else if (mode === 'replace') {
        await replaceEntryExercise(db, entryId, exerciseId);
      } else {
        await addAlternate(db, entryId, exerciseId);
      }
    }, setError);
    if (ok) goBack(back);
  };

  // Back from making a new exercise: use it, once.
  const used = useRef(false);
  const chooseNow = useRef(choose);
  chooseNow.current = choose;
  useEffect(() => {
    if (!picked || used.current) return;
    used.current = true;
    void chooseNow.current(picked);
  }, [picked]);
  if (picked && !error) return <div className="screen"><Header title={TITLES[mode] ?? 'Choose exercise'} back={back} /></div>;

  const makeNew = () => {
    navigate(`/exercises/new?name=${encodeURIComponent(search.trim())}&back=${encodeURIComponent(`/pick?${window.location.hash.split('?')[1] ?? ''}`)}`);
  };
  const row = (e: Exercise) => (
    <li key={e.id}>
      <button className="row" onClick={() => choose(e.id)}>
        <span className="row-main">{e.name}</span>
        {e.equipment && <span className="row-sub">{e.equipment}</span>}
      </button>
    </li>
  );

  return (
    <div className="screen">
      <Header title={TITLES[mode] ?? 'Choose exercise'} back={back} />
      <input
        className="search"
        type="search"
        placeholder="Search exercises"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search exercises"
      />
      <MuscleChips exercises={usable} value={muscle} onChange={setMuscle} />
      <ErrorText message={error} />
      {recent.length > 0 && (
        <section>
          <h2 className="group-title">Done lately</h2>
          <ul className="list picks">{recent.map(row)}</ul>
        </section>
      )}
      {groupByMuscle(shown).map(([group, items]) => (
        <section key={group}>
          <h2 className="group-title">{group}</h2>
          <ul className="list picks">{items.map(row)}</ul>
        </section>
      ))}
      {exercises && shown.length === 0 && <p className="muted">No exercises match.</p>}
      <button className="btn-secondary block" onClick={makeNew}>
        {search.trim() ? `Create “${search.trim()}”` : 'Create a new exercise'}
      </button>
    </div>
  );
}
