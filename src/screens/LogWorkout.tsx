import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Exercise, type ExerciseKind, type PlanExercise, type Session, type SetLog, type SetPart } from '../db/db';
import { formatDate, timeLabel, todayLocal } from '../db/dates';
import {
  activeExerciseId,
  adjustSet,
  changeWeightAt,
  deleteSet,
  discardSession,
  finishSession,
  isPaused,
  pauseTimer,
  resumeTimer,
  logSet,
  moveSlot,
  orderedEntries,
  workoutUnits,
  prefillFor,
  removeExtraExercise,
  reopenSession,
  restoreSession,
  sessionEntries,
  slotDone,
  setDifficulty,
  setExerciseTime,
  setWorkoutTime,
  setToFailure,
  setTotalReps,
  swapChoices,
  swapForSession,
  topUpWarmup,
  totalReps,
  undoDeleteSet,
  updateSetParts,
  type Prefill,
} from '../db/logging';
import { displayNumber, formatWeight, parseWeight, quickDrop, stepWeight, type Unit } from '../db/units';
import { formatTargets } from '../format';
import { currentPath, goBack, navigate } from '../router';
import { WorkoutNote } from './Journal';
import { WarmupCard } from './Warmups';
import { ActivityCard } from './ActivityCard';
import { attempt, CardTitle, ErrorText, Header, MoveButtons, type SlotControls } from './common';
import { Icon } from '../ui/icons';
import { foldedByDefault, foldSummary } from '../db/fold';
import { groupLabel } from '../db/groups';
import type { GroupKind } from '../db/db';
import { exerciseTimes, MAX_GAP_MS, pausedMs, timerMs, type Pace } from '../db/timing';
import { TimeEdit } from './TimeEdit';
import { aboutDuration, estimateSession, loadPace, sessionTimeLeft } from '../db/predictions';
import { adviceLine, cardAdviceFor, isActionable, type Advice } from '../db/progression';
import { getLoggingPrefs, platesText, restFor, type LoggingPrefs } from '../db/prefs';
import { marksBefore, recordSets } from '../db/stats';
import { sessionProgress } from '../db/summary';
import { readySound, startRest, stopRest } from '../rest';
import { prefersLessMotion } from '../scroll';
import { MoreMenu } from '../ui/components';
import { askSheet, confirmSheet, toast } from '../ui/overlays';
import { useWakeLock } from '../wakeLock';

/** W-28: green for add weight or add reps, amber for a reset. */
const hintClass = (a: Advice) => (a.kind === 'reset' ? ' reset' : ' ready');

const EMPTY: SetPart = { weightLb: null, reps: null, seconds: null };

/** "135 lb × 8", "+25 lb × 8", "12 reps", "60 s"; several parts joined with →. */
export function partsText(parts: SetPart[], kind: ExerciseKind, unit: Unit): string {
  return parts
    .map((p) => {
      if (kind === 'activity') return `${Math.round((p.seconds ?? 0) / 60)} min`;
      if (kind === 'timed') return `${p.seconds ?? '–'} s`;
      if (kind === 'bodyweight') return p.weightLb ? `+${formatWeight(p.weightLb, unit)} × ${p.reps ?? '–'}` : `${p.reps ?? '–'} reps`;
      return `${p.weightLb === null ? '–' : formatWeight(p.weightLb, unit)} × ${p.reps ?? '–'}`;
    })
    .join(' → ');
}

/**
 * Typed-but-unlogged numbers and added rows, kept for the life of the app so
 * they survive leaving the logging screen (for example to look at History)
 * and coming back. Keyed by workout, plan slot and exercise.
 */
const cardDrafts = new Map<string, { drafts: Map<string, SetPart>; extra: number }>();
function cardDraftsFor(key: string) {
  let d = cardDrafts.get(key);
  if (!d) cardDrafts.set(key, (d = { drafts: new Map(), extra: 0 }));
  return d;
}

