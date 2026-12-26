import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addDays, formatDateLong, timeLabel, weekDates, weekdayLong } from '../db/dates';
import { dayInfo, daysInShort } from '../db/dayInfo';
import { RATINGS } from '../db/journal';
import { workoutSummary } from '../db/summary';
import { weekPrs } from '../db/home';
import { startNow } from '../db/startNow';
import { getWeekStart } from '../db/schedule';
import { entryOn, parseShown, saveEntry } from '../db/body';
import { recordWeight } from '../format';
import { navigate } from '../router';
import { Icon } from '../ui/icons';
import { IconButton, LargeTitle, ListRow, Plate, WeekRow } from '../ui/components';
import { dismissToast, Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';
import { BackupReminder } from './DayView';
import { DaySheet, OtherWorkouts, useDayActions, workoutFacts } from './DaySheet';
import { StartSheet } from './StartSheet';
import { DayNoteFields, RATING_NAME } from './Journal';
import { KIND_NAME, RecoveryCard } from './DayMark';
import { UndoBar } from './pickers';
import { bodyweightText, useWeekNumbers, type WeekTarget } from './WeekNumbers';

const sets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;

/**
 * Home (W-32): today's workout on the plate, the week, and what you did and
 * wrote in it. The line under the name, or any day of the week, opens that
 * day's full list. A number opens its detail in Progress.
 */
export function Home({ today }: { today: string }) {
  const data = useLiveQuery(async () => {
    const dates = weekDates(today, await getWeekStart(db));
    const sessions = (await db.sessions.where('date').between(dates[0], today, true, true).toArray())
      .filter((s) => s.finishedAt !== null)
      .sort((a, b) => (a.date === b.date ? b.startedAt - a.startedAt : a.date < b.date ? 1 : -1));
    const done = (await Promise.all(sessions.map((s) => workoutSummary(db, s.id)))).filter((s) => s !== null);
    const notes = (await db.dayNotes.where('date').between(dates[0], today, true, false).toArray()).filter((n) => n.note.trim());
    // Nothing on the calendar from here on: offer a program (W-31).
    const programAhead = (await db.schedules.toArray()).some((s) => addDays(s.startDate, s.lengthDays) > today);
    return { day: await dayInfo(db, today, today), week: await daysInShort(db, dates, today), done, notes, prs: await weekPrs(db, today), programAhead };
  }, [today]);
  const numbers = useWeekNumbers(today);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'start' | 'note' | 'weight' | null>(null);
  const act = useDayActions(today, '/today');

  const corner = <IconButton icon="sliders" label="Settings" onClick={() => navigate('/settings')} />;
  if (!data || !numbers) return <div className="screen home"><LargeTitle context={formatDateLong(today)} title=" " corner={corner} /></div>;
  const { day, week, done, notes, prs, programAhead } = data;
  const { unit, adherence, bodyweight } = numbers;
  const toProgress = (t: WeekTarget) => navigate(`/body?focus=${t}`);

  // A day marked sick or resting offers no workout to start (W-30, R-20.2); started ones still show.
  const { kind } = day;
  const next = kind ? day.workouts.find((w) => w.state === 'open') : day.workouts.find((w) => w.state !== 'done');
  const finished = day.workouts.filter((w) => w.state === 'done');
  const last = finished[finished.length - 1];
  const others = day.workouts.filter((w) => w !== next && w !== (next ? undefined : last) && (!kind || w.session));
  const restDay = day.scheduled || day.overridden;

  const title = next ? next.name : kind ? KIND_NAME[kind] : finished.length ? 'Nice work' : restDay ? 'Rest day' : 'Free day';
  const facts = next
    ? `${day.workouts.length > 1 ? `${timeLabel(next.time)}, ` : ''}${workoutFacts(next)}`
    : kind
      ? day.workouts.length ? `${day.workouts.map((w) => w.name).join(' and ')} skipped` : 'Nothing was planned'
      : last
        ? `${last.name} done, ${workoutFacts(last)}`
        : restDay ? 'Nothing planned today' : 'Start a workout whenever you like';

  /** A saved workout, or an empty one, put on today and started (W-31). */
  const startAny = async (planId: string | null) => {
    setSheet(null);
    let id = '';
    if (await attempt(async () => { id = await startNow(db, today, planId); }, act.setError)) {
      dismissToast();
      navigate(`/log/${id}`);
    }
  };

  const note = day.note;
  const rated = RATINGS.filter((r) => note[r] !== null).map((r) => `${RATING_NAME[r]} ${note[r]}`);
  const entries = [
    ...done.map((s) => ({ at: `${s.session.date}:2`, key: s.session.id, name: s.session.planName, data: [Math.round(s.ms / 60_000) ? `${Math.round(s.ms / 60_000)} min` : null, sets(s.sets)].filter(Boolean).join(', '), note: s.session.journalNote.trim(), to: `/done/${s.session.id}?back=/today` })),
    ...notes.map((n) => ({ at: `${n.date}:1`, key: n.date, name: weekdayLong(n.date), data: '', note: n.note.trim(), to: `/day/${n.date}?back=/today` })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  return (
    <div className="screen home">
      <LargeTitle context={formatDateLong(today)} title={title} corner={corner} />
      <button className="home-facts" onClick={() => setOpen(today)}>
        <span>{facts}</span>
        <Icon name="chevron-right" size={18} strong />
      </button>
      <BackupReminder />
      <UndoBar />

      <Plate>
        {next ? (
          <button className="plate-hub" aria-label={next.state === 'open' ? 'Resume workout' : 'Start workout'} disabled={!next.plan && !next.session} onClick={act.open(next, today)}>
            {next.state === 'open' ? 'Resume' : 'Start'}
          </button>
        ) : last && !kind ? (
          <button className="plate-hub" aria-label="See what you did today" onClick={() => act.see(last)}><Icon name="check" size={56} strong /></button>
        ) : !kind && !restDay ? (
          <button className="plate-hub" aria-label="Start a workout" onClick={() => setSheet('start')}>Start</button>
        ) : undefined}
      </Plate>
      {/* An offer, not a push: on a rest day, on a day off, and once you are done. */}
      {!next && (kind || restDay || last) && (
        <div className="home-quiet">
          {kind ? (
            <button className="btn-secondary" onClick={() => void act.clearKind(today)}>{kind === 'sick' ? 'Not sick after all' : 'Not resting after all'}</button>
          ) : (
            <button className="btn-secondary" onClick={() => setSheet('start')}>{last ? 'Start another workout' : 'Start a workout anyway'}</button>
          )}
        </div>
      )}
      <ErrorText message={act.error} />
      {others.length > 0 && <OtherWorkouts list={others} onPick={(w) => (w.session ? (w.state === 'done' ? act.see(w) : void act.open(w, today)()) : setOpen(today))} />}

      <WeekRow days={week} today={today} label="This week" onPick={setOpen} />
      {!programAhead && !kind && (
        <div className="home-program">
          <ListRow title="Follow a program" caption="Pick one, and it plans your days for you" onClick={() => navigate('/splits')} />
        </div>
      )}
      {kind === 'rest' && <RecoveryCard date={today} />}

      <section className="home-week">
        <h2 className="ui-section-label">This week so far</h2>
        {entries.map((e) => (
          <button key={e.key} className="home-entry" onClick={() => navigate(e.to)}>
            <span className="home-entry-head"><b>{e.name}</b><span>{e.data}</span></span>
            {e.note && <span className="note">{e.note}</span>}
          </button>
        ))}
        {note.note.trim() || rated.length ? (
          <button className="home-entry" aria-label={`Change today's note: ${[...rated, note.note.trim()].filter(Boolean).join(', ')}`} onClick={() => setSheet('note')}>
            <span className="home-entry-head"><b>Today</b><span>{rated.join(', ')}</span></span>
            {note.note.trim() && <span className="note">{note.note.trim()}</span>}
          </button>
        ) : (
          <button className="note-add" onClick={() => setSheet('note')}>Write a note for today</button>
        )}
        <div>
          <ListRow quiet title="New records" value={prs.length === 1 ? `${prs[0].name}, ${recordWeight(prs[0], unit)}` : prs.length || 'None yet'} onClick={() => toProgress('records')} />
          <ListRow quiet title="Done this week" value={adherence ? `${adherence.done} of ${adherence.scheduled}` : numbers.done} onClick={() => toProgress('workouts')} />
          <ListRow quiet title="Weeks in a row" value={numbers.streak} onClick={() => toProgress('trends')} />
          <ListRow quiet title="Bodyweight" value={bodyweight ? `${bodyweightText(bodyweight.value, unit)} ${unit}` : 'Add it'} onClick={() => setSheet('weight')} />
        </div>
      </section>

      {open && <DaySheet date={open} today={today} back="/today" onClose={() => setOpen(null)} />}
      {sheet === 'start' && <StartSheet onPick={(id) => void startAny(id)} onClose={() => setSheet(null)} />}
      {sheet === 'note' && (
        <Sheet title="Today's note" scroll onClose={() => setSheet(null)}>
          <DayNoteFields date={today} />
          <div className="ui-sheet-actions"><button className="btn-primary" onClick={() => setSheet(null)}>Done</button></div>
        </Sheet>
      )}
      {sheet === 'weight' && <WeightSheet today={today} unit={unit} current={bodyweight?.date === today ? bodyweightText(bodyweight.value, unit) : ''} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** Today's bodyweight. The keyboard opens with it. */
export function WeightSheet({ today, unit, current, onClose }: { today: string; unit: 'lb' | 'kg'; current: string; onClose: () => void }) {
  const [text, setText] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const before = (await entryOn(db, 'bodyweight', today))?.value ?? null;
    if (await attempt(() => saveEntry(db, 'bodyweight', today, parseShown('weight', text, unit, before)), setError)) onClose();
  };
  return (
    <Sheet title="Bodyweight today" scroll onClose={onClose}>
      <label className="field">
        <span className="visually-hidden">Bodyweight today ({unit})</span>
        <span className="input-unit">
          <input data-first inputMode="decimal" enterKeyHint="done" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} />
          <span aria-hidden="true">{unit}</span>
        </span>
      </label>
      <ErrorText message={error} />
      <div className="ui-sheet-actions">
        <button className="btn-primary" onClick={() => void save()}>Save</button>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
