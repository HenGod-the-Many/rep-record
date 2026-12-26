import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Warmup } from '../db/db';
import { moveById } from '../db/moveData';
import { getLoggingPrefs } from '../db/prefs';
import { kindOf, sessionRoutine, setSessionRoutine, tickMove, type Part } from '../db/routines';
import type { Session } from '../db/db';
import { KIND_NAME, listWarmups, moveAmount } from '../db/warmups';
import { setFocusView } from '../logView';
import { playGo, playRestOver, readySound } from '../rest';
import { aboutRoutine, arrive, begin, cueFor, firstOpen, leftOf, pausePlaying, resumePlaying, stepsOf, tick, type Playing, type RoutineLike, type Step } from '../routine';
import { goBack } from '../router';
import { useWakeLock } from '../wakeLock';
import { ListRow, MainAction, Plate, TextButton, type MenuItem } from '../ui/components';
import { Icon } from '../ui/icons';
import { Sheet } from '../ui/overlays';
import { attempt, ErrorText, Header } from './common';
import { StepMark } from './logParts';
import { restClock } from './WorkoutBar';

/** A tap this soon after the last one is the same finger bouncing: it must not pass a second move. */
const BOUNCE_MS = 300;

interface PlayerProps {
  /** "Push warm-up" */
  name: string;
  routine: RoutineLike;
  /** Positions done so far (round r's move i is r * moves + i). */
  checked: number[];
  onTick: (position: number, done: boolean) => void;
  /** The last move is done, or passed over. */
  onEnd: () => void;
  /** Leaves the whole routine, in the corner. */
  skip?: { label: string; run: () => void };
  /** What to say, and do next, when it was already done. */
  after: { title: string; action: string };
  sound: boolean;
}

/**
 * A warm-up, cool-down or stretching session, one move at a time (W-33). Reps
 * have Done. Timed moves run by themselves once you begin: a few seconds to get
 * ready, the clock on the plate, the other side, and on to the next, so the
 * phone can lie on the floor.
 */
