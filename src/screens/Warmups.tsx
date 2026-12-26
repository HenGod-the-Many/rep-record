import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Focus, type RoutineKind, type Session, type WarmupMove } from '../db/db';
import { FOCUS_NAME, FOCUSES } from '../db/focus';
import { moveById } from '../db/moveData';
import { getEntries } from '../db/plans';
import { restLabel } from '../db/prefs';
import { fitsByItself, kindOf, pickedFor, routineDone, routineFor, routineTotal, sessionRoutine, toggleMove, type Part } from '../db/routines';
import {
  addMove,
  createWarmup,
  deleteWarmup,
  duplicateWarmup,
  KIND_NAME,
  listWarmups,
  moveAmount,
  plansUsingWarmup,
  removeMove,
  renameWarmup,
  reorderMove,
  REST_BETWEEN,
  setPlanRoutine,
  setWarmupFits,
  setWarmupRest,
  setWarmupRounds,
  updateMove,
} from '../db/warmups';
import { navigate } from '../router';
import { ListRow, MainAction, MoreMenu, SegmentedSwitch } from '../ui/components';
import { ChoiceRow } from '../ui/ChoiceRow';
import { Icon } from '../ui/icons';
import { confirmSheet, Sheet } from '../ui/overlays';
import { attempt, ErrorText, Header, RenameField, RoundsStepper } from './common';
import { LibraryTop, NewSheet } from './Library';
import { canBe, routineLine } from './Player';
import { setLogPlace } from '../logView';

const GROUPS: { kind: RoutineKind; title: string; about: string }[] = [
  { kind: 'warmup', title: 'Warm-ups', about: 'The one that fits what you train that day comes up by itself.' },
  { kind: 'cooldown', title: 'Cool-downs', about: 'So does its cool-down, after your last set.' },
  { kind: 'stretch', title: 'Stretching', about: 'Sessions to do on their own, whenever you like.' },
];
const NAME: Record<RoutineKind, string> = { warmup: 'Warm-up', cooldown: 'Cool-down', stretch: 'Stretching' };

/** Library, Warm-ups: every routine by kind (W-16, W-33). */
export function WarmupList() {
  const all = useLiveQuery(() => listWarmups(db), []);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<RoutineKind>('warmup');
  return (
    <div className="screen">
      <LibraryTop part="warmups" addLabel="New routine" onAdd={() => setAdding(true)} />
      {GROUPS.map((g) => {
        const list = (all ?? []).filter((w) => kindOf(w) === g.kind);
        return (
          <section key={g.kind} aria-label={g.title}>
            <h2 className="group-title">{g.title}</h2>
            <p className="small-print muted">{g.about}</p>
            <ul className="list">
              {list.map((w) => (
                <li key={w.id}>
                  <ListRow title={w.name} caption={routineLine(w)} end={w.fits && FOCUS_NAME[w.fits]} onClick={() => navigate(`/warmups/${w.id}`)} />
                </li>
              ))}
            </ul>
            {all && list.length === 0 && <p className="muted">None yet.</p>}
          </section>
        );
      })}
      {adding && (
        <NewSheet title="New routine" label="Name" placeholder="e.g. Shoulder prep" onCreate={async (name) => navigate(`/warmups/${await createWarmup(db, name, kind)}`)} onClose={() => setAdding(false)}>
          <SegmentedSwitch label="Kind" options={(['warmup', 'cooldown', 'stretch'] as const).map((k) => ({ value: k, label: NAME[k] }))} value={kind} onChange={setKind} />
        </NewSheet>
      )}
    </div>
  );
}

const SECONDS_STEP = 5;

/**
 * One move: how much of it, on each side or not, and how it is done. Changing one
 * saves as you go; a new one has its Add button.
 */
