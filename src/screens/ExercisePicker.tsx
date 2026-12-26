import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { startingTargets } from '../db/exerciseData';
import { takeExercise, type Choice } from '../db/library';
import { recentExercises } from '../db/home';
import { addExtraExercise } from '../db/logging';
import { addAlternate, addEntry, replaceEntryExercise } from '../db/plans';
import { takeMade } from '../madeExercise';
import { goBack, navigate } from '../router';
import { attempt, ErrorText, Header } from './common';
import { toast } from '../ui/overlays';
import { aboutChoice, fits, groupByMuscle, NarrowRow, NO_NARROW, useEveryExercise } from './Exercises';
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
 * Choose an exercise, then add/replace/alternate in a plan, or add it to the
 * workout being logged. Yours come first; searching, a muscle, or "All exercises"
 * brings in the rest of the library (W-33). One that isn't there at all can be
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

  const exercises = useEveryExercise();
  const recentIds = useLiveQuery(async () => (await recentExercises(db, 30)).map((r) => r.exerciseId), []);
  const entry = useLiveQuery(() => (entryId ? db.planExercises.get(entryId) : undefined), [entryId]);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [everything, setEverything] = useState(false);
  const [narrow, setNarrow] = useState(NO_NARROW);
  const [error, setError] = useState<string | null>(null);

  const excluded = new Set<string>(entry ? [entry.exerciseId, ...entry.alternateIds] : []);
  const term = search.trim().toLowerCase();
  const usable = (exercises ?? []).filter((e) => !excluded.has(e.id));
  const found = usable.filter((e) => matches(e, term, muscle) && (!everything || fits(e, narrow)));
  const shown = found.filter((e) => e.mine);
  const rest = everything || term || muscle ? found.filter((e) => !e.mine) : [];
  const byId = new Map(usable.map((e) => [e.id, e]));
  const recent = term || muscle || everything ? [] : (recentIds ?? []).map((id) => byId.get(id)).filter((e): e is Choice => !!e).slice(0, RECENT);

  const choose = async (chosen: string) => {
    const ok = await attempt(async () => {
      const exerciseId = await takeExercise(db, chosen);
      if (mode === 'session') {
        await addExtraExercise(db, sessionId, exerciseId);
        const added = await db.exercises.get(exerciseId);
        toast(`${added?.name ?? 'Exercise'} added at the end`);
      } else if (mode === 'add') {
        const ex = await db.exercises.get(exerciseId);
        await addEntry(db, planId, exerciseId, ex && startingTargets(ex));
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
  const row = (e: Choice) => (
    <li key={e.id}>
      <button className="row" onClick={() => choose(e.id)}>
        <span className="row-main">{e.name}</span>
        {aboutChoice(e, !e.mine) && <span className="row-sub">{aboutChoice(e, !e.mine)}</span>}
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
      {everything && <NarrowRow list={usable} value={narrow} onChange={setNarrow} />}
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
      {rest.length > 0 && <h2 className="yours-title">More to add</h2>}
      {groupByMuscle(rest).map(([group, items]) => (
        <section key={`more:${group}`} aria-label={`More for ${group}`}>
          <h3 className="group-title">{group}</h3>
          <ul className="list picks">{items.map(row)}</ul>
        </section>
      ))}
      {exercises && shown.length + rest.length === 0 && <p className="muted">No exercises match.</p>}
      {!everything && !term && !muscle && <button className="btn-secondary block" onClick={() => setEverything(true)}>Show all {usable.length} exercises</button>}
      <button className="btn-secondary block" onClick={makeNew}>
        {search.trim() ? `Create “${search.trim()}”` : 'Create a new exercise'}
      </button>
    </div>
  );
}
