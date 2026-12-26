import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type ExerciseKind } from '../db/db';
import { LEVEL_NAME, libraryByName, LIBRARY, PATHS, pathsOf, startingTargets, type Level, type LibraryExercise } from '../db/exerciseData';
import { myChoice, notMine, placeOnPath, takeExercise, type Choice } from '../db/library';
import { addEntry } from '../db/plans';
import { planChoices } from '../db/prefs';
import { currentPath, navigate } from '../router';
import { ListRow, MainAction } from '../ui/components';
import { Sheet, toast } from '../ui/overlays';
import { attempt, ErrorText, Header } from './common';
import { StepMark } from './logParts';
import { matches, MuscleChips } from './MuscleChips';

/** Said only when it isn't the usual weight and reps, or the equipment doesn't already say it. */
export const KIND_WORD: Record<ExerciseKind, string> = { weight: '', bodyweight: '', timed: 'timed', activity: 'activity' };

/** "Bodyweight, timed, advanced" */
export const aboutChoice = (c: Pick<Choice, 'equipment' | 'kind' | 'entry'>, level = true) =>
  [c.equipment, KIND_WORD[c.kind], level && c.entry && c.kind !== 'activity' ? LEVEL_NAME[c.entry.level].toLowerCase() : ''].filter(Boolean).join(', ');

/** The same with the muscle in front: "Back, bodyweight, timed, advanced" */
export const aboutWithMuscle = (c: Pick<Choice, 'equipment' | 'kind' | 'entry' | 'muscleGroup'>) => [c.muscleGroup, aboutChoice(c).toLowerCase()].filter(Boolean).join(', ');

export function groupByMuscle<T extends { muscleGroup: string }>(list: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const e of list) {
    const g = e.muscleGroup || 'Other';
    groups.set(g, [...(groups.get(g) ?? []), e]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/** Everything there is: yours and the library, by name. */
export function useEveryExercise(): Choice[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.exercises.toArray();
    return [...all.filter((e) => !e.archived).map(myChoice), ...notMine(all)].sort((a, b) => a.name.localeCompare(b.name));
  }, []);
}

const pageOf = (id: string, back: string) => `/exercises/${id}/history?back=${encodeURIComponent(back)}`;

/* ---------- narrowing a long list ---------- */

export interface Narrow {
  level: Level | 0;
  gear: string;
}
export const NO_NARROW: Narrow = { level: 0, gear: '' };

export const fits = (c: Choice, n: Narrow) => (!n.level || c.entry?.level === n.level) && (!n.gear || (n.gear === 'none' ? ['bodyweight', ''].includes(c.equipment.toLowerCase()) : c.equipment.toLowerCase() === n.gear.toLowerCase()));