export function MoveSheet({ initial, isNew, onSave, onRemove, onClose }: { initial: WarmupMove; isNew?: boolean; onSave: (m: WarmupMove) => Promise<boolean>; onRemove?: () => void; onClose: () => void }) {
  const [m, setM] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const timed = m.seconds !== null;
  const value = (timed ? m.seconds : m.reps) ?? 0;
  const how = moveById(m.moveId)?.how;
  const save = async (next: WarmupMove) => {
    setM(next);
    if (!isNew && next.name.trim()) await onSave(next);
  };
  const setValue = (v: number) => {
    const n = Math.max(1, Math.min(timed ? 3600 : 999, Math.round(v) || 1));
    void save({ ...m, reps: timed ? null : n, seconds: timed ? n : null });
  };
  // A name still being typed is saved when the sheet closes.
  const latest = useRef(m);
  latest.current = m;
  const close = async () => {
    if (!isNew && latest.current.name.trim() && latest.current.name !== initial.name) await onSave(latest.current);
    onClose();
  };
  const add = async () => {
    if (!m.name.trim()) return setError('Give the move a name.');
    if (await onSave(m)) onClose();
  };
  return (
    <Sheet title={isNew ? 'Your own move' : initial.name} sub={how} scroll onClose={() => void close()}>
      <div className="stack">
        {(isNew || !m.moveId) && (
          <input aria-label="Move name" placeholder="e.g. Arm circles" data-first={isNew || undefined} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
        )}
        <div className="segmented two" role="group" aria-label="Reps or time">
          <button className={!timed ? 'active' : ''} aria-pressed={!timed} onClick={() => timed && void save({ ...m, reps: 10, seconds: null })}>Reps</button>
          <button className={timed ? 'active' : ''} aria-pressed={timed} onClick={() => !timed && void save({ ...m, reps: null, seconds: 30 })}>Time</button>
        </div>
        <Amount key={String(timed)} timed={timed} value={value} onChange={setValue} />
        <label className="switch-row switch-label">
          <input type="checkbox" checked={!!m.eachSide} onChange={(e) => void save({ ...m, eachSide: e.target.checked })} />
          <span>On each side</span>
        </label>
        <ErrorText message={error} />
      </div>
      <div className="ui-sheet-actions">
        <button className="btn-primary" onClick={() => void (isNew ? add() : close())}>{isNew ? 'Add move' : 'Done'}</button>
        {onRemove && <button className="btn-danger" onClick={() => { onRemove(); onClose(); }}>Remove from this routine</button>}
        {isNew && <button className="btn-secondary" onClick={onClose}>Cancel</button>}
      </div>
    </Sheet>
  );
}

