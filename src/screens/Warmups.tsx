import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Session, type WarmupMove } from '../db/db';
import {
  addMove,
  createWarmup,
  deleteWarmup,
  listWarmups,
  moveAmount,
  plansUsingWarmup,
  removeMove,
  renameWarmup,
  reorderMove,
  setPlanWarmup,
  setWarmupRounds,
  toggleWarmupMove,
  updateMove,
} from '../db/warmups';
import { navigate } from '../router';
import { confirmSheet } from '../ui/overlays';
import { attempt, ErrorText, Header, RenameField, RoundsStepper } from './common';
import { Icon } from '../ui/icons';
import { ListRow, MoreMenu } from '../ui/components';
import { ChoiceRow } from '../ui/ChoiceRow';
import { LibraryTop, NewSheet } from './Library';

/** Plans tab → Warm-ups: the list of routines (W-16). */
export function WarmupList() {
  const warmups = useLiveQuery(() => listWarmups(db), []);
  const [adding, setAdding] = useState(false);
  return (
    <div className="screen">
      <LibraryTop part="warmups" addLabel="New warm-up" onAdd={() => setAdding(true)} />
      <p className="small-print muted">Attach a warm-up to a workout and it comes first when you start that workout.</p>
      <ul className="list">
        {(warmups ?? []).map((w) => (
          <li key={w.id}>
            <ListRow title={w.name} caption={`${w.moves.length} ${w.moves.length === 1 ? 'move' : 'moves'}${(w.rounds ?? 1) > 1 ? `, ${w.rounds} rounds` : ''}`} onClick={() => navigate(`/warmups/${w.id}`)} />
          </li>
        ))}
      </ul>
      {warmups && warmups.length === 0 && <p className="muted">No warm-ups yet.</p>}
      {adding && <NewSheet title="New warm-up" label="New warm-up name" onCreate={async (name) => navigate(`/warmups/${await createWarmup(db, name)}`)} onClose={() => setAdding(false)} />}
    </div>
  );
}

/** The boxes for one move: name, then reps or a time (minutes and seconds). */
/**
 * A move's name and reps or time. Adding a move keeps its button. Editing a move
 * saves as you change (W-25, R-17.6): each box when it is left, Reps/Time at once;
 * Done closes it.
 */
function MoveForm(props: { initial?: WarmupMove; submitLabel: string; onSubmit: (m: WarmupMove) => Promise<boolean>; onCancel?: () => void; live?: boolean; onDone?: () => void }) {
  const i = props.initial;
  const [name, setName] = useState(i?.name ?? '');
  const [timed, setTimed] = useState(i ? i.seconds !== null : false);
  const [count, setCount] = useState(i?.reps !== null && i?.reps !== undefined ? String(i.reps) : '10');
  const [min, setMin] = useState(i?.seconds ? String(Math.floor(i.seconds / 60)) : '1');
  const [sec, setSec] = useState(i?.seconds ? String(i.seconds % 60) : '0');
  const moveFor = (t: boolean): WarmupMove =>
    t ? { name, reps: null, seconds: Number(min || 0) * 60 + Number(sec || 0) } : { name, reps: Number(count), seconds: null };
  const submit = async () => {
    const ok = await props.onSubmit(moveFor(timed));
    if (ok && !props.initial) setName('');
    if (ok) props.onDone?.();
  };
  const save = props.live ? () => void props.onSubmit(moveFor(timed)) : undefined;
  // Live: a change still in a box is saved when the editor or screen closes (tapping Back mid-typing).
  const latest = useRef({ move: moveFor(timed), live: !!props.live, onSubmit: props.onSubmit });
  latest.current = { move: moveFor(timed), live: !!props.live, onSubmit: props.onSubmit };
  useEffect(
    () => () => {
      const l = latest.current;
      if (l.live) void l.onSubmit(l.move);
    },
    [],
  );
  const choose = (t: boolean) => {
    setTimed(t);
    if (props.live) void props.onSubmit(moveFor(t));
  };
  return (
    <div className="stack move-form">
      <input aria-label="Move name" placeholder="e.g. Arm circles" value={name} onChange={(e) => setName(e.target.value)} onBlur={save} />
      <div className="segmented two" role="group" aria-label="Reps or time">
        <button className={!timed ? 'active' : ''} aria-pressed={!timed} onClick={() => choose(false)}>Reps</button>
        <button className={timed ? 'active' : ''} aria-pressed={timed} onClick={() => choose(true)}>Time</button>
      </div>
      {timed ? (
        <div className="height-boxes">
          <div className="input-unit">
            <input inputMode="numeric" aria-label="Minutes" value={min} onChange={(e) => setMin(e.target.value)} onBlur={save} />
            <span className="muted">min</span>
          </div>
          <div className="input-unit">
            <input inputMode="numeric" aria-label="Seconds" value={sec} onChange={(e) => setSec(e.target.value)} onBlur={save} />
            <span className="muted">s</span>
          </div>
        </div>
      ) : (
        <div className="input-unit">
          <input inputMode="numeric" aria-label="Reps" value={count} onChange={(e) => setCount(e.target.value)} onBlur={save} />
          <span className="muted">reps</span>
        </div>
      )}
      {props.live && <p className="ui-caption">Changes save when you leave a box.</p>}
      <div className={props.onCancel ? 'button-row two' : ''}>
        <button className={`btn-primary${props.onCancel ? '' : ' block'}`} onClick={submit}>{props.submitLabel}</button>
        {props.onCancel && <button className="btn-secondary" onClick={props.onCancel}>Cancel</button>}
      </div>
    </div>
  );
}

