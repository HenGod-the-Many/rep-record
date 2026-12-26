import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { aboutMinutes } from '../db/averages';
import { formatDateLong, timeLabel, weekDates, weekdayLong } from '../db/dates';
import { dayInfo, daysInShort, type DayInfo, type DayWorkout } from '../db/dayInfo';
import { setDayKind } from '../db/journal';
import { startOrResume } from '../db/logging';
import { startNow } from '../db/startNow';
import { getWeekStart } from '../db/schedule';
import { navigate } from '../router';
import { ListRow, MainAction, Note, TextButton, WeekRow } from '../ui/components';
import { dismissToast, Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';
import { KIND_NAME, MARK_DAY, MarkChooser, NOT_AFTER_ALL } from './DayMark';

const sets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
const minutes = (ms: number) => `${Math.max(1, Math.round(ms / 60_000))} min`;

/** "71 min, 19 sets", "7 exercises, about 62 min", "4 sets so far". */
export function workoutFacts(w: DayWorkout): string {
  if (w.state === 'done') return [w.ms ? minutes(w.ms) : null, sets(w.sets)].filter(Boolean).join(', ');
  if (w.state === 'open') return `${sets(w.sets)} so far`;
  return [`${w.exercises} ${w.exercises === 1 ? 'exercise' : 'exercises'}`, w.expectedMs ? aboutMinutes(w.expectedMs) : null].filter(Boolean).join(', ');
}

/** What a day is called: its workout, or what kind of day it is. */
export function dayName(d: DayInfo, today: string): string {
  if (d.kind && !d.workouts.some((w) => w.session)) return KIND_NAME[d.kind];
  if (d.workouts.length === 1) return d.workouts[0].name;
  if (d.workouts.length > 1) return `${d.workouts.length} workouts`;
  if (d.kind) return KIND_NAME[d.kind];
  return d.scheduled || d.overridden ? 'Rest day' : d.date === today ? 'Free day' : 'Nothing planned';
}

/** "Today, 7 exercises, about 62 min"; "Tuesday, 60 min, 22 sets". */
export function dayFacts(d: DayInfo, today: string, day: string): string {
  const when = d.date === today ? 'Today' : day;
  const missed = d.status === 'missed' ? 'missed' : null;
  if (d.kind && !d.workouts.some((w) => w.session)) return [when, d.workouts.length ? `${d.workouts.map((w) => w.name).join(' and ')} skipped` : null].filter(Boolean).join(', ');
  if (d.workouts.length === 1) return [when, missed, workoutFacts(d.workouts[0])].filter(Boolean).join(', ');
  if (d.workouts.length > 1) return [when, missed].filter(Boolean).join(', ');
  return `${when}, nothing planned`;
}

/** The things to do with a workout or a day. Shared by the day's list and Calendar, so both start and move things the same way. */
export function useDayActions(today: string, back: string) {
  const [error, setError] = useState<string | null>(null);
  const backTo = `back=${encodeURIComponent(back)}`;
  const go = (make: () => Promise<string>, fromHome: boolean) => async () => {
    let id = '';
    if (await attempt(async () => { id = await make(); }, setError)) {
      dismissToast();
      navigate(`/log/${id}${fromHome ? '' : `?${backTo}`}`);
    }
  };
  return {
    error,
    setError,
    /** Start or carry on; for a day gone by, log it late. */
    open: (w: DayWorkout, date: string) => go(async () => w.session?.id ?? (await startOrResume(db, { date, planId: w.planId!, time: w.time, plannedTimes: w.plannedTimes, today })), date === today && back === '/today'),
    again: (w: DayWorkout) => go(() => startNow(db, today, w.plan?.hidden && w.plan.sourcePlanId ? w.plan.sourcePlanId : w.planId), false),
    /** Only a workout that still exists can be done again. */
    canRepeat: (w: DayWorkout) => !!w.plan && !(w.plan.hidden && !w.plan.sourcePlanId),
    change: (w: DayWorkout) => navigate(`/log/${w.session!.id}?${backTo}`),
    see: (w: DayWorkout) => navigate(`/done/${w.session!.id}?${backTo}`),
    move: (date: string) => navigate(`/move/${date}?${backTo}`),
    edit: (date: string, add = false) => navigate(`/day/${date}?${backTo}${add ? '&add=1' : ''}`),
    clearKind: (date: string) => attempt(() => setDayKind(db, date, null), setError),
  };
}

/**
 * A day in full (W-32), over Home or Calendar: each workout with every exercise,
 * what was done or what is planned, and what you can do with it. The week along
 * the top moves to another day.
 */
export function DaySheet({ date: first, today, back, onClose }: { date: string; today: string; back: string; onClose: () => void }) {
  const [date, setDate] = useState(first);
  const [choosing, setChoosing] = useState(false);
  const data = useLiveQuery(async () => {
    const week = weekDates(date, await getWeekStart(db));
    return { day: await dayInfo(db, date, today), week: await daysInShort(db, week, today) };
  }, [date, today]);
  const act = useDayActions(today, back);
  const pick = (d: string) => {
    setChoosing(false);
    act.setError(null);
    setDate(d);
  };
  const d = data?.day;
  const skipped = !!d?.kind && !d.workouts.some((w) => w.session);
  const shown = skipped ? [] : (d?.workouts ?? []);
  const isToday = date === today;
  const past = date < today;
  const single = shown.length === 1 ? shown[0] : null;

  /** Any day can be marked, gone by or still to come (R-20.1), and unmarked in the same place. */
  const mark = d && (d.kind
    ? <TextButton onClick={() => void act.clearKind(date)}>{NOT_AFTER_ALL[d.kind]}</TextButton>
    : <TextButton onClick={() => setChoosing(true)}>{MARK_DAY}</TextButton>);

  const foot = d && (
    <div className="day-foot">
      {single && isToday && single.state !== 'done' && (
        <MainAction onClick={act.open(single, date)} disabled={!single.plan}>{single.state === 'open' ? 'Resume workout' : 'Start workout'}</MainAction>
      )}
      {single && past && single.state === 'open' && <MainAction onClick={act.open(single, date)}>Finish logging</MainAction>}
      <div className="day-links">
        {skipped ? (
          <>
            {mark}
            <TextButton onClick={() => act.edit(date)}>Change this day</TextButton>
          </>
        ) : single?.state === 'done' ? (
          <>
            <TextButton onClick={() => act.change(single)}>Change it</TextButton>
            {act.canRepeat(single) && <TextButton onClick={act.again(single)}>Do it again</TextButton>}
            {isToday && <TextButton onClick={() => act.edit(date, true)}>Add a workout</TextButton>}
            {mark}
          </>
        ) : isToday ? (
          <>
            <TextButton onClick={() => act.edit(date, shown.length === 0)}>{shown.length ? 'Change today' : 'Add a workout'}</TextButton>
            {mark}
          </>
        ) : shown.length === 0 ? (
          <>
            <TextButton onClick={() => act.edit(date, true)}>Add a workout</TextButton>
            {mark}
            <TextButton onClick={() => act.edit(date)}>Change this day</TextButton>
          </>
        ) : past ? (
          <>
            {d.status === 'missed' && <TextButton onClick={() => act.move(date)}>Do it another day</TextButton>}
            {single && single.state === 'planned' && single.plan && <TextButton onClick={act.open(single, date)}>Log it late</TextButton>}
            {mark}
            <TextButton onClick={() => act.edit(date)}>Change this day</TextButton>
          </>
        ) : (
          <>
            <TextButton onClick={() => act.move(date)}>Move it</TextButton>
            <TextButton onClick={() => act.edit(date)}>Change it</TextButton>
            {mark}
          </>
        )}
      </div>
      <ErrorText message={act.error} />
    </div>
  );

  return (
    <Sheet
      tall
      title={d ? dayName(d, today) : ''}
      sub={d ? dayFacts(d, today, weekdayLong(date)) : undefined}
      above={data && <WeekRow days={data.week} today={today} selected={date} label="Choose a day" onPick={pick} />}
      onClose={onClose}
    >
      {d && (
        <div className="day-body" key={date}>
          {!single && <span className="visually-hidden">{formatDateLong(date)}</span>}
          {d.kind && !skipped && <p className="ui-caption">Marked as {KIND_NAME[d.kind].toLowerCase()}.</p>}
          {d.note.note.trim() && <Note>{d.note.note}</Note>}
          {shown.map((w) => (
            <section key={w.key} className="day-workout" aria-label={w.name}>
              {!single && (
                <>
                  <h3>{w.name}</h3>
                  <p className="ui-caption">{timeLabel(w.time)}, {workoutFacts(w)}</p>
                </>
              )}
              {w.session?.journalNote.trim() && <Note>{w.session.journalNote}</Note>}
              <ul className="plan-list plain">
                {w.rows.map((r) => (
                  <li key={r.key} className="plan-row">
                    <span className="plan-name">{r.name}</span>
                    <span className={r.best ? 'plan-sets best' : r.did ? 'plan-sets did' : 'plan-sets'}>{r.best && 'best yet, '}{r.text}</span>
                  </li>
                ))}
              </ul>
              {w.rows.length === 0 && <p className="muted">{w.state === 'done' ? 'No sets logged.' : 'No exercises in this workout yet.'}</p>}
              {!single && (
                <div className="pill-row">
                  {w.state === 'done' ? (
                    <>
                      <button className="btn-secondary" onClick={() => act.change(w)}>Change it</button>
                      {act.canRepeat(w) && <button className="btn-secondary" onClick={act.again(w)}>Do it again</button>}
                    </>
                  ) : date <= today && w.plan ? (
                    <button className={isToday ? 'btn-primary' : 'btn-secondary'} onClick={act.open(w, date)}>
                      {w.state === 'open' ? (past ? 'Finish logging' : 'Resume workout') : past ? 'Log it late' : 'Start workout'}
                    </button>
                  ) : null}
                </div>
              )}
            </section>
          ))}
          {choosing ? <MarkChooser date={date} onDone={() => setChoosing(false)} /> : foot}
        </div>
      )}
    </Sheet>
  );
}

/** Today's workouts other than the one the plate starts. */
export function OtherWorkouts({ list, onPick }: { list: DayWorkout[]; onPick: (w: DayWorkout) => void }) {
  return (
    <div className="home-others">
      {list.map((w) => (
        <ListRow key={w.key} title={w.name} caption={w.state === 'done' ? `Done, ${workoutFacts(w)}` : `${timeLabel(w.time)}, ${workoutFacts(w)}`} onClick={() => onPick(w)} />
      ))}
    </div>
  );
}