/** Level and equipment, side by side. */
export function NarrowRow({ list, value, onChange }: { list: Choice[]; value: Narrow; onChange: (n: Narrow) => void }) {
  const gear = [...new Set(list.map((c) => c.equipment).filter((g) => g && g !== 'Bodyweight'))].sort((a, b) => a.localeCompare(b));
  return (
    <div className="field-pair narrow">
      <select className="select" aria-label="Level" value={value.level} onChange={(e) => onChange({ ...value, level: Number(e.target.value) as Level | 0 })}>
        <option value={0}>Level</option>
        {([1, 2, 3] as const).map((l) => <option key={l} value={l}>{LEVEL_NAME[l]}</option>)}
      </select>
      <select className="select" aria-label="Equipment" value={value.gear} onChange={(e) => onChange({ ...value, gear: e.target.value })}>
        <option value="">Equipment</option>
        <option value="none">No equipment</option>
        {gear.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
    </div>
  );
}

/** Library, Exercises, All exercises (W-33). */
export function AllExercises() {
  const all = useEveryExercise();
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(NO_NARROW);
  const term = search.trim().toLowerCase();
  const shown = (all ?? []).filter((c) => matches(c, term, muscle) && fits(c, narrow));
  return (
    <div className="screen">
      <Header title="All exercises" back="/exercises" />
      <p className="subtitle">{all ? `${shown.length === all.length ? all.length : `${shown.length} of ${all.length}`} exercises. Tap one to see how it goes.` : ' '}</p>
      <input className="search" type="search" placeholder="Search all exercises" aria-label="Search all exercises" value={search} onChange={(e) => setSearch(e.target.value)} />
      <MuscleChips exercises={all ?? []} value={muscle} onChange={setMuscle} />
      <NarrowRow list={all ?? []} value={narrow} onChange={setNarrow} />
      {all && !shown.length && <p className="muted">No exercises match.</p>}
      {groupByMuscle(shown).map(([group, items]) => (
        <section key={group}>
          <h2 className="group-title">{group}</h2>
          <ul className="list">
            {items.map((c) => (
              <li key={c.id}><ListRow title={c.name} caption={aboutChoice(c) || undefined} end={c.mine ? 'yours' : undefined} onClick={() => navigate(pageOf(c.id, '/exercises/all'))} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---------- what an exercise is ---------- */

/** How to do it, and what is easier and harder than it. */
export function AboutExercise({ entry, back }: { entry: LibraryExercise | undefined; back: string }) {
  if (!entry) return null;
  const on = pathsOf(entry.name);
  return (
    <section className="card about" aria-label="How to">
      <div className="card-title">How to</div>
      <p>{entry.how}</p>
      {on.map(({ path, at }) => (
        <ListRow
          key={path.id}
          title={path.name}
          caption={[`Step ${at + 1} of ${path.steps.length}`, at > 0 && `easier: ${path.steps[at - 1][0]}`, at < path.steps.length - 1 && `next: ${path.steps[at + 1][0]}`].filter(Boolean).join(', ')}
          onClick={() => navigate(`/skills/${path.id}?back=${encodeURIComponent(back)}`)}
        />
      ))}
    </section>
  );
}

/** Choose which workout to put an exercise in. */
export function AddToWorkout({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const plans = useLiveQuery(() => planChoices(db), []);
  const [error, setError] = useState<string | null>(null);
  const run = (fn: (exerciseId: string) => Promise<unknown>, said: string) => async () => {
    if (!(await attempt(async () => fn(await takeExercise(db, id)), setError))) return;
    toast(said);
    onClose();
  };
  return (
    <Sheet title={`Add ${name}`} tall onClose={onClose}>
      <ErrorText message={error} />
      <ListRow title="Only to my exercises" caption="To find it quickly later" onClick={() => void run(async () => undefined, `${name} is one of yours now`)()} />
      {(plans ?? []).map(({ plan, exercises }) => (
        <ListRow
          key={plan.id}
          title={plan.name}
          caption={`${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}`}
          onClick={() => void run(async (exerciseId) => {
            const ex = (await db.exercises.get(exerciseId))!;
            await addEntry(db, plan.id, exerciseId, startingTargets(ex));
          }, `${name} added to ${plan.name}`)()}
        />
      ))}
    </Sheet>
  );
}

/** An exercise from the library that isn't yours yet. */
export function LibraryExerciseScreen({ entry, back }: { entry: LibraryExercise; back: string }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="screen">
      <Header title={entry.name} back={back} />
      <p className="subtitle">{aboutWithMuscle({ ...entry, entry })}</p>
      <AboutExercise entry={entry} back={currentPath()} />
      <MainAction icon="plus" onClick={() => setAdding(true)}>Add to a workout</MainAction>
      {adding && <AddToWorkout id={entry.id} name={entry.name} onClose={() => setAdding(false)} />}
    </div>
  );
}

/* ---------- skills, step by step ---------- */

const usePlaces = () => useLiveQuery(async () => new Map(await Promise.all(PATHS.map(async (p) => [p.id, await placeOnPath(db, p)] as const))), []);

/** Every path, with how far you are (W-33). */
export function SkillList() {
  const places = usePlaces();
  return (
    <div className="screen">
      <Header title="Skills" back="/exercises" />
      <p className="subtitle">Step by step, from what you can do now to the whole thing. Log a step and it finds your place.</p>
      <ul className="list">
        {PATHS.map((p) => {
          const at = places?.get(p.id);
          const begun = at && (at.now > 0 || at.tried.size > 0);
          return (
            <li key={p.id}>
              <ListRow title={p.name} caption={p.about} end={begun ? (at.now >= p.steps.length ? 'done' : `step ${at.now + 1} of ${p.steps.length}`) : `${p.steps.length} steps`} onClick={() => navigate(`/skills/${p.id}`)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One path: its steps, where you are, and what to reach before the next. */
export function SkillPath({ id, back = '/skills' }: { id: string; back?: string }) {
  const path = PATHS.find((p) => p.id === id);
  const at = useLiveQuery(async () => (path ? placeOnPath(db, path) : null), [id]);
  const [adding, setAdding] = useState(false);
  if (!path) return <div className="screen"><Header title="Skills" back="/skills" /><p className="muted">There is no such path.</p></div>;
  const now = Math.min(at?.now ?? 0, path.steps.length - 1);
  const current = libraryByName(path.steps[now][0])!;
  const done = !!at && at.now >= path.steps.length;
  return (
    <div className="screen">
      <Header title={path.name} back={back} />
      <p className="subtitle">{path.about}</p>
      <ol className="plan-list steps">
        {path.steps.map(([name, goal], i) => (
          <li key={name}>
            <button aria-current={!done && i === now ? 'step' : undefined} onClick={() => navigate(pageOf(at?.ids[i] ?? libraryByName(name)!.id, currentPath()))}>
              <StepMark done={!!at && i < at.now} now={!done && i === now} />
              <span className="plan-name">{name}</span>
              <span className="plan-sets">{goal ? `reach ${goal}` : 'the goal'}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="small-print muted">Once you reach what is written beside a step, go on to the next. Train each one two or three times a week, fresh, and stop a hold before your form goes.</p>
      {!done && <MainAction icon="plus" onClick={() => setAdding(true)}>Add {current.name}</MainAction>}
      {adding && <AddToWorkout id={at?.ids[now] ?? current.id} name={current.name} onClose={() => setAdding(false)} />}
    </div>
  );
}

export const librarySize = LIBRARY.length;
