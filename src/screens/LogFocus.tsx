import { useRef, useState, type ReactNode } from 'react';
import { db, type Exercise, type PlanExercise, type Session, type SetLog } from '../db/db';
import { restClock } from './WorkoutBar';
import { aboutDuration } from '../db/predictions';
import { groupLabel } from '../db/groups';
import { isPaused, pauseTimer, resumeTimer, setDifficulty } from '../db/logging';
import { platesText, type LoggingPrefs } from '../db/prefs';
import { marksBefore, recordSets } from '../db/stats';
import type { Pace } from '../db/timing';
import { displayNumber, parseWeight, type Unit } from '../db/units';
import { formatTargets } from '../format';
import { setLogPlace, useLogPlace } from '../logView';
import { adjustRest, stopRest, useRest } from '../rest';
import { currentPath, goBack, navigate } from '../router';
import { useLiveQuery } from 'dexie-react-hooks';
import { MainAction, MoreMenu, Plate, TextButton, type MenuItem } from '../ui/components';
import { Icon } from '../ui/icons';
import { Sheet } from '../ui/overlays';
import { ActivityCard } from './ActivityCard';
import { attempt, ErrorText } from './common';
import { WorkoutNote } from './Journal';
import { Barbell, BigStepper, EffortScale, StepMark } from './logParts';
import { clockText, ExerciseCard, FoldedAdvice, RecordTag, SwapPanel, useWorkoutClock, type LogUnit, type Mode, type Slot, type TimerInput } from './LogWorkout';
import { setsLine } from '../db/did';
import { addRow, partsText, rowsOf, useSets, wholeOrNull } from './useSets';
import { routineMenu, SessionPlayer, SwapRoutineSheet } from './Player';
import { routineDone, routineTotal, sessionRoutine, type Part } from '../db/routines';
import { aboutRoutine } from '../routine';

/** A tap this soon after the last big one is the same finger bouncing: it must not log the next set or skip the rest. */
const BOUNCE_MS = 300;

interface Props {
  session: Session;
  units: LogUnit[];
  logs: SetLog[];
  entries: PlanExercise[];
  exercises: Map<string, Exercise>;
  unit: Unit;
  pace: Pace;
  prefs: LoggingPrefs;
  back: string;
  menu: MenuItem[];
  stopped: boolean;
  error: string | null;
  onError: (m: string | null) => void;
  onAdd: () => void;
  onFinish: () => void;
  onLogged: (m: Slot, setNumber: number, members: Slot[]) => void;
  /** Show every exercise with all its sets. */
  onAll: () => void;
}

/** The next thing to do: one set of one exercise. `of` is how many sets (or rounds) there are. */
interface Next {
  unit: LogUnit;
  slot: Slot;
  n: number;
  of: number;
}

type Open =
  | { kind: 'list' }
  | { kind: 'swap'; slot: Slot }
  | { kind: 'routine'; part: Part }
  | { kind: 'set'; slotId: string; n: number; mode?: Mode };

/**
 * One set at a time (W-32): the exercise, its weight and reps as big as they go,
 * and Done. Then the rest with the clock on the plate and what comes next. The
 * whole workout is one tap away ("Full list"), and every other thing a set can
 * do is in "…" or a tap on the set just done.
 */
