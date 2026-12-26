import { useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate } from '../db/dates';
import { activeSession } from '../db/logging';
import { getLoggingPrefs } from '../db/prefs';
import { resolveDate } from '../db/schedule';
import { sessionProgress } from '../db/summary';
import { adjustRest, playRestOver, stopRest, useRest } from '../rest';
import { navigate } from '../router';
import { Icon } from '../ui/icons';
import { useToday } from '../useToday';

/** "1:05". */
export const restClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A rest that ended while the phone was away longer than this makes no sound on return. */
const LATE_MS = 3000;

/**
 * The strip above the tabs (W-31). In the workout it is the rest timer; on any
 * other screen it is the way back into a workout that is still open, including
 * one left open yesterday.
 */
export function WorkoutBar({ parts, bare }: { parts: string[]; bare: boolean }) {
  const today = useToday();
  const running = useRest();
  const active = useLiveQuery(async () => {
    const session = await activeSession(db);
    if (!session) return null;
    const planned = session.date === today && (await resolveDate(db, today)).workouts.some((w) => w.planId === session.planId);
    return { session, planned, progress: await sessionProgress(db, session) };
  }, [today]);
  const sound = useLiveQuery(async () => (await getLoggingPrefs(db)).restSound, []);

  // The sound plays once, as the rest runs out, whichever screen is open.
  const rung = useRef<number | null>(null);
  const endsAt = running?.rest.endsAt;
  const over = running !== null && running.leftMs <= 0;
  useEffect(() => {
    if (!over || endsAt === undefined || rung.current === endsAt) return;
    rung.current = endsAt;
    if (sound !== false && Date.now() - endsAt < LATE_MS) playRestOver();
  }, [over, endsAt, sound]);

  // One set at a time has its own rest screen (the sound above still plays).
  if (bare) return null;
  const onLog = parts[0] === 'log';
  const atHome = !parts.length || parts[0] === 'today';

  if (running && onLog && parts[1] === running.rest.sessionId) {
    const { rest, leftMs } = running;
    const total = rest.endsAt - rest.startedAt;
    return (
      <div className={`rest-bar${over ? ' over' : ''}`} role="group" aria-label="Rest timer">
        <span className="rest-fill" style={{ transform: `scaleX(${over ? 1 : Math.max(0, Math.min(1, leftMs / total))})` }} />
        <div className="rest-text">
          <span className="timer-label">{over ? 'Rest over' : 'Rest'}</span>
          <span className="rest-clock" role="timer">{over ? `+${restClock(-leftMs)}` : restClock(leftMs)}</span>
        </div>
        {!over && <button aria-label="15 seconds less rest" onClick={() => adjustRest(-15)}>−15</button>}
        <button aria-label="15 seconds more rest" onClick={() => adjustRest(15)}>+15</button>
        <button className="rest-skip" onClick={() => stopRest()}>{over ? 'Done' : 'Skip'}</button>
        {over && <span className="visually-hidden" role="alert">Rest over</span>}
      </div>
    );
  }

  if (!active) return null;
  const { session, planned, progress } = active;
  const resting = running && running.rest.sessionId === session.id ? running : null;
  // Not over the workout itself or its summary, and not on Home when today's card already says Resume (unless a rest is running down).
  if ((onLog && parts[1] === session.id) || parts[0] === 'done' || (atHome && planned && !resting)) return null;
  return (
    <button className="open-bar" onClick={() => navigate(`/log/${session.id}`)}>
      <span className="open-text">
        <span className="open-name">{session.planName}</span>
        <span className="open-sub">
          {session.date === today ? 'In progress' : `Left open ${formatDate(session.date)}`}, {progress.done} of {progress.target} {progress.target === 1 ? 'set' : 'sets'}
        </span>
      </span>
      {resting && <span className="rest-clock">{resting.leftMs > 0 ? restClock(resting.leftMs) : 'Rest over'}</span>}
      <span className="open-go">Resume</span>
      <Icon name="chevron-right" size={20} />
    </button>
  );
}