export function Player({ name, routine, checked, onTick, onEnd, skip, after, sound }: PlayerProps) {
  const steps = useMemo(() => stepsOf(routine), [routine]);
  const [p, setP] = useState<Playing>(() => arrive(steps, firstOpen(steps, checked), Date.now(), false));
  const [now, setNow] = useState(() => Date.now());
  const [list, setList] = useState(false);
  const tapped = useRef(0);
  const latest = useRef({ p, onTick, onEnd, sound });
  latest.current = { p, onTick, onEnd, sound };

  const goTo = (next: Playing) => {
    latest.current.p = next;
    setP(next);
    setNow(Date.now());
    if (next.at >= steps.length) latest.current.onEnd();
  };
  const running = p.endsAt !== null;
  useEffect(() => {
    if (!running) return;
    const run = () => {
      const t = Date.now();
      setNow(t);
      const hit = tick(steps, latest.current.p, t);
      if (!hit) return;
      if (hit.finished?.ends) latest.current.onTick(hit.finished.position, true);
      if (latest.current.sound && hit.sound) (hit.sound === 'go' ? playGo : playRestOver)();
      goTo(hit.next);
    };
    const id = window.setInterval(run, 200);
    document.addEventListener('visibilitychange', run);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, steps]);

  const tap = (fn: (t: number) => void) => () => {
    const t = Date.now();
    if (t - tapped.current < BOUNCE_MS) return;
    tapped.current = t;
    readySound();
    fn(t);
  };

  const s = steps[p.at] as Step | undefined;
  if (!s) {
    return (
      <div className="focus-middle">
        <h1 className="focus-name">{after.title}</h1>
        <MainAction onClick={onEnd}>{after.action}</MainAction>
        <div className="focus-links"><TextButton onClick={() => goTo(arrive(steps, 0, Date.now(), false))}>Do it again</TextButton></div>
      </div>
    );
  }

  const total = routine.moves.length;
  const rounds = routine.rounds ?? 1;
  const inRound = (s.position % total) + 1;
  const timed = s.move.seconds !== null;
  const left = leftOf(p, now);
  const paused = p.pausedMs !== null;
  const next = steps.slice(p.at + 1).find((x) => x.position !== s.position);
  const pass = (from: Step) => {
    const at = steps.findIndex((x) => x.position > from.position);
    return at < 0 ? steps.length : at;
  };
  const before = steps.slice(0, p.at).reverse().find((x) => x.position < s.position);

  const done = tap((t) => {
    onTick(s.position, true);
    goTo(arrive(steps, pass(s), t, true));
  });
  const main = (() => {
    if (paused) return { label: 'Go on', icon: 'play' as const, run: tap((t) => goTo(resumePlaying(p, t))) };
    if (p.phase === 'lead') return { label: timed ? 'Start now' : "I'm ready", icon: undefined, run: tap((t) => goTo(begin(steps, p, t))) };
    if (p.phase === 'wait') return { label: 'Start', icon: 'play' as const, run: tap((t) => goTo(arrive(steps, p.at, t, true))) };
    if (timed) return { label: 'Pause', icon: 'pause' as const, run: tap((t) => goTo(pausePlaying(p, t))) };
    return { label: 'Done', icon: 'check' as const, run: done };
  })();
  const resting = p.phase === 'lead';
  const under = resting
    ? s.side === 2 ? 'other side' : (routine.restSeconds ?? 0) > 5 && p.at > 0 ? 'rest' : 'get ready'
    : s.side === 2 ? 'other side' : s.side === 1 ? (p.phase === 'wait' ? 'each side' : 'first side') : timed ? 'to go' : s.move.eachSide ? 'each side' : s.move.reps === 1 ? 'rep' : 'reps';
  const total0 = resting ? s.lead * 1000 : (s.move.seconds ?? 0) * 1000;
  const big = left !== null ? restClock(left) : timed ? restClock(s.move.seconds! * 1000) : String(s.move.reps);
  const how = moveById(s.move.moveId)?.how;

  return (
    <div className="focus-play" role="group" aria-label={name}>
      <div className="play-top">
        <span className="play-name">{name}, {rounds > 1 ? `round ${s.round}, ` : ''}<span className="nowrap">{inRound} of {total}</span></span>
        {skip && <TextButton onClick={skip.run}>{skip.label}</TextButton>}
      </div>
      <div className="focus-head">
        <h1 className="focus-name">{s.move.name}</h1>
        {how && <p className="play-how">{how}</p>}
      </div>
      <Plate hub={84} left={left === null || total0 === 0 ? undefined : left / total0}>
        <div className={resting ? 'rest-hub getting' : 'rest-hub'}>
          <span className="rest-big" role={left === null ? undefined : 'timer'}>{big}</span>
          <span>{paused ? 'paused' : under}</span>
        </div>
      </Plate>
      <span className="visually-hidden" aria-live="polite">{cueFor(s)}</span>
      <div className="focus-foot">
        <p className="rest-up">{next ? <>Next: {next.move.name}, <b>{moveAmount(next.move)}</b></> : 'This is the last one'}</p>
        <button className={main.label === 'Pause' ? 'ui-main-action focus-done quiet' : 'ui-main-action focus-done'} onClick={main.run}>
          {main.icon && <Icon name={main.icon} size={26} strong />}<span>{main.label}</span>
        </button>
        <div className="focus-links">
          {before && (
            <TextButton onClick={() => {
              onTick(before.position, false);
              goTo(arrive(steps, steps.findIndex((x) => x.position === before.position), Date.now(), false));
            }}>Back one</TextButton>
          )}
          <TextButton onClick={() => goTo(arrive(steps, pass(s), Date.now(), p.phase !== 'wait'))}>Skip this</TextButton>
          <TextButton onClick={() => setList(true)}>All moves</TextButton>
        </div>
      </div>
      {list && (
        <Sheet title={name} sub={`${total} ${total === 1 ? 'move' : 'moves'}${rounds > 1 ? `, ${rounds} rounds` : ''}, ${aboutRoutine(routine)}`} tall onClose={() => setList(false)}>
          <ol className="plan-list">
            {steps.filter((x) => x.side !== 2).map((x) => (
              <li key={x.position}>
                {rounds > 1 && x.position % total === 0 && <span className="plan-group">Round {x.round}</span>}
                <button aria-current={x.position === s.position ? 'step' : undefined} onClick={() => { setList(false); goTo(arrive(steps, steps.indexOf(x), Date.now(), false)); }}>
                  <StepMark done={checked.includes(x.position)} now={x.position === s.position} />
                  <span className="plan-name">{x.move.name}</span>
                  <span className="plan-sets">{moveAmount(x.move)}</span>
                </button>
              </li>
            ))}
          </ol>
        </Sheet>
      )}
    </div>
  );
}