export function LogFocus(props: Props) {
  const { session, units, logs, unit, onError } = props;
  const place = useLogPlace(session.id);
  const running = useRest();
  const rest = running && running.rest.sessionId === session.id ? running : null;
  const [open, setOpen] = useState<Open | null>(null);
  const [, refresh] = useState(0);
  const tapped = useRef(0);
  const once = (fn: () => void) => () => {
    if (Date.now() - tapped.current < BOUNCE_MS) return;
    tapped.current = Date.now();
    fn();
  };

  /** Every set still to do in an exercise or group, in the order it is done. */
  const openSets = (u: LogUnit): Next[] => {
    if (!u.group) {
      const slot = u.members[0];
      const of = slot.ex.kind === 'activity' ? 1 : rowsOf(session.id, slot.entry, slot.exId, slot.own);
      return Array.from({ length: of }, (_, i) => i + 1)
        .filter((n) => (slot.ex.kind === 'activity' ? slot.own.length === 0 : !slot.own.some((l) => l.setNumber === n)))
        .map((n) => ({ unit: u, slot, n, of }));
    }
    const of = u.members[0].entry.groupRounds ?? u.members[0].entry.targetSets;
    return Array.from({ length: of }, (_, i) => i + 1).flatMap((n) =>
      u.members
        .filter((m) => (m.ex.kind === 'activity' ? n === 1 && m.own.length === 0 : !m.own.some((l) => l.setNumber === n)))
        .map((slot) => ({ unit: u, slot, n, of })),
    );
  };

  const warm = sessionRoutine(session, 'warmup');
  const cool = sessionRoutine(session, 'cooldown');
  const warmDone = routineDone(warm) >= routineTotal(warm);
  const coolDone = routineDone(cool) >= routineTotal(cool);
  // The warm-up comes first, until it is done or passed over; the cool-down waits at the end.
  const warming = warm.moves.length > 0 && (place.unit === 'warmup' || (!warmDone && !place.pastWarmup && logs.length === 0 && place.unit == null));
  const cooling = cool.moves.length > 0 && place.unit === 'cooldown';
  const part: Part | null = warming ? 'warmup' : cooling ? 'cooldown' : null;

  const chosen = units.find((u) => u.key === place.unit);
  const current = chosen ?? units.find((u) => !u.done);
  const next = current ? openSets(current)[0] : undefined;
  const newest = logs.reduce<SetLog | null>((a, l) => (!a || l.loggedAt > a.loggedAt ? l : a), null);
  const at = current ? units.indexOf(current) : units.length;

  const choose = (key: string | null) => setLogPlace(session.id, { unit: key, pastWarmup: true });
  const logged = (n: Next) => {
    props.onLogged(n.slot, n.n, n.unit.members);
    // Its last set is done: go back to following the workout.
    if (chosen && openSets(chosen).length <= 1) choose(null);
  };
  const oneMore = (slot: Slot, key: string) => {
    addRow(session.id, slot.entry, slot.exId, slot.own);
    choose(key);
    refresh((x) => x + 1);
  };
  const paused = isPaused(session);
  const setMenu: MenuItem[] = part
    ? routineMenu(part, () => setOpen({ kind: 'routine', part }))
    : next && !rest && next.slot.ex.kind !== 'activity' && next.slot.ex.kind !== 'timed'
      ? [
          { label: 'Weight changed mid-set…', onSelect: () => setOpen({ kind: 'set', slotId: next.slot.entry.id, n: next.n, mode: { kind: 'weight', step: 'rep', setNumber: next.n } }) },
          { label: 'Failed this set…', onSelect: () => setOpen({ kind: 'set', slotId: next.slot.entry.id, n: next.n, mode: { kind: 'failed', step: 'value', setNumber: next.n } }) },
        ]
      : [];
  const menu: MenuItem[] = [
    ...setMenu,
    ...(session.loggedLater || props.stopped ? [] : [{ label: paused ? 'Resume the timer' : 'Pause the timer', onSelect: () => void attempt(() => (paused ? resumeTimer(db, session.id) : pauseTimer(db, session.id)), onError) }]),
    { label: 'Change sets or order', onSelect: props.onAll },
    { label: 'Finish workout…', onSelect: props.onFinish },
    ...props.menu,
  ];

  const timer: TimerInput = { session, entries: props.entries, logs, exercises: props.exercises, pace: props.pace, stopped: props.stopped };
  const top = (
    <div className="focus-top">
      <button className="header-back" aria-label="Back" onClick={() => goBack(props.back)}><Icon name="chevron-left" strong /></button>
      <div className="focus-bar" role="img" aria-label={at < units.length ? `Exercise ${at + 1} of ${units.length}` : `All ${units.length} exercises done`}>
        {units.map((u, i) => <span key={u.key} className={u.done ? 'done' : i === at ? 'now' : ''} />)}
      </div>
      {!session.loggedLater && <FocusClock {...timer} />}
      <MoreMenu label="More for this workout" items={menu} />
    </div>
  );
  const nameOf = (u: LogUnit) => (u.group ? u.members.map((m) => m.ex.name).join(' and ') : u.members[0].ex.name);
  const list = () => setOpen({ kind: 'list' });
  const coolDown = () => setLogPlace(session.id, { unit: 'cooldown', pastWarmup: true });
  const edit = (l: SetLog) => l.planExerciseId && setOpen({ kind: 'set', slotId: l.planExerciseId, n: l.setNumber });

  let step: ReactNode;
  if (part) {
    const first = units.find((u) => !u.done);
    step = (
      <SessionPlayer
        key={part}
        session={session}
        part={part}
        sound={props.prefs.restSound}
        after={first ? `On to ${nameOf(first)}` : 'Done'}
        onEnd={() => setLogPlace(session.id, part === 'warmup' ? { unit: null, pastWarmup: true } : { unit: null, pastCooldown: true })}
        onError={onError}
      />
    );
  } else if (rest) {
    step = (
      <RestStep
        rest={rest}
        did={didNow(newest, units)}
        next={next}
        advice={newest ? units.flatMap((u) => u.members).find((m) => m.entry.id === newest.planExerciseId && m.done) : undefined}
        {...props}
        onEdit={edit}
        onReady={once(() => stopRest(session.id))}
      />
    );
  } else if (units.length === 0) {
    step = (
      <div className="focus-middle">
        <h1 className="focus-name">{session.planName}</h1>
        <p className="muted">Nothing in it yet. Add your first exercise and log as you go.</p>
        <MainAction icon="plus" onClick={props.onAdd}>Add exercise</MainAction>
      </div>
    );
  } else if (next && next.slot.ex.kind === 'activity') {
    step = (
      <ActivityCard
        key={`${next.slot.entry.id}:${next.slot.exId}`}
        focus
        session={session}
        entry={next.slot.entry}
        exercise={next.slot.ex}
        original={props.exercises.get(next.slot.entry.exerciseId)}
        log={undefined}
        unit={unit}
        onLogged={() => logged(next)}
        links={<><TextButton onClick={() => setOpen({ kind: 'swap', slot: next.slot })}>Swap</TextButton><HistoryButton slot={next.slot} /><TextButton onClick={list}>Full list</TextButton></>}
      />
    );
  } else if (next) {
    step = (
      <SetStep
        key={`${next.slot.entry.id}:${next.slot.exId}`}
        next={next}
        {...props}
        once={once}
        newest={newest}
        onDone={() => logged(next)}
        onEdit={edit}
        onSwap={() => setOpen({ kind: 'swap', slot: next.slot })}
        onList={list}
      />
    );
  } else if (chosen) {
    const following = units.find((u) => !u.done);
    step = (
      <div className="focus-scroll">
        <h1 className="focus-name">{nameOf(chosen)}</h1>
        <p className="focus-where">All done</p>
        <ul className="list did-list">
          {chosen.members.flatMap((m) =>
            [...m.own].sort((a, b) => a.setNumber - b.setNumber).map((l) => (
              <li key={l.id}>
                <button className="row" onClick={() => (m.ex.kind === 'activity' ? props.onAll() : edit(l))}>
                  <span className="row-main">{chosen.group ? `${m.ex.name}, set ${l.setNumber}` : `Set ${l.setNumber}`}</span>
                  <span className="row-sub">{partsText(l.parts, m.ex.kind, unit)}{l.difficulty !== null ? `, rated ${l.difficulty}` : ''}</span>
                </button>
              </li>
            )),
          )}
        </ul>
        <div className="focus-foot">
          <MainAction onClick={once(following ? () => choose(null) : props.onFinish)}>{following ? `On to ${nameOf(following)}` : 'Finish workout'}</MainAction>
          <div className="focus-links">
            {!chosen.group && chosen.members[0].ex.kind !== 'activity' && <TextButton onClick={() => oneMore(chosen.members[0], chosen.key)}>One more set</TextButton>}
            <TextButton onClick={list}>Full list</TextButton>
          </div>
        </div>
      </div>
    );
  } else {
    const did = didNow(newest, units);
    const coolNext = cool.moves.length > 0 && !coolDone && !place.pastCooldown;
    const last = did[0]?.slot;
    const lastUnit = last && units.find((u) => u.members.includes(last));
    step = (
      <div className="focus-scroll">
        <h1 className="focus-name">That's everything</h1>
        {did.length > 0 && <DidNow did={did} {...props} onEdit={edit} />}
        {last && <FoldedAdvice sessionId={session.id} date={session.date} exercise={last.ex} entry={last.entry} unit={unit} named />}
        <WorkoutNote key={session.id} sessionId={session.id} value={session.journalNote} />
        <div className="focus-foot">
          {coolNext ? <MainAction onClick={once(coolDown)}>Cool down</MainAction> : <MainAction icon="check" onClick={once(props.onFinish)}>Finish workout</MainAction>}
          {coolNext && <p className="cool-line">{cool.name}, {aboutRoutine({ moves: cool.moves, rounds: cool.rounds, restSeconds: cool.rest })}</p>}
          <div className="focus-links">
            {coolNext && <TextButton onClick={once(props.onFinish)}>Finish workout</TextButton>}
            {last && lastUnit && !lastUnit.group && last.ex.kind !== 'activity' && <TextButton onClick={() => oneMore(last, lastUnit.key)}>One more set</TextButton>}
            <TextButton onClick={props.onAdd}>+ Add exercise</TextButton>
            <TextButton onClick={list}>Full list</TextButton>
          </div>
        </div>
      </div>
    );
  }

  const openSlot = open?.kind === 'set' ? units.flatMap((u) => u.members.map((m) => ({ u, m }))).find((x) => x.m.entry.id === open.slotId) : undefined;
  return (
    <div className="screen log-focus">
      {top}
      {step}
      <ErrorText message={props.error} />
      {open?.kind === 'list' && (
        <ListSheet
          {...props}
          timer={timer}
          now={part ?? current?.key}
          onPick={(key) => {
            setOpen(null);
            choose(key);
            stopRest(session.id);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === 'routine' && <SwapRoutineSheet session={session} part={open.part} onClose={() => setOpen(null)} />}
      {open?.kind === 'swap' && (
        <Sheet title={`Swap ${open.slot.ex.name}`} tall onClose={() => setOpen(null)}>
          <SwapPanel session={session} entry={open.slot.entry} current={open.slot.exId} original={props.exercises.get(open.slot.entry.exerciseId)} onDone={() => setOpen(null)} />
        </Sheet>
      )}
      {open?.kind === 'set' && openSlot && (
        <Sheet title={openSlot.m.ex.name} scroll onClose={() => setOpen(null)}>
          <ExerciseCard
            key={`${open.slotId}:${open.n}`}
            session={session}
            entry={openSlot.m.entry}
            exercise={openSlot.m.ex}
            original={props.exercises.get(openSlot.m.entry.exerciseId)}
            logs={openSlot.m.own}
            earlier={[]}
            exercises={props.exercises}
            unit={unit}
            prefs={props.prefs}
            onlySet={open.n}
            alone
            startMode={open.mode}
            onLogged={(n) => logged({ unit: openSlot.u, slot: openSlot.m, n, of: 0 })}
            onDone={() => setOpen(null)}
          />
          <div className="ui-sheet-actions"><button className="btn-primary" onClick={() => setOpen(null)}>Close</button></div>
        </Sheet>
      )}
    </div>
  );
}

/** The workout's running time, small in the corner. */
function FocusClock(props: TimerInput) {
  const { ms, paused, held, label } = useWorkoutClock(props);
  return (
    <span className={paused || held ? 'focus-clock paused' : 'focus-clock'} role="timer" aria-label={label}>
      {paused && <Icon name="pause" size={16} strong />}
      {clockText(ms)}
    </span>
  );
}

const HistoryButton = ({ slot }: { slot: Slot }) => (
  <TextButton onClick={() => navigate(`/exercises/${slot.ex.id}/history?back=${encodeURIComponent(currentPath())}`)}>History</TextButton>
);

/** The set just done; after a round, that round's set of each exercise. */
function didNow(newest: SetLog | null, units: LogUnit[]): { slot: Slot; log: SetLog }[] {
  const unit = newest && units.find((u) => u.members.some((m) => m.entry.id === newest.planExerciseId));
  if (!newest || !unit) return [];
  return unit.members.flatMap((slot) => {
    if (slot.ex.kind === 'activity') return [];
    const log = slot.own.find((l) => (unit.group ? l.setNumber === newest.setNumber : l.id === newest.id));
    return log ? [{ slot, log }] : [];
  });
}

/** What was just done, with how hard it was. A tap on it opens the set, to change or delete it. */
function DidNow({ did, session, unit, onError, onEdit }: Props & { did: { slot: Slot; log: SetLog }[]; onEdit: (l: SetLog) => void }) {
  const ids = did.map((d) => d.log.id).join();
  const records = useLiveQuery(async () => {
    const out = new Set<string>();
    for (const { slot, log } of did) {
      if (slot.ex.kind !== 'weight') continue;
      const best = recordSets(await marksBefore(db, session.id, slot.ex.id), slot.own);
      if (best.has(log.id)) out.add(log.id);
    }
    return out;
  }, [ids, did.map((d) => partsText(d.log.parts, d.slot.ex.kind, 'lb')).join()]);
  const many = did.length > 1;
  return (
    <div className="did">
      {did.map(({ slot, log }) => (
        <div key={log.id} className="did-one">
          <button className="did-line" onClick={() => onEdit(log)}>
            <span>{many ? slot.ex.name : `Set ${log.setNumber} done`}: <b>{partsText(log.parts, slot.ex.kind, unit)}</b><span className="visually-hidden">. Change it</span></span>
            <Icon name="chevron-right" size={18} strong className="ui-row-chevron" />
          </button>
          {records?.has(log.id) && <RecordTag />}
          {!many && <p className="did-ask">How hard was that set?</p>}
          <EffortScale value={log.difficulty} label={`Difficulty for set ${log.setNumber}${many ? ` of ${slot.ex.name}` : ''}, 1 easy to 10 couldn't do another rep`} onPick={(d) => void attempt(() => setDifficulty(db, log.id, d), onError)} />
        </div>
      ))}
    </div>
  );
}

/** Resting: the clock on the plate, how hard the set was, and what comes next. */
function RestStep(props: Props & { rest: NonNullable<ReturnType<typeof useRest>>; did: { slot: Slot; log: SetLog }[]; next: Next | undefined; advice: Slot | undefined; onEdit: (l: SetLog) => void; onReady: () => void }) {
  const { rest, did, next, advice, session, unit } = props;
  const { leftMs } = rest;
  const over = leftMs <= 0;
  return (
    <div className="focus-rest" role="group" aria-label="Rest timer">
      <Plate hub={84} left={over ? 0 : leftMs / (rest.rest.endsAt - rest.rest.startedAt)}>
        <div className="rest-hub">
          <span className="rest-big" role="timer">{over ? `+${restClock(-leftMs)}` : restClock(leftMs)}</span>
          <span>{over ? 'rest over' : 'rest'}</span>
        </div>
      </Plate>
      {over && <span className="visually-hidden" role="alert">Rest over</span>}
      <DidNow {...props} did={did} />
      <div className="rest-next">
        {advice && <FoldedAdvice sessionId={session.id} date={session.date} exercise={advice.ex} entry={advice.entry} unit={unit} />}
        {next && <NextUp key={`${next.slot.entry.id}:${next.slot.exId}`} {...props} next={next} same={did.length === 1 && did[0].slot.exId === next.slot.exId} />}
        <div className="rest-actions">
          <button className="btn-secondary" aria-label="+15 s, 15 seconds more rest" onClick={() => adjustRest(15)}>+15 s</button>
          <button className="btn-primary" onClick={props.onReady}>I'm ready</button>
        </div>
      </div>
    </div>
  );
}

function NextUp({ next, same, session, unit, prefs }: Props & { next: Next; same: boolean }) {
  const { slot, n } = next;
  const sets = useSets({ session, entry: slot.entry, exercise: slot.ex, logs: slot.own, unit, prefs });
  const parts = sets.partsOf(n);
  const known = parts[0].weightLb !== null || parts[0].reps !== null || parts[0].seconds !== null;
  return (
    <p className="rest-up">
      Next: {same ? `set ${n}` : slot.ex.name}, <b>{slot.ex.kind !== 'activity' && known ? partsText(parts, slot.ex.kind, unit) : formatTargets(slot.entry, slot.ex.kind, unit)}</b>
    </p>
  );
}

/** One set: the two numbers as big as they go, and Done. */
function SetStep(props: Props & { next: Next; newest: SetLog | null; once: (fn: () => void) => () => void; onDone: () => void; onEdit: (l: SetLog) => void; onSwap: () => void; onList: () => void }) {
  const { next, session, unit, prefs, newest } = props;
  const { slot, n, of } = next;
  const { entry, ex } = slot;
  const sets = useSets({ session, entry, exercise: ex, logs: slot.own, unit, prefs, onLogged: props.onDone });
  const { kind } = sets;
  const part = sets.partsOf(n)[0];
  const last = sets.lastSet(n)?.parts;
  const lastPart = last?.length === 1 ? last[0] : undefined;
  const u = next.unit;
  const others = u.members.filter((m) => m !== slot);
  const where = u.group
    ? `Round ${n} of ${of}, ${others.length === 1 ? `with ${others[0].ex.name}` : `${u.members.indexOf(slot) + 1} of ${u.members.length} in the ${groupLabel(entry.groupKind ?? 'superset').toLowerCase()}`}`
    : `Set ${n} of ${of}`;
  const plates = sets.barLb && part.weightLb !== null ? platesWords(part.weightLb, sets.barLb, unit) : '';
  const lastWeight = lastPart && lastPart.weightLb !== null && lastPart.weightLb !== part.weightLb ? `last time ${displayNumber(lastPart.weightLb, unit)}` : '';
  const justDid = !u.group && newest && slot.own.some((l) => l.id === newest.id) ? newest : null;
  const problem = sets.problem;
  return (
    <div className="focus-set">
      <div className="focus-head">
        <h1 className="focus-name">{ex.name}</h1>
        <p className="focus-where">{where}{ex.id !== entry.exerciseId && ', swapped for this workout'}</p>
        {justDid && (
          <button className="focus-last" aria-label={`Set ${justDid.setNumber} was ${partsText(justDid.parts, kind, unit)}. Change it`} onClick={() => props.onEdit(justDid)}>
            Set {justDid.setNumber} was {partsText(justDid.parts, kind, unit)}{justDid.difficulty !== null && `, rated ${justDid.difficulty}`}
          </button>
        )}
        {ex.setupNote && (
          <button className="note" aria-label={`Set-up note for ${ex.name}: ${ex.setupNote}. Change`} onClick={() => navigate(`/exercises/${ex.id}?back=${encodeURIComponent(currentPath())}`)}>{ex.setupNote}</button>
        )}
        {sets.adviceText && (sets.useLb !== null ? (
          <button className="note" onClick={sets.applyAdvice}>{sets.adviceText}. <b>Use {displayNumber(sets.useLb, unit)} {unit}</b></button>
        ) : <p className="note">{sets.adviceText}</p>)}
      </div>
      <div className="focus-numbers">
        {kind === 'weight' && <Barbell weightLb={part.weightLb} barLb={sets.barLb} unit={unit} />}
        {kind !== 'timed' && (
          <BigStepper
            label={kind === 'bodyweight' ? `Added weight, set ${n}` : `Weight, set ${n}`}
            display={part.weightLb === null ? '' : displayNumber(part.weightLb, unit)}
            placeholder={kind === 'bodyweight' ? '0' : '–'}
            under={kind === 'bodyweight' ? `${unit} added` : [unit, plates || lastWeight].filter(Boolean).join(', ')}
            onStep={(d) => void sets.stepWeightRow(n, d)}
            onCommit={(t) => {
              const w = parseWeight(t, unit, part.weightLb);
              void sets.setRow(n, { ...part, weightLb: kind === 'bodyweight' && w === 0 ? null : w });
            }}
          />
        )}
        {kind === 'timed' ? (
          <BigStepper
            label={`Seconds, set ${n}`}
            display={part.seconds === null ? '' : String(part.seconds)}
            placeholder={sets.repHint}
            under={`seconds, ${lastPart?.seconds ? `last time ${lastPart.seconds}` : `aim for ${sets.repHint}`}`}
            onStep={(d) => void sets.stepRow(n, (p) => ({ ...p, seconds: sets.stepFrom(p.seconds, d * 5, 5) }))}
            onCommit={(t) => void sets.setRow(n, { ...part, seconds: wholeOrNull(t) })}
          />
        ) : (
          <BigStepper
            label={`Reps, set ${n}`}
            display={part.reps === null ? '' : String(part.reps)}
            placeholder={sets.repHint}
            under={`reps, ${lastPart?.reps ? `last time ${lastPart.reps}` : `aim for ${sets.repHint}${entry.note ? ` ${entry.note}` : ''}`}`}
            onStep={(d) => void sets.stepRow(n, (p) => ({ ...p, reps: sets.stepFrom(p.reps, d, 1) }))}
            onCommit={(t) => void sets.setRow(n, { ...part, reps: wholeOrNull(t) })}
          />
        )}
      </div>
      <div className="focus-foot">
        {problem && <ErrorText message={problem.text} />}
        <button className="ui-main-action focus-done" aria-label={`Done, log set ${n}`} onClick={props.once(() => void sets.log(n))}>
          <Icon name="check" size={28} strong /><span>Done</span>
        </button>
        <div className="focus-links">
          <TextButton onClick={props.onSwap}>Swap</TextButton>
          <HistoryButton slot={slot} />
          <TextButton onClick={props.onList}>Full list</TextButton>
        </div>
      </div>
    </div>
  );
}

/** "45 + 35 each side", "just the bar". */
function platesWords(weightLb: number, barLb: number, unit: Unit): string {
  const text = platesText(weightLb, barLb, unit);
  if (text.startsWith('Just')) return 'just the bar';
  return text ? `${text.replace(/^Each side: /, '').replace(/ \(.*\)$/, '')} each side${/ \((.*) short\)$/.test(text) ? ` (${/ \((.*) short\)$/.exec(text)![1]} short)` : ''}` : '';
}

/** Everything in the workout as a plain list: what is done, what is next. Tap one to do it now. */
function ListSheet(props: Props & { timer: TimerInput; now: string | undefined; onPick: (key: string) => void; onClose: () => void }) {
  const { session, units, unit, onPick, onClose } = props;
  const { left } = useWorkoutClock(props.timer);
  const slots = units.flatMap((u) => u.members);
  const target = slots.reduce((n, s) => n + (s.ex.kind === 'activity' ? 1 : Math.max(1, s.entry.targetSets)), 0);
  const done = slots.reduce((n, s) => n + Math.min(s.ex.kind === 'activity' ? 1 : Math.max(1, s.entry.targetSets), s.own.length), 0);
  const allDone = units.length > 0 && units.every((u) => u.done);
  const routineRow = (part: Part) => {
    const r = sessionRoutine(session, part);
    if (!r.moves.length) return null;
    const isDone = routineDone(r) >= routineTotal(r);
    return (
      <li>
        <button aria-current={props.now === part ? 'step' : undefined} onClick={() => onPick(part)}>
          <StepMark done={isDone} now={props.now === part} />
          <span className="plan-name">{part === 'warmup' ? 'Warm-up' : 'Cool-down'}</span>
          <span className="plan-sets">{isDone ? 'done' : aboutRoutine({ moves: r.moves, rounds: r.rounds, restSeconds: r.rest })}</span>
        </button>
      </li>
    );
  };
  return (
    <Sheet title={session.planName} tall sub={[`${done} of ${target} ${target === 1 ? 'set' : 'sets'}`, left !== null && !session.loggedLater ? `${aboutDuration(left)} left` : null].filter(Boolean).join(', ')} onClose={onClose}>
      <ul className="plan-list">
        {routineRow('warmup')}
        {units.map((u) => (
          <li key={u.key}>
            {u.group && <span className="plan-group">{groupLabel(u.members[0].entry.groupKind ?? 'superset')}, {u.members[0].entry.groupRounds ?? u.members[0].entry.targetSets} rounds</span>}
            {u.members.map((m) => (
              <button key={m.entry.id} aria-current={props.now === u.key ? 'step' : undefined} onClick={() => onPick(u.key)}>
                <StepMark done={m.done} now={props.now === u.key} />
                <span className="plan-name">{m.ex.name}</span>
                <span className={m.own.length ? 'plan-sets did' : 'plan-sets'}>{m.own.length ? setsLine(m.own, m.ex.kind, unit) : formatTargets(m.entry, m.ex.kind, unit)}</span>
              </button>
            ))}
          </li>
        ))}
        {routineRow('cooldown')}
      </ul>
      <div className="focus-foot">
        <button className={allDone ? 'btn-primary block' : 'btn-secondary block'} onClick={() => { onClose(); props.onFinish(); }}>Finish workout</button>
        <div className="focus-links">
          <TextButton onClick={props.onAdd}>+ Add exercise</TextButton>
          <TextButton onClick={() => { onClose(); props.onAll(); }}>Change sets or order</TextButton>
        </div>
      </div>
    </Sheet>
  );
}
