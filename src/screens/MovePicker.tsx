import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type WarmupMove } from '../db/db';
import { myChoice, notMine } from '../db/library';
import { AREAS, MOVES, type Area, type Move, type MoveUse } from '../db/moveData';
import { kindOf } from '../db/routines';
import { addMove, moveAmount, removeMove } from '../db/warmups';
import { goBack } from '../router';
import { SegmentedSwitch } from '../ui/components';
import { Icon } from '../ui/icons';
import { attempt, ErrorText, Header } from './common';
import { ChipRow } from './MuscleChips';
import { OwnMove } from './Warmups';

const USES: { value: MoveUse; label: string }[] = [
  { value: 'ready', label: 'Getting ready' },
  { value: 'stretch', label: 'Stretches' },
];
const has = (term: string, text: string) => term.split(/\s+/).every((w) => text.toLowerCase().includes(w));
const asMove = (m: Move): WarmupMove => ({ name: m.name, reps: m.reps, seconds: m.seconds, ...(m.eachSide ? { eachSide: true } : {}), moveId: m.id });

/** Pick moves for a routine (W-33): tap one to add it, tap again to take it back. As many as you like, then Done. */
export function MovePicker({ routineId }: { routineId: string }) {
  const back = `/warmups/${routineId}`;
  const w = useLiveQuery(async () => (await db.warmups.get(routineId)) ?? null, [routineId]);
  const mine = useLiveQuery(() => db.exercises.toArray(), []);
  const [use, setUse] = useState<MoveUse | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [search, setSearch] = useState('');
  const [own, setOwn] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  if (!w) return <div className="screen"><Header title="Add moves" back={back} />{w === null && <p className="muted">This routine no longer exists.</p>}</div>;

  const term = search.trim().toLowerCase();
  const now = use ?? (kindOf(w) === 'warmup' ? 'ready' : 'stretch');
  // Searching looks through both kinds at once.
  const shown = MOVES.filter((m) => (term ? has(term, `${m.name} ${m.area} ${m.gear}`) : m.use === now) && (!area || m.area === area));
  const areas = AREAS.filter((a) => MOVES.some((m) => m.area === a && (term || m.use === now)));
  const exercises = term && mine ? [...mine.filter((e) => !e.archived).map(myChoice), ...notMine(mine)].filter((e) => e.kind !== 'activity' && has(term, `${e.name} ${e.muscleGroup}`)).slice(0, 12) : [];

  const toggle = (key: string, move: WarmupMove) =>
    attempt(async () => {
      if (!added.includes(key)) {
        await addMove(db, routineId, move);
        setAdded((a) => [...a, key]);
        return;
      }
      // Take back the one just added: the last by that name.
      const moves = (await db.warmups.get(routineId))?.moves ?? [];
      const at = moves.map((m) => m.name).lastIndexOf(move.name);
      if (at >= 0) await removeMove(db, routineId, at);
      setAdded((a) => a.filter((x) => x !== key));
    }, setError);

  const row = (key: string, move: WarmupMove, about: string) => {
    const on = added.includes(key);
    return (
      <li key={key}>
        <button className={on ? 'pick-move on' : 'pick-move'} aria-pressed={on} onClick={() => void toggle(key, move)}>
          <span className="pick-text">
            <span className="row-main">{move.name}</span>
            <span className="row-sub">{about}</span>
          </span>
          <span className="pick-dose">{moveAmount(move)}</span>
          <span className="pick-mark"><Icon name={on ? 'check' : 'plus'} size={18} strong /></span>
        </button>
      </li>
    );
  };
  const groups = AREAS.map((a) => [a, shown.filter((m) => m.area === a)] as const).filter(([, l]) => l.length);

  return (
    <div className="screen">
      <Header title="Add moves" back={back} action={<button className="link" onClick={() => goBack(back)}>Done{added.length ? ` (${added.length})` : ''}</button>} />
      <input className="search" type="search" placeholder="Search moves" aria-label="Search moves" value={search} onChange={(e) => setSearch(e.target.value)} />
      {!term && (
        <div className="library-switch">
          <SegmentedSwitch label="Kind of move" options={USES} value={now} onChange={(u) => { setUse(u); setArea(null); }} />
        </div>
      )}
      <ChipRow label="Part of the body" options={areas} value={area} onChange={(a) => setArea(a as Area | null)} />
      <ErrorText message={error} />
      {groups.map(([a, list]) => (
        <section key={a} aria-label={a}>
          <h2 className="group-title">{a}</h2>
          <ul className="list">{list.map((m) => row(m.id, asMove(m), [m.how, m.gear && `Needs: ${m.gear.toLowerCase()}.`, m.level === 3 && 'Advanced.'].filter(Boolean).join(' ')))}</ul>
        </section>
      ))}
      {exercises.length > 0 && (
        <section aria-label="Exercises">
          <h2 className="group-title">Exercises</h2>
          <ul className="list">
            {exercises.map((e) => row(`x-${e.id}`, { name: e.name, reps: e.kind === 'timed' ? null : 10, seconds: e.kind === 'timed' ? 20 : null }, e.entry?.how ?? e.muscleGroup))}
          </ul>
        </section>
      )}
      {!shown.length && !exercises.length && <p className="muted">No moves match.</p>}
      <button className="btn-secondary block" onClick={() => setOwn(true)}>{search.trim() ? `Add “${search.trim()}” as your own` : 'Write your own move'}</button>
      {own && <OwnMove routineId={routineId} name={search.trim()} onDone={() => setOwn(false)} />}
    </div>
  );
}