/** The logging screen: one card per exercise in the plan, sets saved the moment they are logged. */
export function LogWorkout({ sessionId, back = '/today' }: { sessionId: string; back?: string }) {
  // Opening a started workout brings in a warm-up attached since Start (hotfix v0.12.1).
  useEffect(() => {
    topUpWarmup(db, sessionId).catch(() => undefined);
  }, [sessionId]);
  const data = useLiveQuery(async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return null;
    const entries = await sessionEntries(db, session);
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
    const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray();
    const unitSetting = await db.settings.get('unit');
    const unit: Unit = unitSetting?.value === 'kg' ? 'kg' : 'lb';
    // Your pace from other workouts, for the time left under the timer (W-22, R-17.11).
    const pace = await loadPace(db, todayLocal(), sessionId);
    return { session, entries, exercises, logs, unit, pace, prefs: await getLoggingPrefs(db) };
  }, [sessionId]);
  const [error, setError] = useState<string | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  /** Bumped when an exercise is finished with a tap, to bring the next one into view. */
  const [toNext, setToNext] = useState(0);
  useEffect(() => {
    if (!toNext) return;
    anchor.current = null;
    const show = () => {
      const next = screen.current?.querySelector('.log-current') ?? screen.current?.querySelector('.finish');
      next?.scrollIntoView({ block: next.classList.contains('finish') ? 'center' : 'start', behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    };
    show();
    // The folded card above gets its "next time" line a moment later, which moves everything down: settle once more.
    const again = window.setTimeout(show, 450);
    const stop = () => window.clearTimeout(again);
    window.addEventListener('pointerdown', stop, { once: true });
    return () => {
      stop();
      window.removeEventListener('pointerdown', stop);
    };
  }, [toNext]);
  /**
   * A finished card above folds when a set is logged further down, which would
   * pull the set just tapped out from under your finger (Safari doesn't hold the
   * place by itself). Remember where the tapped card was, and put it back there.
   */
  const anchor = useRef<{ el: Element; top: number; scroll: number; height: number } | null>(null);
  const holdPlace = (e: { target: EventTarget }) => {
    const el = (e.target as Element).closest?.('.set-row, .log-unit');
    const box = el?.closest('.content');
    anchor.current = el && box ? { el, top: el.getBoundingClientRect().top, scroll: box.scrollTop, height: box.scrollHeight } : null;
  };
  const loaded = !!data;
  useEffect(() => {
    const page = screen.current;
    const box = page?.closest('.content');
    if (!loaded || !page || !box) return;
    const keep = () => {
      const a = anchor.current;
      if (!a?.el.isConnected) return;
      if (box.scrollHeight !== a.height) {
        // Something folded or grew: put the card back where it was.
        const moved = a.el.getBoundingClientRect().top - a.top;
        if (Math.abs(moved) > 1) box.scrollTop += moved;
        a.top = a.el.getBoundingClientRect().top;
        a.height = box.scrollHeight;
      } else {
        // Only scrolled: the place to hold moves by just that much. Measuring the card again here
        // would take a line that has just appeared above it for scrolling, and keep the jump.
        a.top -= box.scrollTop - a.scroll;
      }
      a.scroll = box.scrollTop;
    };
    // Told after the new layout and before it is drawn, so nothing is seen to jump.
    const sizes = new ResizeObserver(keep);
    sizes.observe(page);
    box.addEventListener('scroll', keep, { passive: true });
    return () => {
      sizes.disconnect();
      box.removeEventListener('scroll', keep);
    };
  }, [loaded]);
  useWakeLock(!!data && data.session.finishedAt === null && !data.session.loggedLater && data.prefs.keepAwake);
  /** Plan slot id -> folded. Only on screen; nothing is saved. */
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  /** Slots already done when the screen opened; they start folded. */
  const doneAtOpen = useRef<Set<string> | null>(null);

  if (data === undefined) return <div className="screen"><Header title="Workout" back={back} /></div>;
  if (data === null) {
    return (
      <div className="screen">
        <Header title="Workout" back={back} />
        <p className="banner">This workout no longer exists.</p>
      </div>
    );
  }
  const { session, entries, exercises, logs, unit, pace, prefs } = data;
  const extras = new Set((session.extraEntries ?? []).map((e) => e.id));
  const entryIds = new Set(entries.map((e) => e.id));
  const orphans = logs.filter((l) => !l.planExerciseId || !entryIds.has(l.planExerciseId));
  const ordered = orderedEntries(session, entries);
  const slots = ordered
    .map((entry) => {
      const exId = activeExerciseId(session, entry);
      const ex = exercises.get(exId);
      if (!ex) return null;
      const own = logs.filter((l) => l.planExerciseId === entry.id && l.exerciseId === exId);
      return { entry, exId, ex, own, done: slotDone(entry, own, ex.kind) };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);
  // Blocks on screen: one exercise, or a whole superset/circuit (W-19). A block's key is its first slot's id.
  const slotById = new Map(slots.map((s) => [s.entry.id, s]));
  const units = workoutUnits(slots.map((s) => s.entry)).map((members) => {
    const ms = members.map((e) => slotById.get(e.id)!);
    return { key: ms[0].entry.id, members: ms, done: ms.every((m) => m.done), group: ms.length > 1 };
  });
  const unitOf = new Map(units.flatMap((u) => u.members.map((m) => [m.entry.id, u.key] as const)));
  // Exercises already done when the screen opens start folded (W-17).
  if (!doneAtOpen.current) doneAtOpen.current = new Set(units.filter((u) => u.done).map((u) => u.key));
  const newest = logs.reduce<SetLog | null>((a, l) => (!a || l.loggedAt > a.loggedAt ? l : a), null);
  const newestUnit = newest?.planExerciseId ? (unitOf.get(newest.planExerciseId) ?? null) : null;
  const isFolded = (key: string, done: boolean) => folded[key] ?? foldedByDefault(key, done, doneAtOpen.current!, newestUnit);
  // Moves count only the cards on screen, so ▲/▼ never swap with a hidden slot.
  const visible = slots.map((s) => s.entry);
  const move = (slotId: string, d: -1 | 1) => attempt(() => moveSlot(db, session.id, visible, slotId, d), setError);
  const setFold = (slotId: string, value: boolean) => setFolded((f) => ({ ...f, [slotId]: value }));

  // The card for one exercise or group (unchanged from before W-20 slice 7; moved here so "Now" can wrap it).
  const renderUnit = (u: (typeof units)[number], i: number) => {
        const id = u.key;
        if (u.group) {
          const groupControls: SlotControls = {
            moveUp: i > 0 ? () => move(id, -1) : undefined,
            moveDown: i < units.length - 1 ? () => move(id, 1) : undefined,
            onFold: u.done ? () => setFold(id, true) : undefined,
            onComplete: () => {
              setFold(id, true);
              setToNext((n) => n + 1);
            },
          };
          const first = u.members[0].entry;
          const kind = first.groupKind ?? 'superset';
          const rounds = first.groupRounds ?? first.targetSets;
          if (isFolded(id, u.done)) {
            return (
              <button key={id} className="card folded-card" aria-expanded={false} onClick={() => setFold(id, false)}>
                <span className="done-tick" aria-hidden="true"><Icon name="check" size={14} strong /></span>
                <span className="folded-text">
                  {`${groupLabel(kind)} · ${rounds} rounds · ${u.members.map((m) => m.ex.name).join(', ')}`}
                  {u.members.map((m) => (
                    <FoldedAdvice key={m.exId} sessionId={session.id} date={session.date} exercise={m.ex} entry={m.entry} unit={unit} named />
                  ))}
                </span>
                <span className="fold-mark" aria-hidden="true">▾</span>
              </button>
            );
          }
          return (
            <GroupCard key={id} session={session} members={u.members} kind={kind} rounds={rounds} logs={logs} exercises={exercises} unit={unit} controls={groupControls} exTimes={exTimes} prefs={prefs} onLogged={(m, n) => restAfter(m, n, u.members)} />
          );
        }
        const { entry, exId, ex, own, done } = u.members[0];
        if (isFolded(id, done)) {
          return (
            <button key={`${id}:${exId}`} className="card folded-card" aria-expanded={false} onClick={() => setFold(id, false)}>
              <span className="done-tick" aria-hidden="true"><Icon name="check" size={14} strong /></span>
              <span className="folded-text">
                {foldSummary(ex.name, ex.kind, own, unit)}
                <FoldedAdvice sessionId={session.id} date={session.date} exercise={ex} entry={entry} unit={unit} />
              </span>
              <span className="fold-mark" aria-hidden="true">▾</span>
            </button>
          );
        }
        const controls: SlotControls = {
          moveUp: i > 0 ? () => move(id, -1) : undefined,
          moveDown: i < units.length - 1 ? () => move(id, 1) : undefined,
          onFold: done ? () => setFold(id, true) : undefined,
          onComplete: () => {
            setFold(id, true);
            setToNext((n) => n + 1);
          },
          onRemove: extras.has(id) && own.length === 0 ? () => attempt(() => removeExtraExercise(db, session.id, id), setError) : undefined,
        };
        if (ex.kind === 'activity') {
          return (
            <ActivityCard
              key={`${id}:${exId}`}
              session={session}
              entry={entry}
              exercise={ex}
              original={exercises.get(entry.exerciseId)}
              log={own[0]}
              unit={unit}
              controls={controls}
            />
          );
        }
        return (
          <ExerciseCard
            key={`${id}:${exId}`}
            session={session}
            entry={entry}
            exercise={ex}
            original={exercises.get(entry.exerciseId)}
            logs={own}
            earlier={logs.filter((l) => l.planExerciseId === id && l.exerciseId !== exId)}
            exercises={exercises}
            unit={unit}
            controls={controls}
            timeMs={exTimes?.get(exId)}
            prefs={prefs}
            onLogged={(n) => restAfter(u.members[0], n, u.members)}
          />
        );
  };
  /**
   * Start the rest after a new set (W-31). In a superset or circuit the rest comes
   * after the round, not between its exercises; after the workout's last set there is none.
   */
  const restAfter = (m: (typeof slots)[number], setNumber: number, members: (typeof slots)[number][]) => {
    if (session.finishedAt !== null || session.loggedLater) return;
    const has = (x: (typeof slots)[number]) => x === m || (x.ex.kind === 'activity' ? x.own.length > 0 : x.own.some((l) => l.setNumber === setNumber));
    if (!members.every(has)) return;
    const left = slots.some((s) => {
      if (s !== m) return !s.done;
      return new Set([...s.own.map((l) => l.setNumber), setNumber]).size < Math.max(1, s.entry.targetSets);
    });
    const seconds = Math.max(...members.filter((x) => x.ex.kind !== 'activity').map((x) => restFor(x.ex, prefs)));
    if (left && seconds > 0) startRest(session.id, m.ex.name, seconds);
    else stopRest(session.id);
  };

  const discard = async () => {
    const n = await db.setLogs.where('sessionId').equals(session.id).count(); // fresh: a set may have been ticked a moment ago
    const what = session.finishedAt === null ? 'Discard' : 'Delete';
    if (n > 0 && !(await confirmSheet({ title: `${what} this workout?`, body: `${session.planName}, ${formatDate(session.date)}: its ${n} logged ${n === 1 ? 'set' : 'sets'} will be removed.`, confirm: `${what} workout`, danger: true, cancel: 'Keep it' }))) return;
    await attempt(async () => {
      const gone = await discardSession(db, session.id);
      stopRest(session.id);
      goBack(back.startsWith('/done/') ? '/today' : back);
      if (gone) toast(`${session.planName} ${what === 'Discard' ? 'discarded' : 'deleted'}`, { label: 'Undo', run: () => void attempt(() => restoreSession(db, gone), (m) => m && toast(m)) });
    }, setError);
  };

  const finish = async () => {
    // Read fresh: the last set may have been ticked a moment ago.
    const { done, target } = await sessionProgress(db, session);
    const count = await db.setLogs.where('sessionId').equals(session.id).count();
    if (count === 0) {
      const a = await askSheet({
        title: 'Nothing logged yet',
        body: 'Finish it anyway to mark the day done, or discard it if it was started by mistake.',
        choices: [{ value: 'finish', label: 'Finish anyway' }, { value: 'discard', label: 'Discard workout', tone: 'danger' }],
        cancel: 'Keep going',
      });
      if (a === 'discard') return discard();
      if (a !== 'finish') return;
    } else if (done < target) {
      const left = target - done;
      if (!(await confirmSheet({ title: `Finish ${session.planName}?`, body: `${left} of ${target} planned sets ${left === 1 ? "isn't" : "aren't"} logged. What you did is saved either way.`, confirm: 'Finish workout', cancel: 'Keep going' }))) return;
    }
    const ok = await attempt(async () => finishSession(db, session.id, session.loggedLater ? await estimateSession(db, session.id, todayLocal()) : undefined), setError);
    if (!ok) return;
    stopRest(session.id);
    navigate(count === 0 ? '/today' : `/done/${session.id}${session.loggedLater ? `?back=${encodeURIComponent(back)}` : ''}`, { replace: true });
  };

  const here = currentPath();
  const addExercise = () => navigate(`/pick?mode=session&session=${session.id}&back=${encodeURIComponent(here)}`);
  // Each exercise's time, shown with Edit time once the workout is finished (W-26).
  const exTimes = session.finishedAt !== null ? exerciseTimes(session, logs, (id) => exercises.get(id)?.kind ?? 'weight') : null;
  // The exercise being worked on now: the first one not yet done.
  // Once finished there is no "now" to point at.
  const currentIndex = session.finishedAt !== null ? -1 : units.findIndex((u) => !(u.group ? u.done : u.members[0].done));
  // The timer stops by itself once every target set is ticked (R-17.2), or at Finish.
  const timerStopped = session.finishedAt !== null || (units.length > 0 && units.every((u) => u.done));

  return (
    <div className="screen log-screen" ref={screen} onPointerDownCapture={holdPlace}>
      <Header
        title={session.planName}
        back={back}
        action={
          <MoreMenu
            label="More for this workout"
            items={[
              { label: 'Add an exercise…', onSelect: addExercise },
              ...(session.finishedAt !== null ? [{ label: 'Summary', onSelect: () => navigate(`/done/${session.id}?back=${encodeURIComponent(here)}`) }] : []),
              { label: session.finishedAt === null ? 'Discard workout…' : 'Delete workout…', danger: true, onSelect: () => void discard() },
            ]}
          />
        }
      />
      <p className="subtitle">
        {timeLabel(session.time)} · {formatDate(session.date)}
      </p>
      {session.loggedLater && session.finishedAt === null ? (
        <p className="banner">Logged after the day, so there is no timer. Its time will be an estimate you can change.</p>
      ) : (
        <WorkoutTimer session={session} entries={entries} logs={logs} exercises={exercises} pace={pace} stopped={timerStopped} onError={setError} />
      )}
      {session.finishedAt !== null && (
        <div className="banner finished-banner">
          <span>Finished. Changes still save.</span>
          <button className="btn-secondary" onClick={() => attempt(() => reopenSession(db, session.id), setError)}>
            Reopen
          </button>
        </div>
      )}
      <WarmupCard session={session} />
      {entries.length === 0 && <p className="banner">Nothing in this workout yet. Add your first exercise and log as you go.</p>}
      {units.map((u, i) => {
        // Same wrapper for every card, so a card never remounts when it stops being the current one.
        return (
          <div className={i === currentIndex ? 'log-unit log-current' : 'log-unit'} key={`unit:${u.key}`}>
            {renderUnit(u, i)}
          </div>
        );
      })}
      {orphans.length > 0 && (
        <section className="card">
          <div className="card-title">Also logged in this workout</div>
          <ul className="mini-list">
            {orphans
              .sort((a, b) => a.loggedAt - b.loggedAt)
              .map((l) => {
                const ex = exercises.get(l.exerciseId);
                return (
                  <li key={l.id}>
                    <span>{ex?.name ?? 'Unknown exercise'} · set {l.setNumber}</span>
                    <span className="muted">{ex ? partsText(l.parts, ex.kind, unit) : ''}</span>
                  </li>
                );
              })}
          </ul>
        </section>
      )}
      <button className={`${entries.length === 0 ? 'btn-primary' : 'btn-secondary'} block add-exercise`} onClick={addExercise}>
        + Add exercise
      </button>
      <WorkoutNote key={session.id} sessionId={session.id} value={session.journalNote} />
      <ErrorText message={error} />
      {session.finishedAt === null && (
        <button
          className={`${entries.length === 0 ? 'btn-secondary' : 'btn-primary'} block finish`}
          onClick={() => void finish()}
        >
          Finish workout
        </button>
      )}
    </div>
  );
}

/** "4:05", or "1:02:09" from an hour on. */
export function clockText(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * The workout timer (W-25, R-17.1, R-17.2): running minutes and seconds since
 * Start workout, with pause and resume. It stops by itself at the last target
 * set and shows the time to that tick; an extra set moves it on.
 */
function WorkoutTimer(props: {
  session: Session;
  entries: PlanExercise[];
  logs: SetLog[];
  exercises: Map<string, Exercise>;
  pace: Pace;
  stopped: boolean;
  onError: (m: string | null) => void;
}) {
  const { session, entries, logs, exercises, pace, stopped } = props;
  const paused = isPaused(session);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (stopped || paused) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [stopped, paused]);
  const kindOf = (id: string) => exercises.get(id)?.kind ?? 'weight';
  const at = Math.max(now, Date.now());
  const ms = timerMs(session, logs, at, stopped, kindOf);
  // No set ticked for 15 minutes: the timer holds there, as that is all that will be counted (answer 9).
  const lastTick = logs.reduce((m, l) => Math.max(m, l.loggedAt), 0);
  const held = !stopped && !paused && lastTick > 0 && at - lastTick - pausedMs(session.pauses, lastTick, at) >= MAX_GAP_MS;
  const byHand = stopped && session.timeOverrideMs != null && !session.loggedLater;
  const status = session.loggedLater ? 'Estimated time' : session.finishedAt !== null ? (byHand ? 'Finished · set by hand' : 'Finished') : byHand ? 'Stopped · set by hand' : stopped ? 'Stopped at the last set' : paused ? 'Paused' : held ? 'Held: no set for 15 min' : 'Workout time';
  // Time left from the sets not yet ticked, at your pace (W-22, R-17.11). Hidden once stopped or finished.
  const left = stopped || session.finishedAt !== null || entries.length === 0 ? null : sessionTimeLeft(session, entries, logs, exercises, pace, ms);
  return (
    <div className={`workout-timer${(paused || held) && !stopped ? ' paused' : ''}`} role="timer" aria-label={`${status}: ${clockText(ms)}${left !== null ? `, ${aboutDuration(left)} left` : ''}`}>
      <div className="timer-text">
        <span className="timer-label">{status}</span>
        <span className="timer-clock" aria-hidden="true">{clockText(ms)}</span>
        {left !== null && <span className="timer-left">{aboutDuration(left)} left</span>}
      </div>
      {/* Resume stays offered while paused, even once every target set is ticked. */}
      {(!stopped || (paused && session.finishedAt === null)) && (
        <button
          className="btn-secondary timer-button"
          onClick={() => attempt(() => (paused ? resumeTimer(db, session.id) : pauseTimer(db, session.id)), props.onError)}
        >
          <Icon name={paused ? 'play' : 'pause'} size={18} /> {paused ? 'Resume' : 'Pause'}
        </button>
      )}
      {session.finishedAt !== null && (
        <TimeEdit
          label="Workout time"
          hideMark
          ms={ms}
          byHand={byHand}
          onSave={(v) => attempt(() => setWorkoutTime(db, session.id, v), props.onError)}
        />
      )}
    </div>
  );
}

// Rep change was removed in W-17: reps are changed by editing the set.
type Slot = { entry: PlanExercise; exId: string; ex: Exercise; own: SetLog[]; done: boolean };

/**
 * A superset or circuit in a workout (W-19): one card that goes round by round.
 * Each round lists every exercise with its pre-filled set, one tap each. Sets
 * are saved under their own exercise with the round as the set number. A
 * finished round stays in view so its sets can be rated with one tap; rating
 * its last set, or "Next round", moves on.
 */
function GroupCard(props: {
  session: Session;
  members: Slot[];
  kind: GroupKind;
  rounds: number;
  logs: SetLog[];
  exercises: Map<string, Exercise>;
  unit: Unit;
  controls: SlotControls;
  exTimes: Map<string, number> | null;
  prefs: LoggingPrefs;
  onLogged: (member: Slot, setNumber: number) => void;
}) {
  const { session, members, kind, rounds, logs, unit, controls } = props;
  const [picked, setPicked] = useState<number | null>(null);
  const [advanced, setAdvanced] = useState<Set<number>>(new Set());
  const setOf = (m: Slot, r: number) => m.own.find((l) => l.setNumber === r);
  const complete = (r: number) => members.every((m) => (m.ex.kind === 'activity' ? m.own.length > 0 : !!setOf(m, r)));
  const rated = (r: number) => members.every((m) => m.ex.kind === 'activity' || (setOf(m, r)?.difficulty ?? null) !== null);
  // A round counts as passed once a later round has a set logged, so coming back to the
  // screen (which forgets "Next round") never jumps back to an earlier round.
  const laterLogged = (r: number) => members.some((m) => m.own.some((l) => l.setNumber > r));
  let auto = rounds;
  for (let r = 1; r <= rounds; r++) {
    if (!(complete(r) && (rated(r) || advanced.has(r) || laterLogged(r)))) {
      auto = r;
      break;
    }
  }
  const shown = picked ?? auto;
  // The member whose set was logged last keeps its rating picker open; the others show their chip.
  const latest = members.reduce<{ id: string | null; at: number }>(
    (a, m) => m.own.reduce((b, l) => (l.loggedAt > b.at ? { id: m.entry.id, at: l.loggedAt } : b), a),
    { id: null, at: -1 },
  ).id;

  // Called after a rating is saved; the logs in props may not show it yet, so this round counts as rated
  // once every other member's set in it is rated.
  const onRated = (r: number, by: string) => {
    const othersRated = members.every((m) => m.entry.id === by || m.ex.kind === 'activity' || (setOf(m, r)?.difficulty ?? null) !== null);
    if (!complete(r) || !othersRated) return;
    if (r === rounds) controls.onComplete?.();
    else {
      setAdvanced((a) => new Set(a).add(r));
      if (picked === r) setPicked(null);
    }
  };

  return (
    <section className="card exercise-card group-card">
      <div className="group-head">
        <CardTitle name={`${groupLabel(kind)} · ${rounds} rounds`} controls={controls} />
        <div className="row-sub">{members.map((m, i) => `A${i + 1} ${m.ex.name}`).join(' · ')}</div>
      </div>
      <div className="round-chips" role="group" aria-label="Rounds">
        {Array.from({ length: rounds }, (_, i) => i + 1).map((r) => (
          <button
            key={r}
            className={`${r === shown ? 'active' : ''}${complete(r) ? ' done' : ''}`}
            aria-pressed={r === shown}
            aria-label={`Round ${r}${complete(r) ? ', done' : ''}`}
            onClick={() => setPicked(r === auto ? null : r)}
          >
            {complete(r) ? <Icon name="check" size={18} strong /> : r}
          </button>
        ))}
      </div>
      <div className="round-title">
        <span>
          Round {shown} of {rounds}
        </span>
        {complete(shown) && shown < rounds && shown === auto && (
          <button className="btn-primary next-round" onClick={() => setAdvanced((a) => new Set(a).add(shown))}>
            Next round →
          </button>
        )}
      </div>
      {members.map((m, i) =>
        m.ex.kind === 'activity' ? (
          <ActivityCard key={`${m.entry.id}:${m.exId}`} session={session} entry={m.entry} exercise={m.ex} original={props.exercises.get(m.entry.exerciseId)} log={m.own[0]} unit={unit} />
        ) : (
          <ExerciseCard
            key={`${m.entry.id}:${m.exId}`}
            session={session}
            entry={m.entry}
            exercise={m.ex}
            original={props.exercises.get(m.entry.exerciseId)}
            logs={m.own}
            earlier={logs.filter((l) => l.planExerciseId === m.entry.id && l.exerciseId !== m.exId)}
            exercises={props.exercises}
            unit={unit}
            onlySet={shown}
            label={`A${i + 1}`}
            onRated={(n) => onRated(n, m.entry.id)}
            ratingOpen={latest === null || latest === m.entry.id}
            timeMs={props.exTimes?.get(m.exId)}
            prefs={props.prefs}
            onLogged={(n) => props.onLogged(m, n)}
          />
        ),
      )}
      <div className="card-foot">
        <MoveButtons name={groupLabel(kind)} controls={controls} />
      </div>
    </section>
  );
}

type Mode =
  | { kind: 'weight' | 'failed'; step: 'set' }
  | { kind: 'weight'; step: 'rep'; setNumber: number }
  | { kind: 'weight'; step: 'value'; setNumber: number; atRep: number }
  | { kind: 'failed'; step: 'value'; setNumber: number };

const MODE_LABEL = { weight: 'Weight change', failed: 'Failed' } as const;

/** W-21: a folded (finished) weight exercise, or each weight member of a folded group (named), still shows next time's advice under its summary. */
function FoldedAdvice({ sessionId, date, exercise, entry, unit, named }: { sessionId: string; date: string; exercise: Exercise; entry: PlanExercise; unit: Unit; named?: boolean }) {
  const kind = exercise.kind;
  const progress = useLiveQuery(
    () => (kind === 'weight' ? cardAdviceFor(db, sessionId, exercise.id, entry, date, unit) : null),
    [sessionId, date, exercise.id, entry.targetSets, entry.repMin, entry.repMax, kind, unit],
  );
  // R-06.9: only advice with something to do.
  if (!progress || !isActionable(progress.advice)) return null;
  return (
    <span className={`progress-hint folded-advice${hintClass(progress.advice)}`}>
      {named ? `${exercise.name}: ` : ''}
      {adviceLine(progress.advice, unit, progress.when)}
    </span>
  );
}

function ExerciseCard(props: {
  session: Session;
  entry: PlanExercise;
  exercise: Exercise;
  original: Exercise | undefined;
  logs: SetLog[];
  earlier: SetLog[];
  exercises: Map<string, Exercise>;
  unit: Unit;
  controls?: SlotControls;
  /** Inside a superset/circuit (W-19): show only this set (the round), with a compact header. */
  onlySet?: number;
  /** Shown before the name inside a group, e.g. "A1". */
  label?: string;
  /** Called after a set's difficulty is picked (a group uses it to move to the next round). */
  onRated?: (setNumber: number) => void;
  /** In a group only the latest-logged exercise keeps its rating picker open, so the next set stays in view. */
  ratingOpen?: boolean;
  /** This exercise's time in a finished workout (W-26); undefined while the workout is open or nothing is logged. */
  timeMs?: number;
  prefs: LoggingPrefs;
  /** Called after a new set is logged (it starts the rest). */
  onLogged?: (setNumber: number) => void;
}) {
  const { session, entry, exercise, logs, unit, controls, onlySet, prefs } = props;
  const compact = onlySet !== undefined;
  const [menu, setMenu] = useState(false);
  const kind = exercise.kind;
  const prefill = useLiveQuery(() => prefillFor(db, session.id, exercise.id, 30), [session.id, exercise.id]);
  // W-21: today's aim from last time, then next time's advice once today's aim is logged.
  // A live query, so it updates by itself after every tick (R-06.8).
  const progress = useLiveQuery(
    () => (kind === 'weight' ? cardAdviceFor(db, session.id, exercise.id, entry, session.date, unit) : null),
    [session.id, session.date, exercise.id, entry.targetSets, entry.repMin, entry.repMax, kind, unit],
  );
  // R-06.9: the card speaks only when there is something to do.
  const shown = progress && isActionable(progress.advice) ? progress : null;
  const progressText = shown ? adviceLine(shown.advice, unit, shown.when) : null;
  const kept = cardDraftsFor(`${session.id}:${entry.id}:${exercise.id}`);
  const drafts = useRef(kept.drafts);
  const [, rerender] = useState(0);
  const [extra, setExtraState] = useState(kept.extra);
  const setExtra = (n: number) => {
    kept.extra = n;
    setExtraState(n);
  };
  const [mode, setMode] = useState<Mode | null>(null);
  const [rating, setRatingState] = useState<number | null>(null);
  /** The picker opened by itself after logging (not by a tap); in a group only the latest of those stays open. */
  const [ratingAuto, setRatingAuto] = useState(false);
  const setRating = (n: number | null, auto = false) => {
    setRatingState(n);
    setRatingAuto(auto);
  };
  const [swapping, setSwapping] = useState(false);
  /** A message, and the set it is about: it shows under that set, where you just tapped (W-31). */
  const [problem, setProblem] = useState<{ text: string; set: number | null } | null>(null);
  const setError = (text: string | null, set: number | null = null) => setProblem(text === null ? null : { text, set });
  // Records as they happen (W-31): what this exercise stood at before today.
  const before = useLiveQuery(() => (kind === 'weight' ? marksBefore(db, session.id, exercise.id) : null), [session.id, exercise.id, kind]);
  const recordsHere = recordSets(before ?? null, logs);
  const barbell = kind === 'weight' && exercise.equipment.trim().toLowerCase() === 'barbell' ? prefs.barLb : 0;

  const byNumber = new Map(logs.map((l) => [l.setNumber, l]));
  const maxLogged = logs.reduce((m, l) => Math.max(m, l.setNumber), 0);
  const rows = Math.max(entry.targetSets, maxLogged) + extra;
  const swapped = exercise.id !== entry.exerciseId;
  const draftKey = (n: number) => `${exercise.id}:${n}`;

  /**
   * What a row holds now: the logged set, else the typed draft, else the
   * pre-fill from last time. With no history (first time) an untouched row
   * copies the set above it, so set 2 onward is still one tap.
   */
  const partsOf = (n: number, lastTime = prefill): SetPart[] => {
    const log = byNumber.get(n);
    if (log) return log.parts;
    const d = drafts.current.get(draftKey(n));
    if (d) return [d];
    const p: Prefill | undefined = lastTime?.[n - 1];
    if (p) {
      // After a failure last time there may be nothing to copy: aim for the plan's target
      // (for timed exercises repMax is seconds).
      const failed = p.last.toFailure && kind !== 'activity';
      const reps = p.reps ?? (failed && kind !== 'timed' ? entry.repMax : null);
      const seconds = p.seconds ?? (failed && kind === 'timed' ? entry.repMax : null);
      return [{ weightLb: p.weightLb, reps, seconds }];
    }
    if (n > 1) {
      const above = partsOf(n - 1, lastTime);
      return [{ ...above[0], reps: above[0].reps === null ? null : totalReps(above) }];
    }
    return [EMPTY];
  };

  const run = (fn: () => Promise<unknown>, set: number | null = null) => attempt(fn, (m) => setError(m, set));

  /** One ± tap on part i of a row: on a logged set it changes the saved value; on an unlogged row, the draft. */
  const stepRow = (n: number, change: (p: SetPart) => SetPart, i = 0) => {
    const log = byNumber.get(n);
    if (log) return run(() => adjustSet(db, log.id, change, i), n);
    // Last time's numbers are still on their way: a step from nothing would wipe them out.
    if (prefill === undefined && !drafts.current.has(draftKey(n))) return;
    return setRow(n, change(partsOf(n)[0]));
  };

  /**
   * Save new numbers for a row: straight to the database if logged, else into the draft.
   * With a part index only that part of a weight-changed set changes; without one the set becomes this one part.
   */
  const setRow = (n: number, part: SetPart, i?: number) => {
    const log = byNumber.get(n);
    if (log) return run(() => updateSetParts(db, log.id, i === undefined ? [part] : log.parts.map((p, j) => (j === i ? part : p))), n);
    drafts.current.set(draftKey(n), part);
    if (problem?.set === n) setProblem(null);
    rerender((x) => x + 1);
    return Promise.resolve(true);
  };

  /**
   * W-28 answer 5: "Use 140 lb" puts today's advised weight (add weight or reset)
   * on this exercise's rows not logged yet. Shown only while it would change something.
   */
  const advisedLb = shown && shown.when === 'Today' && (shown.advice.kind === 'weight' || shown.advice.kind === 'reset') ? (shown.advice.useLb ?? shown.advice.nextLb) : null;
  const openRows = Array.from({ length: rows }, (_, i) => i + 1).filter((n) => !byNumber.has(n));
  const useLb = advisedLb !== null && openRows.some((n) => partsOf(n)[0].weightLb !== advisedLb) ? advisedLb : null;
  const applyAdvice = () => {
    if (useLb === null) return;
    for (const n of openRows) drafts.current.set(draftKey(n), { ...partsOf(n)[0], weightLb: useLb });
    rerender((x) => x + 1);
  };

  const log = async (n: number, given?: SetPart[], extraFields: { toFailure?: boolean } = {}) => {
    readySound(); // straight from the tap, or iPhone won't let the end of the rest make a sound
    // A quick tap can beat last time's numbers to the screen: wait for them instead of calling the set empty.
    const parts = given ?? partsOf(n, prefill ?? (await prefillFor(db, session.id, exercise.id, 30)));
    const ok = await run(
      () => logSet(db, { sessionId: session.id, exerciseId: exercise.id, planExerciseId: entry.id, setNumber: n, parts, ...extraFields }),
      n,
    );
    if (ok) {
      props.onLogged?.(n);
      drafts.current.delete(draftKey(n));
      setRating(n, true);
    }
    return ok;
  };

  /** Apply a change from the three change buttons to set n (logging it if it wasn't). */
  const applyChange = async (n: number, parts: SetPart[], failed: boolean) => {
    const existing = byNumber.get(n);
    const ok = existing
      ? await run(async () => {
          await updateSetParts(db, existing.id, parts);
          if (failed) await setToFailure(db, existing.id, true);
        })
      : await log(n, parts, failed ? { toFailure: true } : {});
    if (ok) setMode(null);
  };

  const removeSet = (setId: string, n: number) =>
    run(async () => {
      const gone = await deleteSet(db, setId);
      if (!gone) return;
      // Taking back the set just done takes back its rest too.
      const others = await db.setLogs.where('sessionId').equals(session.id).toArray();
      if (!others.some((l) => l.loggedAt > gone.loggedAt)) stopRest(session.id);
      toast(`Set ${n} of ${exercise.name} deleted`, { label: 'Undo', run: () => void run(() => undoDeleteSet(db, gone)) });
    }, n);

  const lastLine = (n: number) => {
    const p = prefill?.[n - 1];
    if (!p) return n === 1 && !prefill?.length ? `target ${formatTargets(entry, kind, unit)}` : '';
    const bits = [`last: ${partsText(p.last.parts, kind, unit)}`];
    if (p.last.difficulty !== null) bits.push(`${p.last.difficulty}/10`);
    if (p.last.toFailure) bits.push('to failure');
    return bits.join(' · ');
  };

  const repHint = entry.repMin === entry.repMax ? `${entry.repMin}` : `${entry.repMin}–${entry.repMax}`;
  /** The first − or + on an empty box starts from the target, not from zero (W-31). */
  const stepFrom = (v: number | null, d: number, least: number) => (v === null ? Math.max(least, entry.repMin) : Math.max(least, v + d));
  const nextOpen = openRows[0];

  return (
    <section className={compact ? 'group-member' : 'card exercise-card'}>
      <div className="ex-head" hidden={compact || undefined}>
        <div>
          <CardTitle name={exercise.name} controls={controls}>
            {swapped && <span className="tag">swapped for this workout</span>}
          </CardTitle>
          <div className="row-sub">{formatTargets(entry, kind, unit)}</div>
        </div>
        <div className="ex-actions">
          <button
            className="btn-secondary small-btn"
            onClick={() => navigate(`/exercises/${exercise.id}/history?back=${encodeURIComponent(currentPath())}`)}
          >
            History
          </button>
          <button className="btn-secondary small-btn" onClick={() => setSwapping(!swapping)} aria-expanded={swapping}>
            Swap
          </button>
        </div>
      </div>
      {exercise.setupNote && (
        <button className="setup-note" aria-label={`Set-up note for ${exercise.name}: ${exercise.setupNote}. Change`} onClick={() => navigate(`/exercises/${exercise.id}?back=${encodeURIComponent(currentPath())}`)}>
          {exercise.setupNote}
        </button>
      )}
      {!compact && shown && progressText && (
        <div className="progress-row">
          <p className={`progress-hint${hintClass(shown.advice)}`}>{progressText}</p>
          {useLb !== null && (
            <button className="btn-secondary small-btn" onClick={applyAdvice}>
              Use {displayNumber(useLb, unit)} {unit}
            </button>
          )}
        </div>
      )}

      {swapping && (
        <SwapPanel
          session={session}
          entry={entry}
          current={exercise.id}
          original={props.original}
          onDone={() => setSwapping(false)}
        />
      )}

      {props.earlier.length > 0 && (
        <p className="small-print muted">
          Logged before the swap:{' '}
          {props.earlier
            .map((l) => {
              const ex = props.exercises.get(l.exerciseId);
              return `${ex?.name ?? '?'} set ${l.setNumber} (${ex ? partsText(l.parts, ex.kind, unit) : ''})`;
            })
            .join('; ')}
        </p>
      )}

      {compact && progressText && (
        <p className={`progress-hint small-print${hintClass(shown!.advice)}`}>
          {exercise.name}: {progressText}
        </p>
      )}

      <ol className="set-list">
        {(compact
          ? // The round's set, plus any set logged beyond the rounds (e.g. before grouping) so it isn't hidden.
            [onlySet!, ...logs.map((l) => l.setNumber).filter((x) => x > entry.targetSets && x !== onlySet).sort((a, b) => a - b)]
          : Array.from({ length: rows }, (_, i) => i + 1)
        ).map((n) => {
          const logged = byNumber.get(n);
          const parts = partsOf(n);
          const part = parts[0];
          const picking = mode?.step === 'set';
          return (
            <li key={n} className={`set-row${logged ? ' logged' : ''}`}>
              <div className="set-line">
                {compact ? (
                  <>
                    {props.label && <span className="member-label">{props.label}</span>}
                    <span className="set-last member-name">
                      <span>
                        {exercise.name}
                        {swapped && <span className="tag">swapped</span>}
                      </span>
                      <span className="row-sub">
                        {lastLine(n) || formatTargets(entry, kind, unit)}
                        {logged?.toFailure && <span className="tag fail-tag">to failure</span>}
                        {logged && recordsHere.has(logged.id) && <RecordTag />}
                      </span>
                    </span>
                    <button className="icon-btn more-btn" aria-expanded={menu} aria-label={`More for ${exercise.name}`} onClick={() => setMenu(!menu)}>
                      <Icon name="more" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="set-num" aria-label={`Set ${n}`}>{n}</span>
                    <span className="set-last">
                      {lastLine(n)}
                      {logged?.toFailure && <span className="tag fail-tag">to failure</span>}
                      {logged && recordsHere.has(logged.id) && <RecordTag />}
                    </span>
                  </>
                )}
                {logged && (
                  <button className="icon-btn" aria-label={`Delete set ${n}`} onClick={() => removeSet(logged.id, n)}>
                    <Icon name="bin" size={20} />
                  </button>
                )}
                <button
                  className={`check-btn${logged ? ' done' : ''}`}
                  aria-label={logged ? `Set ${n} logged` : `Log set ${n}`}
                  onClick={() => (logged ? setRating(n) : log(n))}
                >
                  <Icon name="check" strong />
                </button>
              </div>

              {parts.length > 1 && (
                <div className="parts-line">
                  <span>{partsText(parts, kind, unit)}</span>
                  <button
                    className="link"
                    onClick={() => setRow(n, { ...parts[0], reps: totalReps(parts) })}
                  >
                    Back to one weight
                  </button>
                </div>
              )}
              {parts.length > 1 ? (
                // A weight-changed set: each weight gets its own weight and reps, so a drop set
                // like 6 × 120 then 5 × 100 can be entered exactly (hotfix 0.8.1).
                parts.map((pt, i) => {
                  const of = `set ${n}, weight ${i + 1}`;
                  return (
                    <div className="set-steppers part-steppers" key={i}>
                      <Stepper
                        label={kind === 'bodyweight' ? `Added weight, ${of}` : `Weight, ${of}`}
                        unitLabel={kind === 'bodyweight' ? `+${unit}` : unit}
                        display={pt.weightLb === null ? '' : displayNumber(pt.weightLb, unit)}
                        placeholder={kind === 'bodyweight' ? '0' : '–'}
                        wide
                        onStep={(d) =>
                          stepRow(n, (p) => {
                            const w = stepWeight(p.weightLb, d, unit);
                            return { ...p, weightLb: kind === 'bodyweight' && w === 0 ? null : w };
                          }, i)
                        }
                        onCommit={(t) => {
                          const w = parseWeight(t, unit, pt.weightLb);
                          setRow(n, { ...pt, weightLb: kind === 'bodyweight' && w === 0 ? null : w }, i);
                        }}
                      />
                      <Stepper
                        label={`Reps, ${of}`}
                        unitLabel="reps"
                        display={pt.reps === null ? '' : String(pt.reps)}
                        onStep={(d) => stepRow(n, (p) => ({ ...p, reps: Math.max(1, (p.reps ?? 0) + d) }), i)}
                        onCommit={(t) => setRow(n, { ...pt, reps: wholeOrNull(t) }, i)}
                      />
                    </div>
                  );
                })
              ) : (
                <div className="set-steppers">
                  {kind !== 'timed' && (
                    <Stepper
                      label={kind === 'bodyweight' ? `Added weight, set ${n}` : `Weight, set ${n}`}
                      unitLabel={kind === 'bodyweight' ? `+${unit}` : unit}
                      display={part.weightLb === null ? '' : displayNumber(part.weightLb, unit)}
                      placeholder={kind === 'bodyweight' ? '0' : '–'}
                      wide
                      onStep={(d) =>
                        stepRow(n, (p) => {
                          const w = stepWeight(p.weightLb, d, unit);
                          return { ...p, weightLb: kind === 'bodyweight' && w === 0 ? null : w };
                        })
                      }
                      onCommit={(t) => {
                        const w = parseWeight(t, unit, part.weightLb);
                        setRow(n, { ...part, weightLb: kind === 'bodyweight' && w === 0 ? null : w });
                      }}
                    />
                  )}
                  {kind === 'timed' ? (
                    <Stepper
                      label={`Seconds, set ${n}`}
                      unitLabel="s"
                      display={part.seconds === null ? '' : String(part.seconds)}
                      placeholder={repHint}
                      onStep={(d) => stepRow(n, (p) => ({ ...p, seconds: stepFrom(p.seconds, d * 5, 5) }))}
                      onCommit={(t) => setRow(n, { ...part, seconds: wholeOrNull(t) })}
                    />
                  ) : (
                    <Stepper
                      label={`Reps, set ${n}`}
                      unitLabel="reps"
                      display={part.reps === null ? '' : String(part.reps)}
                      placeholder={repHint}
                      onStep={(d) => stepRow(n, (p) => ({ ...p, reps: stepFrom(p.reps, d, 1) }))}
                      onCommit={(t) => setRow(n, { ...part, reps: wholeOrNull(t) })}
                    />
                  )}
                </div>
              )}

              {problem?.set === n && <ErrorText message={problem.text} />}
              {(compact ? n === onlySet && !logged : n === nextOpen) && platesText(part.weightLb, barbell, unit) && (
                <p className="plates-line">{platesText(part.weightLb, barbell, unit)}</p>
              )}

              {logged && (
                <Difficulty
                  value={logged.difficulty}
                  open={rating === n && (!ratingAuto || props.ratingOpen !== false)}
                  setNumber={n}
                  onOpen={() => setRating(n)}
                  onPick={async (d) => {
                    if (!(await run(() => setDifficulty(db, logged.id, d)))) return;
                    setRating(null);
                    props.onRated?.(n);
                    // Rating a set of a finished exercise folds it (W-17). It doesn't fold the moment
                    // the last set is logged, so this picker stays in view; logging a set in another
                    // exercise folds it too (foldedByDefault).
                    if (slotDone(entry, logs, kind)) controls?.onComplete?.();
                  }}
                />
              )}

              {picking && (
                <button
                  className="pick-overlay"
                  aria-label={`${MODE_LABEL[mode.kind]}: set ${n}`}
                  onClick={() => {
                    if (mode.kind === 'weight') {
                      if (totalReps(parts) < 1) return setError('Enter the reps for that set first.', compact ? onlySet : null);
                      if (kind === 'weight' && parts[0].weightLb === null) return setError('Enter the weight for that set first.', compact ? onlySet : null);
                      setMode({ kind: 'weight', step: 'rep', setNumber: n });
                    } else setMode({ kind: mode.kind, step: 'value', setNumber: n });
                    setError(null);
                  }}
                >
                  Set {n}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {compact && menu && (
        <div className="member-menu">
          <button className="btn-secondary" onClick={() => navigate(`/exercises/${exercise.id}/history?back=${encodeURIComponent(currentPath())}`)}>History</button>
          <button className="btn-secondary" aria-expanded={swapping} onClick={() => setSwapping(!swapping)}>Swap</button>
          {kind !== 'timed' && (
            <>
              <button
                className="btn-secondary"
                onClick={() => {
                  const parts = partsOf(onlySet!);
                  if (totalReps(parts) < 1) return setError('Enter the reps for that set first.', compact ? onlySet : null);
                  if (kind === 'weight' && parts[0].weightLb === null) return setError('Enter the weight for that set first.', compact ? onlySet : null);
                  setError(null);
                  setMenu(false);
                  setMode({ kind: 'weight', step: 'rep', setNumber: onlySet! });
                }}
              >
                Weight change
              </button>
              <button className="btn-secondary" onClick={() => { setError(null); setMenu(false); setMode({ kind: 'failed', step: 'value', setNumber: onlySet! }); }}>
                Failed
              </button>
            </>
          )}
        </div>
      )}
      {mode && mode.step !== 'set' && (
        <ChangePanel
          key={`${mode.kind}:${mode.step}:${mode.setNumber}`}
          mode={mode}
          parts={partsOf(mode.setNumber)}
          entry={entry}
          unit={unit}
          onRep={(atRep) => setMode({ kind: 'weight', step: 'value', setNumber: mode.setNumber, atRep })}
          onApply={(parts, failed) => applyChange(mode.setNumber, parts, failed)}
          onCancel={() => setMode(null)}
        />
      )}
      {mode?.step === 'set' && (
        <div className="change-panel">
          <div className="change-title">{MODE_LABEL[mode.kind]}: which set?</div>
          <button className="btn-secondary" onClick={() => setMode(null)}>Cancel</button>
        </div>
      )}

      {!compact && <div className="change-buttons">
        {kind !== 'timed' && (
          <>
            <button className={`btn-secondary${mode?.kind === 'weight' ? ' active' : ''}`} onClick={() => { setMode({ kind: 'weight', step: 'set' }); setError(null); }}>
              Weight change
            </button>
            <button className={`btn-secondary${mode?.kind === 'failed' ? ' active' : ''}`} onClick={() => { setMode({ kind: 'failed', step: 'set' }); setError(null); }}>
              Failed
            </button>
          </>
        )}
      </div>}
      {!compact && <div className="card-foot">
        <MoveButtons name={exercise.name} controls={controls} />
        <button className="btn-secondary add-set" onClick={() => setExtra(extra + 1)}>
          + Set
        </button>
        {controls?.onRemove && <button className="ui-text-btn danger" onClick={controls.onRemove}>Remove</button>}
      </div>}
      {props.timeMs !== undefined && (
        <TimeEdit
          label={`${exercise.name} time`}
          ms={props.timeMs}
          byHand={session.exerciseTimeOverrides?.[exercise.id] !== undefined}
          withSeconds
          showTime
          onSave={(ms) => run(() => setExerciseTime(db, session.id, exercise.id, ms))}
        />
      )}
      {problem && problem.set === null && <ErrorText message={problem.text} />}
    </section>
  );
}

/** Marks a set that beat every earlier one (W-31). */
function RecordTag() {
  return <span className="tag record-tag">New record</span>;
}

function wholeOrNull(text: string): number | null {
  const v = Number(text.trim());
  return Number.isInteger(v) && v > 0 ? v : null;
}

/** − value + with a typeable middle. The typed value is saved when the box loses focus or Enter is pressed. */
function Stepper(props: {
  label: string;
  unitLabel: string;
  display: string;
  placeholder?: string;
  wide?: boolean;
  onStep: (d: 1 | -1) => void;
  onCommit: (text: string) => void;
}) {
  const [text, setText] = useState(props.display);
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Asked of the page, not of `focused`: typing can start before this first runs, and it must never wipe that.
    if (document.activeElement !== input.current) setText(props.display);
  }, [props.display, focused]);
  return (
    <div className={`stepper-box${props.wide ? ' wide' : ''}`}>
      <button className="step-btn" aria-label={`${props.label} down`} onClick={() => props.onStep(-1)}>
        <Icon name="minus" size={20} strong />
      </button>
      <label className="step-value">
        <input
          ref={input}
          inputMode="decimal"
          aria-label={props.label}
          value={text}
          placeholder={props.placeholder}
          onFocus={(e) => {
            setFocused(true);
            e.target.select();
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => {
            setFocused(false);
            const typed = e.target.value;
            if (typed !== props.display) props.onCommit(typed);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
        <span className="step-unit">{props.unitLabel}</span>
      </label>
      <button className="step-btn" aria-label={`${props.label} up`} onClick={() => props.onStep(1)}>
        <Icon name="plus" size={20} strong />
      </button>
    </div>
  );
}

/** 1–10 difficulty: two rows of five, one tap. Collapses to a chip once picked. */
function Difficulty(props: { value: number | null; open: boolean; setNumber: number; onOpen: () => void; onPick: (d: number | null) => void }) {
  if (!props.open) {
    return (
      <button className="diff-chip" onClick={props.onOpen} aria-label={`Difficulty for set ${props.setNumber}: ${props.value ?? 'not set'}. Change`}>
        {props.value === null ? 'Rate difficulty' : `Difficulty ${props.value}`}
      </button>
    );
  }
  return (
    <div className="diff-picker" role="group" aria-label={`Difficulty for set ${props.setNumber}, 1 easy to 10 couldn't do another rep`}>
      <div className="diff-grid">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((d) => (
          <button key={d} className={props.value === d ? 'active' : ''} onClick={() => props.onPick(d)}>
            {d}
          </button>
        ))}
      </div>
      <div className="diff-foot muted">
        <span>1 easy · 10 couldn't do another</span>
        {props.value !== null && (
          <button className="link" onClick={() => props.onPick(null)}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

function ChangePanel(props: {
  mode: Exclude<Mode, { step: 'set' }>;
  parts: SetPart[];
  entry: PlanExercise;
  unit: Unit;
  onRep: (atRep: number) => void;
  onApply: (parts: SetPart[], failed: boolean) => void;
  onCancel: () => void;
}) {
  const { mode, parts, entry, unit } = props;
  const [typed, setTyped] = useState('');
  const total = totalReps(parts);
  let body;
  if (mode.kind === 'weight' && mode.step === 'rep') {
    body = (
      <>
        <div className="change-title">Set {mode.setNumber}: at which rep did the weight change?</div>
        <div className="chips">
          {Array.from({ length: total }, (_, i) => i + 1).map((r) => (
            <button key={r} onClick={() => props.onRep(r)}>{r}</button>
          ))}
        </div>
      </>
    );
  } else if (mode.kind === 'weight' && mode.step === 'value') {
    // The weight in use at that rep is the base for the quick drops.
    let left = mode.atRep;
    const base = parts.find((p) => (left -= p.reps ?? 0) <= 0)?.weightLb ?? parts[parts.length - 1].weightLb ?? 0;
    const apply = (lb: number) => props.onApply(changeWeightAt(parts, mode.atRep, lb), false);
    body = (
      <>
        <div className="change-title">
          Set {mode.setNumber}, from rep {mode.atRep}: new weight
        </div>
        {base > 0 && <div className="chips drops">
          {[10, 20, 30].map((pct) => {
            const lb = quickDrop(base, pct, unit);
            return (
              <button key={pct} onClick={() => apply(lb)}>
                −{pct}% <small>{formatWeight(lb, unit)}</small>
              </button>
            );
          })}
        </div>}
        <div className="inline-form">
          <input inputMode="decimal" aria-label={`New weight in ${unit}`} placeholder={unit} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button
            className="btn-primary"
            onClick={() => {
              const lb = parseWeight(typed, unit, null);
              if (lb !== null) apply(lb);
            }}
          >
            Save
          </button>
        </div>
      </>
    );
  } else {
    // Failed: how many reps were reached before failing.
    const hi = Math.max(entry.repMax, total);
    const lo = Math.max(1, hi - 9);
    const apply = (reps: number) => props.onApply(setTotalReps(parts, reps), true);
    body = (
      <>
        <div className="change-title">
          Set {mode.setNumber}: how many reps before failing?{parts.length > 1 && ' (in total, all weights)'}
        </div>
        <div className="chips">
          {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((r) => (
            <button key={r} onClick={() => apply(r)}>{r}</button>
          ))}
        </div>
        <div className="inline-form">
          <input inputMode="numeric" aria-label="Reps" placeholder="reps" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button
            className="btn-primary"
            onClick={() => {
              const r = wholeOrNull(typed);
              if (r) apply(r);
            }}
          >
            Save
          </button>
        </div>
      </>
    );
  }
  return (
    <div className="change-panel">
      {body}
      <button className="btn-secondary" onClick={props.onCancel}>Cancel</button>
    </div>
  );
}

export function SwapPanel(props: { session: Session; entry: PlanExercise; current: string; original: Exercise | undefined; onDone: () => void }) {
  const choices = useLiveQuery(() => swapChoices(db, props.entry, props.current), [props.entry.id, props.current]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pick = async (id: string) => {
    if (await attempt(() => swapForSession(db, props.session.id, props.entry, id), setError)) props.onDone();
  };
  const q = search.trim().toLowerCase();
  const others = (choices?.others ?? []).filter((e) => !q || e.name.toLowerCase().includes(q));
  return (
    <div className="swap-panel">
      <p className="small-print muted">For this workout only. The saved workout doesn't change.</p>
      {props.current !== props.entry.exerciseId && props.original && (
        <button className="row" onClick={() => pick(props.entry.exerciseId)}>
          <span className="row-main">Back to {props.original.name}</span>
        </button>
      )}
      {choices && choices.alternates.length > 0 && (
        <>
          <div className="group-title">Alternates</div>
          <ul className="list">
            {choices.alternates.map((e) => (
              <li key={e.id}>
                <button className="row" onClick={() => pick(e.id)}>
                  <span className="row-main">{e.name}</span>
                  <span className="row-sub">{e.muscleGroup} · {e.equipment}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="group-title">All exercises</div>
      <input className="search" placeholder="Search exercises" aria-label="Search exercises" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="list swap-list">
        {others.map((e) => (
          <li key={e.id}>
            <button className="row" onClick={() => pick(e.id)}>
              <span className="row-main">{e.name}</span>
              <span className="row-sub">{e.muscleGroup} · {e.equipment}</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="btn-secondary block" onClick={props.onDone}>Cancel</button>
      <ErrorText message={error} />
    </div>
  );
}