function Amount({ timed, value, onChange }: { timed: boolean; value: number; onChange: (v: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const step = timed ? SECONDS_STEP : 1;
  const to = (d: -1 | 1) => {
    setTyped(null);
    // Seconds go by fives: 12 up is 15, not 17.
    onChange(d > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step);
  };
  return (
    <div className="amount">
      <button aria-label={timed ? '5 seconds less' : 'One rep less'} disabled={value <= step} onClick={() => to(-1)}>−</button>
      <label>
        <input
          inputMode="numeric"
          aria-label={timed ? 'Seconds' : 'Reps'}
          value={typed ?? String(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={() => {
            if (typed !== null) onChange(Number(typed));
            setTyped(null);
          }}
        />
        <span>{timed ? 'seconds' : 'reps'}</span>
      </label>
      <button aria-label={timed ? '5 seconds more' : 'One rep more'} onClick={() => to(1)}>+</button>
    </div>
  );
}

/** One routine: start it, its moves, and how it runs. */
export function WarmupEdit({ warmupId }: { warmupId: string }) {
  const data = useLiveQuery(async () => {
    const w = await db.warmups.get(warmupId);
    return w ? { w, used: await plansUsingWarmup(db, warmupId), dates: await db.plans.filter((p) => !!p.hidden && (p.warmupId === warmupId || p.cooldownId === warmupId)).count() } : null;
  }, [warmupId]);
  const [editing, setEditing] = useState<number | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (data === undefined) return <div className="screen"><Header title="Warm-up" back="/warmups" /></div>;
  if (data === null) {
    return (
      <div className="screen">
        <Header title="Warm-up" back="/warmups" />
        <p className="muted">This routine no longer exists.</p>
      </div>
    );
  }
  const { w, used, dates } = data;
  const kind = kindOf(w);
  const remove = async () => {
    const where = [...used, ...(dates ? [`${dates} edited ${dates === 1 ? 'date' : 'dates'}`] : [])];
    const body = [
      where.length ? `${where.join(', ')} will get the one that fits instead.` : '',
      w.fits ? `${FOCUS_NAME[w.fits]} will get the nearest other one.` : '',
      'Past workouts keep it.',
    ].filter(Boolean).join(' ');
    if ((await confirmSheet({ title: `Delete ${w.name}?`, body, confirm: `Delete ${KIND_NAME[kind]}`, danger: true })) && (await attempt(() => deleteWarmup(db, w.id), setError))) navigate('/warmups');
  };
  const duplicate = () => attempt(async () => navigate(`/warmups/${await duplicateWarmup(db, w.id)}`), setError);
  const add = () => navigate(`/warmups/${w.id}/add`);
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
              { label: 'Make a copy', onSelect: () => void duplicate() },
              { label: `Delete ${KIND_NAME[kind]}`, danger: true, onSelect: () => void remove() },
            ]}
          />
        }
      />
      {renaming !== null && <RenameField label="Name" initial={renaming} onSave={(n) => renameWarmup(db, w.id, n)} onClose={() => setRenaming(null)} onError={setError} />}
      <p className="subtitle">{[NAME[kind], routineLine(w)].join(', ')}</p>
      {w.moves.length > 0 && <MainAction icon="play" onClick={() => navigate(`/warmups/${w.id}/go`)}>Start</MainAction>}
      <ErrorText message={error} />
      <ol className="move-list">
        {w.moves.map((m, i) => (
          <li key={i} className="move-row">
            <button className="move-main" onClick={() => setEditing(i)}>
              <span>{m.name}</span>
              <span className="muted">{moveAmount(m)}</span>
            </button>
            <button className="icon-btn" aria-label={`Move ${m.name} up`} disabled={i === 0} onClick={() => attempt(() => reorderMove(db, w.id, i, -1), setError)}><Icon name="arrow-up" size={20} /></button>
            <button className="icon-btn" aria-label={`Move ${m.name} down`} disabled={i === w.moves.length - 1} onClick={() => attempt(() => reorderMove(db, w.id, i, 1), setError)}><Icon name="arrow-down" size={20} /></button>
          </li>
        ))}
      </ol>
      {w.moves.length === 0 ? <MainAction icon="plus" onClick={add}>Add moves</MainAction> : <button className="btn-secondary block" onClick={add}>+ Add moves</button>}
      <section className="plan-options" aria-label="Options">
        {kind !== 'stretch' && (
          <ChoiceRow
            title="Comes up by itself on"
            about="Which kind of day gets it when you haven't picked one. Only one can have each kind of day, so this takes over."
            choices={[{ value: '', label: 'No days' }, ...FOCUSES.map((f) => ({ value: f as string, label: FOCUS_NAME[f] }))]}
            value={w.fits ?? ''}
            onChange={(f) => void attempt(() => setWarmupFits(db, w.id, (f || null) as Focus | null), setError)}
          />
        )}
        <ChoiceRow
          title="Rest between moves"
          about="Timed moves always give you 5 seconds to get ready."
          choices={[...new Set([...REST_BETWEEN, w.restSeconds ?? 0])].sort((a, b) => a - b).map((s) => ({ value: s, label: s === 0 ? 'None' : restLabel(s) }))}
          value={w.restSeconds ?? 0}
          onChange={(s) => void attempt(() => setWarmupRest(db, w.id, s), setError)}
        />
        <RoundsStepper value={w.rounds ?? 1} max={10} onChange={(n) => attempt(() => setWarmupRounds(db, w.id, n), setError)} />
        {used.length > 0 && <p className="small-print muted">Picked for {used.join(', ')}.</p>}
      </section>
      {editing !== null && w.moves[editing] && (
        <MoveSheet
          key={editing}
          initial={w.moves[editing]}
          onSave={(m) => attempt(() => updateMove(db, w.id, editing, m), setError)}
          onRemove={() => void attempt(() => removeMove(db, w.id, editing), setError)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/** Add a move of your own words to a routine. */
export function OwnMove({ routineId, name, onDone }: { routineId: string; name: string; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <MoveSheet isNew initial={{ name, reps: 10, seconds: null }} onSave={(m) => attempt(() => addMove(db, routineId, m), setError)} onClose={onDone} />
      <ErrorText message={error} />
    </>
  );
}

const FIT = 'fit';
const NONE = 'none';

/** A plan's warm-up or cool-down: the one that fits, one you pick, or none. */
export function PlanRoutineChoice({ planId, part }: { planId: string; part: Part }) {
  const data = useLiveQuery(async () => {
    const plan = await db.plans.get(planId);
    if (!plan) return null;
    const auto = await fitsByItself(db);
    const picked = await pickedFor(db, plan, part);
    const bare = { ...plan, sourcePlanId: null, warmupId: undefined, cooldownId: undefined };
    const fit = auto ? (await routineFor(db, bare, part, await getEntries(db, planId))).routine : undefined;
    return { auto, picked, fit, all: (await listWarmups(db)).filter((w) => canBe(part, w)) };
  }, [planId, part]);
  const [error, setError] = useState<string | null>(null);
  if (!data) return null;
  const { auto, picked, fit, all } = data;
  const value = picked === null ? NONE : picked && all.some((w) => w.id === picked) ? picked : auto ? FIT : NONE;
  return (
    <>
      <ChoiceRow
        title={NAME[part]}
        about={part === 'warmup' ? 'Comes first when you start this workout.' : 'Comes after your last set.'}
        choices={[
          ...(auto ? [{ value: FIT, label: 'The one that fits', short: fit?.name ?? 'None', meaning: fit ? `Now ${fit.name}. It follows what is in the workout.` : 'Add exercises and it picks one.' }] : []),
          { value: NONE, label: 'None' },
          ...all.map((w) => ({ value: w.id, label: w.name, meaning: routineLine(w) })),
        ]}
        value={value}
        onChange={(v) => void attempt(() => setPlanRoutine(db, planId, part, v === FIT ? undefined : v === NONE ? null : v), setError)}
      />
      <ErrorText message={error} />
    </>
  );
}

/** In the list of every set: the warm-up first, the cool-down last. Each move ticks with a tap; it folds when all are done. */
export function RoutineCard({ session, part }: { session: Session; part: Part }) {
  const r = sessionRoutine(session, part);
  const total = routineTotal(r);
  const done = routineDone(r);
  const [open, setOpen] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const finished = session.finishedAt !== null;
  useEffect(() => setOpen(null), [r.name]);
  // Nothing was done of it, and the workout is over: nothing to show.
  if (total === 0 || (finished && done === 0)) return null;
  const all = done === total;
  const word = NAME[part];
  if (!(open ?? (part === 'warmup' && !all && !finished))) {
    return (
      <section className="card warmup-done" aria-label={word}>
        <span>{all && <span className="step-mark done"><Icon name="check" size={15} strong /></span>}{all ? `${word} done` : <>{word} <span className="row-sub">{done ? `${done} of ${total}` : r.name}</span></>}</span>
        <button className="ui-text-btn" onClick={() => setOpen(true)}>Show</button>
      </section>
    );
  }
  const checked = new Set(r.checked);
  return (
    <section className="card warmup-card" aria-label={word}>
      <div className="section-head">
        <div className="card-title">{word} <span className="row-sub">{done} of {total}</span></div>
        <button className="ui-text-btn" onClick={() => setOpen(false)}>Hide</button>
      </div>
      {!finished && !all && <button className="btn-secondary one-at-a-time" onClick={() => setLogPlace(session.id, { view: 'focus', unit: part })}>One move at a time</button>}
      {Array.from({ length: r.rounds }, (_, n) => (
        <div key={n}>
          {r.rounds > 1 && <div className="group-title">Round {n + 1} of {r.rounds}</div>}
          <ul className="warmup-moves">
            {r.moves.map((m, i) => {
              // Round n's move i is position n * moves.length + i (W-19).
              const at = n * r.moves.length + i;
              return (
                <li key={at}>
                  <button
                    className={`warmup-move${checked.has(at) ? ' checked' : ''}`}
                    aria-pressed={checked.has(at)}
                    aria-label={r.rounds > 1 ? `${m.name}, round ${n + 1}` : undefined}
                    onClick={() => attempt(() => toggleMove(db, session.id, part, at), setError)}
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
    </section>
  );
}

