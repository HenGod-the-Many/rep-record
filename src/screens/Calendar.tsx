import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate, formatDateLong, formatMonth, monthGrid, shiftMonth, timeLabel, weekdayName } from '../db/dates';
import { dayInfo, daysInShort, type DayInfo } from '../db/dayInfo';
import { getWeekStart } from '../db/schedule';
import { useToday } from '../useToday';
import { navigate } from '../router';
import { DayDot, DAY_SAID, IconButton, LargeTitle, Note, TextButton } from '../ui/components';
import { ErrorText } from './common';
import { MARK_DAY, MarkChooser, NOT_AFTER_ALL } from './DayMark';
import { DaySheet, dayFacts, dayName, useDayActions, workoutFacts } from './DaySheet';
import { UndoBar } from './pickers';

/**
 * A month at a glance (W-32, R-16.7): done, planned and missed days look
 * different, and the day you tap says what is on it underneath.
 */
export function Calendar({ month, date }: { month: string; date?: string }) {
  const today = useToday();
  const chosen = date?.startsWith(month) ? date : today.startsWith(month) ? today : `${month}-01`;
  const [full, setFull] = useState(false);
  const data = useLiveQuery(async () => {
    const weekStart = await getWeekStart(db);
    const days = await daysInShort(db, monthGrid(month, weekStart), today);
    const inMonth = days.filter((d) => d.date.startsWith(month));
    const done = (await db.sessions.where('date').between(`${month}-01`, `${month}-31`, true, true).toArray()).filter((s) => s.finishedAt !== null).length;
    return { weekStart, days, done, missed: inMonth.filter((d) => d.status === 'missed').length };
  }, [month, today]);
  const day = useLiveQuery(() => dayInfo(db, chosen, today), [chosen, today]);

  const go = (m: string) => navigate(`/calendar?m=${m}`, { replace: true });
  const pick = (d: string) => navigate(`/calendar?m=${d.slice(0, 7)}&d=${d}`, { replace: true });
  const thisMonth = today.slice(0, 7);
  const some = (test: (d: NonNullable<typeof data>['days'][number]) => boolean) => data?.days.some(test);

  return (
    <div className="screen calendar">
      <LargeTitle
        context={data ? [`${data.done} ${data.done === 1 ? 'workout' : 'workouts'} done`, data.missed ? `${data.missed} missed` : null].filter(Boolean).join(', ') : ' '}
        title={month.slice(0, 4) === today.slice(0, 4) ? formatMonth(month).split(' ')[0] : formatMonth(month)}
        corner={month !== thisMonth ? <TextButton onClick={() => go(thisMonth)}>This month</TextButton> : undefined}
        action={
          <>
            <IconButton icon="chevron-left" label="Previous month" strong onClick={() => go(shiftMonth(month, -1))} />
            <IconButton icon="chevron-right" label="Next month" strong onClick={() => go(shiftMonth(month, 1))} />
          </>
        }
      />
      <UndoBar />
      {data && (
        <div className="cal-grid" role="group" aria-label={formatMonth(month)}>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="cal-head" aria-hidden="true">{weekdayName((data.weekStart + i) % 7)}</div>
          ))}
          {data.days.map((d) => (
            <button
              key={d.date}
              className={`cal-cell${d.date.startsWith(month) ? '' : ' other'}${d.date === chosen ? ' on' : ''}`}
              aria-pressed={d.date === chosen}
              aria-label={`${formatDate(d.date)}${d.date === today ? ' (today)' : ''}: ${d.names.length ? `${d.names.join(' and ')}, ` : ''}${DAY_SAID[d.status]}${d.overridden ? ', changed by hand' : ''}${d.note ? ', has a note' : ''}`}
              onClick={() => pick(d.date)}
            >
              <DayDot status={d.status} today={d.date === today}>{Number(d.date.slice(8))}</DayDot>
              {d.note && <span className="cal-note" />}
            </button>
          ))}
        </div>
      )}
      <ul className="cal-legend" aria-label="What the days mean">
        <li><DayDot status="done">{''}</DayDot> Done</li>
        <li><DayDot status="planned" /> Planned</li>
        <li><DayDot status="missed" /> Missed</li>
        {some((d) => d.status === 'sick' || d.status === 'resting') && <li><DayDot status="sick" /> Sick or resting</li>}
        <li><span className="cal-note" /> Has a note</li>
      </ul>
      {day && day.date === chosen && <DayPanel key={chosen} d={day} today={today} back={`/calendar?m=${month}&d=${chosen}`} onFull={() => setFull(true)} />}
      {full && <DaySheet date={chosen} today={today} back={`/calendar?m=${month}&d=${chosen}`} onClose={() => setFull(false)} />}
    </div>
  );
}