/** One routine: its moves (edit, reorder, remove), add a move, rename, delete. */
export function WarmupEdit({ warmupId }: { warmupId: string }) {
  const data = useLiveQuery(async () => {
    const w = await db.warmups.get(warmupId);
    return w ? { w, used: await plansUsingWarmup(db, warmupId), dateCopies: await db.plans.filter((p) => !!p.hidden && p.warmupId === warmupId).count() } : null;
  }, [warmupId]);
  const [editing, setEditing] = useState<number | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (data === undefined) return <div className="screen"><Header title="Warm-up" back="/warmups" /></div>;
  if (data === null) {
    return (
      <div className="screen">
        <Header title="Warm-up" back="/warmups" />
        <p className="muted">This warm-up no longer exists.</p>
      </div>
    );
  }
  const { w, used, dateCopies } = data;
  const remove = async () => {
    const where = [...used, ...(dateCopies ? [`${dateCopies} edited ${dateCopies === 1 ? 'date' : 'dates'}`] : [])];
    const body = where.length ? `It will be removed from ${where.join(', ')}. Past workouts keep it.` : undefined;
    if ((await confirmSheet({ title: `Delete ${w.name}?`, body, confirm: 'Delete warm-up', danger: true })) && (await attempt(() => deleteWarmup(db, w.id), setError))) navigate('/warmups');
  };
  return (
    <div className="screen">
      <Header
        title={w.name}
        back="/warmups"
        action={
          <MoreMenu
            label={`More for ${w.name}`}
            items={[
              { label: 'Rename', onSelect: () => setRenaming(w.name) },
              { label: 'Delete warm-up', danger: true, onSelect: remove },
            ]}
          />
        }
      />
      {renaming === null ? null : (
        <RenameField label="Warm-up name" initial={renaming} onSave={(n) => renameWarmup(db, w.id, n)} onClose={() => setRenaming(null)} onError={setError} />
      )}
      {used.length > 0 && <p className="small-print muted">Used by {used.join(', ')}.</p>}
      <RoundsStepper value={w.rounds ?? 1} max={10} onChange={(n) => attempt(() => setWarmupRounds(db, w.id, n), setError)} />
      <ol className="move-list">
        {w.moves.map((m, i) =>
          editing === i ? (
            <li key={i}>
              <MoveForm
                initial={m}
                live
                submitLabel="Done"
                onSubmit={async (mv) => {
                  if (mv.name === m.name && mv.reps === m.reps && mv.seconds === m.seconds) return true;
                  return attempt(() => updateMove(db, w.id, i, mv), setError);
                }}
                onDone={() => setEditing(null)}
              />
            </li>
          ) : (
            <li key={i} className="move-row">
              <button className="move-main" onClick={() => setEditing(i)}>
                <span>{m.name}</span>
                <span className="muted">{moveAmount(m)}</span>
              </button>
              <button className="icon-btn" aria-label={`Move ${m.name} up`} disabled={i === 0 || editing !== null} onClick={() => attempt(() => reorderMove(db, w.id, i, -1), setError)}><Icon name="arrow-up" size={20} /></button>
              <button className="icon-btn" aria-label={`Move ${m.name} down`} disabled={i === w.moves.length - 1 || editing !== null} onClick={() => attempt(() => reorderMove(db, w.id, i, 1), setError)}><Icon name="arrow-down" size={20} /></button>
              <button className="icon-btn" aria-label={`Remove ${m.name}`} disabled={editing !== null} onClick={() => attempt(() => removeMove(db, w.id, i), setError)}><Icon name="close" size={20} /></button>
            </li>
          ),
        )}
      </ol>
      {w.moves.length === 0 && <p className="muted">No moves yet. Add the first one below.</p>}
      <section className="card">
        <div className="card-title">Add a move</div>
        <MoveForm submitLabel="Add move" onSubmit={(m) => attempt(() => addMove(db, w.id, m), setError)} />
      </section>
      <ErrorText message={error} />
    </div>
  );
}