/** A workout's warm-up or cool-down, in the workout. */
export function SessionPlayer({ session, part, sound, onEnd, after, onError }: { session: Session; part: Part; sound: boolean; onEnd: () => void; after: string; onError: (m: string | null) => void }) {
  const r = sessionRoutine(session, part);
  const key = JSON.stringify([r.name, r.moves, r.rounds, r.rest]);
  const routine = useMemo((): RoutineLike => ({ moves: r.moves, rounds: r.rounds, restSeconds: r.rest }), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const word = part === 'warmup' ? 'warm-up' : 'cool-down';
  return (
    <Player
      key={key}
      name={r.name}
      routine={routine}
      checked={r.checked}
      onTick={(i, on) => void attempt(() => tickMove(db, session.id, part, i, on), onError)}
      onEnd={onEnd}
      skip={{ label: `Skip ${word}`, run: onEnd }}
      after={{ title: `${part === 'warmup' ? 'Warm-up' : 'Cool-down'} done`, action: after }}
      sound={sound}
    />
  );
}

/** How a routine reads in a list: "9 moves, about 6 min". */
export const routineLine = (w: Warmup) => (w.moves.length ? `${w.moves.length} ${w.moves.length === 1 ? 'move' : 'moves'}${(w.rounds ?? 1) > 1 ? `, ${w.rounds} rounds` : ''}, ${aboutRoutine(w)}` : 'No moves yet');

/** After a workout a stretching session does as well as a cool-down. */
export const canBe = (part: Part, w: Warmup) => kindOf(w) === part || (part === 'cooldown' && kindOf(w) === 'stretch');

/** Another warm-up or cool-down for this workout only. */
export function SwapRoutineSheet({ session, part, onClose }: { session: Session; part: Part; onClose: () => void }) {
  const all = useLiveQuery(() => listWarmups(db), []);
  const [error, setError] = useState<string | null>(null);
  const pick = async (id: string | null) => {
    if (await attempt(() => setSessionRoutine(db, session.id, part, id), setError)) onClose();
  };
  const word = KIND_NAME[part];
  return (
    <Sheet title={`Another ${word}`} sub="For this workout only." tall onClose={onClose}>
      <ErrorText message={error} />
      <ListRow title="None today" onClick={() => void pick(null)} />
      {(all ?? []).filter((w) => canBe(part, w) && w.moves.length).map((w) => <ListRow key={w.id} title={w.name} caption={routineLine(w)} onClick={() => void pick(w.id)} />)}
    </Sheet>
  );
}

/** Any routine on its own, from the Library. Nothing is logged. */
export function RoutineGo({ id }: { id: string }) {
  const back = `/warmups/${id}`;
  const data = useLiveQuery(async () => ({ w: (await db.warmups.get(id)) ?? null, prefs: await getLoggingPrefs(db) }), [id]);
  const [checked, setChecked] = useState<number[]>([]);
  const [ended, setEnded] = useState(false);
  const [started] = useState(() => Date.now());
  const ready = !!data?.w?.moves.length;
  useLayoutEffect(() => {
    setFocusView(ready);
    return () => setFocusView(false);
  }, [ready]);
  useWakeLock(ready && !ended && !!data?.prefs.keepAwake);
  if (!data) return <div className="screen" />;
  const { w } = data;
  if (!w || !w.moves.length) {
    return (
      <div className="screen">
        <Header title={w?.name ?? 'Routine'} back={w ? back : '/warmups'} />
        <p className="muted">{w ? 'It has no moves yet.' : 'This routine no longer exists.'}</p>
      </div>
    );
  }
  const min = Math.max(1, Math.round((Date.now() - started) / 60_000));
  return (
    <div className="screen log-focus">
      <div className="focus-top">
        <button className="header-back" aria-label="Back" onClick={() => goBack(back)}><Icon name="chevron-left" strong /></button>
        <div className="focus-bar" role="img" aria-label={`${checked.length} of ${w.moves.length * (w.rounds ?? 1)} moves done`}>
          {Array.from({ length: w.moves.length * (w.rounds ?? 1) }, (_, i) => <span key={i} className={checked.includes(i) ? 'done' : ''} />)}
        </div>
      </div>
      {ended ? (
        <div className="focus-middle">
          <h1 className="focus-name">Well done</h1>
          <p className="muted">{w.name}, {checked.length} {checked.length === 1 ? 'move' : 'moves'} in {min} min</p>
          <MainAction icon="check" onClick={() => goBack(back)}>Done</MainAction>
        </div>
      ) : (
        <Player
          name={w.name}
          routine={w}
          checked={checked}
          onTick={(i, on) => setChecked((c) => (on ? [...new Set([...c, i])] : c.filter((x) => x !== i)))}
          onEnd={() => setEnded(true)}
          after={{ title: 'Well done', action: 'Done' }}
          sound={data.prefs.restSound}
        />
      )}
    </div>
  );
}

/** Menu entries for the step you are on. */
export const routineMenu = (part: Part, onSwap: () => void): MenuItem[] => [{ label: part === 'warmup' ? 'Another warm-up…' : 'Another cool-down…', onSelect: onSwap }];