/** The chosen day under the month: what is on it, and the one or two things you'd do with it. */
function DayPanel({ d, today, back, onFull }: { d: DayInfo; today: string; back: string; onFull: () => void }) {
  const act = useDayActions(today, back);
  const [marking, setMarking] = useState(false);
  const skipped = !!d.kind && !d.workouts.some((w) => w.session);
  const single = !skipped && d.workouts.length === 1 ? d.workouts[0] : null;
  const isToday = d.date === today;
  const past = d.date < today;
  const words = [d.note.note.trim(), ...d.workouts.map((w) => w.session?.journalNote.trim() ?? '')].filter(Boolean);
  const list = <button className="btn-secondary" onClick={onFull}>See the full list</button>;
  const mark = d.kind
    ? <button className="btn-secondary" onClick={() => void act.clearKind(d.date)}>{NOT_AFTER_ALL[d.kind]}</button>
    : <button className="btn-secondary" onClick={() => setMarking(true)}>{MARK_DAY}</button>;
  return (
    <section className="day-panel" aria-label={formatDate(d.date)}>
      <p className="muted">{formatDateLong(d.date)}</p>
      <h2>{dayName(d, today)}</h2>
      {single || skipped || !d.workouts.length ? (
        d.workouts.length > 0 && <p className="muted">{skipped && !isToday ? `${d.workouts.map((w) => w.name).join(' and ')} skipped` : single && !isToday && d.status !== 'missed' ? workoutFacts(single) : dayFacts(d, today, 'Planned')}</p>
      ) : (
        d.workouts.map((w) => <p key={w.key} className="muted">{w.name}: {w.state === 'done' ? `done, ${workoutFacts(w)}` : `${timeLabel(w.time).toLowerCase()}, ${workoutFacts(w)}`}</p>)
      )}
      {d.overridden && d.scheduled && <p className="ui-caption">Changed by hand.</p>}
      {words.map((t, i) => <Note key={i}>{t}</Note>)}
      {marking && !d.kind ? <MarkChooser date={d.date} onDone={() => setMarking(false)} /> : <div className="pill-row">
        {skipped ? (
          mark
        ) : !d.workouts.length ? (
          <>
            <button className="btn-secondary" onClick={() => act.edit(d.date, true)}>Add a workout</button>
            {mark}
          </>
        ) : !single ? (
          list
        ) : single.state === 'done' ? (
          <>
            <button className="btn-secondary" onClick={onFull}>See what I did</button>
            {act.canRepeat(single) && <button className="btn-secondary" onClick={act.again(single)}>Do it again</button>}
          </>
        ) : isToday ? (
          <>
            <button className="btn-primary" disabled={!single.plan} onClick={act.open(single, d.date)}>{single.state === 'open' ? 'Resume' : 'Start'}</button>
            {list}
          </>
        ) : past ? (
          <>
            <button className={single.state === 'open' ? 'btn-primary' : 'btn-secondary'} disabled={!single.plan} onClick={act.open(single, d.date)}>{single.state === 'open' ? 'Finish logging' : 'Log it late'}</button>
            {single.state === 'planned' && <button className="btn-secondary" onClick={() => act.move(d.date)}>Do it another day</button>}
            {mark}
            {list}
          </>
        ) : (
          <>
            {list}
            <button className="btn-secondary" onClick={() => act.move(d.date)}>Move it</button>
            <button className="btn-secondary" onClick={() => act.edit(d.date)}>Change it</button>
            {mark}
          </>
        )}
      </div>}
      <ErrorText message={act.error} />
    </section>
  );
}