/** The plan's Warm-up choice, on the plan screen. */
export function PlanWarmupChoice({ planId, value }: { planId: string; value: string | null | undefined }) {
  const warmups = useLiveQuery(() => listWarmups(db), []);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <ChoiceRow
        title="Warm-up"
        about="It comes first when you start this workout. Make more in the Library, under Warm-ups."
        choices={[{ value: '', label: 'None' }, ...(warmups ?? []).map((w) => ({ value: w.id, label: w.name }))]}
        value={value ?? ''}
        onChange={(id) => void attempt(() => setPlanWarmup(db, planId, id || null), setError)}
      />
      <ErrorText message={error} />
    </>
  );
}

/** The warm-up's moves, each one tap to check off, round by round. */
export function WarmupMoves({ session }: { session: Session }) {
  const moves = session.warmupMoves ?? [];
  const rounds = session.warmupRounds ?? 1;
  const checked = new Set(session.warmupChecked ?? []);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {Array.from({ length: rounds }, (_, r) => (
        <div key={r}>
          {rounds > 1 && <div className="group-title">Round {r + 1} of {rounds}</div>}
          <ul className="warmup-moves">
            {moves.map((m, i) => {
              // Round r's move i is position r * moves.length + i (W-19).
              const at = r * moves.length + i;
              return (
                <li key={at}>
                  <button
                    className={`warmup-move${checked.has(at) ? ' checked' : ''}`}
                    aria-pressed={checked.has(at)}
                    aria-label={rounds > 1 ? `${m.name}, round ${r + 1}` : undefined}
                    onClick={() => attempt(() => toggleWarmupMove(db, session.id, at), setError)}
                  >
                    <span className="tick" aria-hidden>{checked.has(at) && <Icon name="check" size={18} strong />}</span>
                    <span className="warmup-name">{m.name}</span>
                    <span className="muted">{moveAmount(m)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <ErrorText message={error} />
    </>
  );
}

/** In the list of every set: the warm-up first; it folds when all its moves are done. */
export function WarmupCard({ session }: { session: Session }) {
  const total = (session.warmupMoves?.length ?? 0) * (session.warmupRounds ?? 1);
  const checked = [...new Set(session.warmupChecked ?? [])].filter((i) => i < total).length;
  const [open, setOpen] = useState(false);
  if (total === 0) return null;
  const done = checked === total;
  if (done && !open) {
    return (
      <section className="card warmup-done">
        <span><span className="step-mark done"><Icon name="check" size={15} strong /></span> Warm-up done</span>
        <button className="ui-text-btn" onClick={() => setOpen(true)}>Show</button>
      </section>
    );
  }
  return (
    <section className="card warmup-card" aria-label="Warm-up">
      <div className="section-head">
        <div className="card-title">Warm-up <span className="row-sub">{checked} of {total}</span></div>
        {done && <button className="ui-text-btn" onClick={() => setOpen(false)}>Hide</button>}
      </div>
      <WarmupMoves session={session} />
    </section>
  );
}
