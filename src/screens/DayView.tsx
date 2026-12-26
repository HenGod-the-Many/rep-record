import { useState } from 'react';
import { backupOverdue, getLastBackup, setRemindsBackup, snoozeBackup } from '../db/backup';
import { getUnit } from '../db/units';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate, formatDateLong, slotNow, todayLocal } from '../db/dates';
import { dismissToast, Sheet, toast } from '../ui/overlays';
import { useToday } from '../useToday';
import { getEntries } from '../db/plans';
import { createDateWorkout, makeDateCopy } from '../db/reschedule';
import { findSession, orderedEntries, reopenSession, sessionEntries, startOrResume } from '../db/logging';
import {
  addWorkoutToDate,
  clearDate,
  removeWorkoutFromDate,
  replaceWorkout,
  resetDate,
  resolveDate,
  setWorkoutTime,
} from '../db/schedule';
import { DEFAULT_TIME } from '../db/seed';
import { formatTargets } from '../format';
import { navigate } from '../router';
import { DayNoteSection } from './Journal';
import { DayMarkCard, MarkChooser, useDayKind } from './DayMark';
import { setDayKind } from '../db/journal';
import { withUndo } from '../undo';
import { attempt, ErrorText, Header } from './common';
import { PlanSelect, TimeSelect, UndoBar } from './pickers';
import { ListRow, MoreMenu, Note, SecondaryButton, TextButton, type MenuItem } from '../ui/components';
import { Icon } from '../ui/icons';

const SNOOZES = [
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: 'In 3 days' },
  { days: 7, label: 'In a week' },
];

/** On Home when the last backup is more than 7 days old (W-07). It can be snoozed, or turned off for good (W-35). */
export function BackupReminder() {
  const today = useToday(); // a snooze ends when the day does
  const state = useLiveQuery(async () => ({ overdue: await backupOverdue(db), last: await getLastBackup(db) }), [today]);
  const [snoozing, setSnoozing] = useState(false);
  if (!state?.overdue) return null;
  const never = async () => {
    setSnoozing(false);
    await setRemindsBackup(db, false);
    toast('No more backup reminders', { label: 'Undo', run: () => void setRemindsBackup(db, true) });
  };
  return (
    <div className="banner backup-reminder">
      <p>{state.last === null ? 'Not backed up yet: your training is only on this phone.' : 'No backup in the last 7 days.'}</p>
      <div className="backup-reminder-acts">
        <TextButton onClick={() => navigate('/settings')}>Back up now</TextButton>
        <TextButton onClick={() => setSnoozing(true)}>Snooze</TextButton>
      </div>
      {snoozing && (
        <Sheet title="Remind me again" onClose={() => setSnoozing(false)}>
          {SNOOZES.map((s) => (
            <ListRow key={s.days} title={s.label} onClick={() => { setSnoozing(false); void snoozeBackup(db, s.days); }} />
          ))}
          <ListRow title="Never" caption="You can turn it on again in Settings" onClick={() => void never()} />
          <div className="ui-sheet-actions"><button className="btn-secondary" onClick={() => setSnoozing(false)}>Cancel</button></div>
        </Sheet>
      )}
    </div>
  );
}

/** Everything you can change about one date: its workouts, their times, and its note. `add` opens on adding a workout. */
export function DayView({ date, back, add: startAdding }: { date: string; back: string; add?: boolean }) {
  const data = useLiveQuery(async () => {
    const day = await resolveDate(db, date);
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
    const workouts = await Promise.all(
      day.workouts.map(async (w) => {
        const plannedTimes = day.workouts.filter((x) => x.planId === w.planId).map((x) => x.time);
        const session = await findSession(db, { date, planId: w.planId, time: w.time, plannedTimes });
        return {
          ...w,
          plannedTimes,
          session,
          setCount: session ? await db.setLogs.where('sessionId').equals(session.id).count() : 0,
          plan: await db.plans.get(w.planId),
          entries: session ? await sessionEntries(db, session) : await getEntries(db, w.planId),
        };
      }),
    );
    return { day, workouts, exercises, unit: await getUnit(db) };
  }, [date]);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [adding, setAdding] = useState(!!startAdding);
  const [newPlan, setNewPlan] = useState('');
  // Adding to today is usually for right now; other days start from the morning.
  const [newTime, setNewTime] = useState(() => (date === todayLocal() ? slotNow() : DEFAULT_TIME));
  const [error, setError] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const kind = useDayKind(date);

  // A workout can be started today, or logged afterwards for a day gone by (W-31); not ahead of time.
  const today = useToday();
  const past = date < today;
  const canLog = date <= today;
  const title = formatDateLong(date);
  const here = `/day/${date}?back=${encodeURIComponent(back)}`;
  const dayMenu = (workoutCount: number, overridden: boolean): MenuItem[] => [
    { label: 'Move day…', disabled: workoutCount === 0, onSelect: () => navigate(`/move/${date}?back=${encodeURIComponent(here)}`) },
    ...(overridden ? [{ label: data?.day.scheduled ? 'Reset to the program' : 'Undo changes to this day', onSelect: () => change(`Reset ${formatDate(date)} to the program`, () => resetDate(db, date)) }] : []),
    { label: 'Clear day', danger: true, disabled: workoutCount === 0, onSelect: () => change(`Cleared ${formatDate(date)}`, () => clearDate(db, date)) },
    kind
      ? { label: kind === 'sick' ? 'Not sick after all' : 'Not resting after all', onSelect: () => attempt(() => setDayKind(db, date, null), setError) }
      : { label: 'Not training (sick or resting)…', onSelect: () => setChoosing(true) },
  ];
  if (!data) return <div className="screen"><Header title={title} back={back} /></div>;
  const { day, workouts, exercises } = data;
  const short = formatDate(date);
  const headerAction = <MoreMenu label={`More for ${short}`} items={dayMenu(workouts.length, day.overridden)} />;

  const open = (id: string) => {
    dismissToast();
    navigate(`/log/${id}?back=${encodeURIComponent(here)}`);
  };
  const change = (label: string, fn: () => Promise<unknown>) => attempt(() => withUndo(label, fn), setError);

  const add = async () => {
    if (!newPlan) return setError('Pick a workout to add.');
    if (await change(`Added a workout to ${short}`, () => addWorkoutToDate(db, date, newPlan, newTime))) {
      setAdding(false);
      setNewPlan('');
    }
  };

  const buildNew = async () => {
    let id = '';
    if (await change(`Added a new workout to ${short}`, async () => { id = await createDateWorkout(db, date, newTime); })) {
      setAdding(false);
      navigate(`/plans/${id}?back=${encodeURIComponent(here)}`);
    }
  };

  const editForDate = async (index: number) => {
    let copyId = '';
    if (await change(`Made ${short}'s workout editable`, async () => { copyId = await makeDateCopy(db, date, index); })) {
      navigate(`/plans/${copyId}?back=${encodeURIComponent(here)}`);
    }
  };

  return (
    <div className="screen">
      <Header title={title} back={back} action={headerAction} />
      <UndoBar />

      {!day.scheduled && !day.overridden && <p className="banner">Nothing scheduled. Put a program on the calendar from Library → Programs, or add a workout here.</p>}
      {kind && <DayMarkCard date={date} kind={kind} />}
      {choosing && !kind && <MarkChooser date={date} onDone={() => setChoosing(false)} />}
      {!kind && (day.scheduled || day.overridden) && workouts.length === 0 && <p className="banner">Rest day.</p>}
      {day.overridden && day.scheduled && (
        <p className="small-print muted">Changed by hand. "Reset to the program" is in the … menu.</p>
      )}

      {workouts.map((w, i) => (
        <section className="card day-part" key={`${w.planId}-${i}`}>
          <div className="card-head">
            <div>
              <div className="card-title">
                {w.plan?.name ?? 'Deleted workout'}
                {w.plan?.hidden && <span className="tag">{w.plan.sourcePlanId ? "edited for this date" : "this date only"}</span>}
              </div>
            </div>
            <div className="workout-actions">
              <MoreMenu
                label={`More for ${w.plan?.name ?? 'this workout'}`}
                items={[
                  { label: 'Edit for this date', onSelect: () => editForDate(i) },
                  { label: 'Replace…', onSelect: () => setReplacing(i) },
                  { label: 'Remove from this day', danger: true, onSelect: () => change(`Removed a workout from ${short}`, () => removeWorkoutFromDate(db, date, i)) },
                ]}
              />
            </div>
          </div>
          <TimeSelect
            label={`Time for ${w.plan?.name ?? 'workout'}`}
            value={w.time}
            onChange={(t) => change(`Changed the time on ${short}`, () => setWorkoutTime(db, date, i, t))}
          />
          <ul className="mini-list">
            {/* A started workout lists its exercises in the order they were done (W-17). */}
            {(w.session ? orderedEntries(w.session, w.entries) : w.entries).map((e) => {
              const ex = exercises.get(e.exerciseId);
              return (
                <li key={e.id}>
                  <span>
                    {ex?.name ?? 'Unknown exercise'}
                    {e.groupKey && <span className="tag">{e.groupKind === 'circuit' ? 'circuit' : 'superset'}</span>}
                  </span>
                  <span className="muted">{ex ? formatTargets(e, ex.kind, data.unit) : ''}</span>
                </li>
              );
            })}
            {w.entries.length === 0 && <li className="muted">No exercises in this workout yet.</li>}
          </ul>
          {w.session && w.session.finishedAt !== null ? (
            <div className="done-line">
              <span className="done-mark"><span className="step-mark done"><Icon name="check" size={15} strong /></span> Done, {w.setCount} {w.setCount === 1 ? 'set' : 'sets'}</span>
              {w.session.journalNote.trim() && <Note>{w.session.journalNote}</Note>}
              <button className="btn-secondary" onClick={() => open(w.session!.id)}>View</button>
              {!past && (
                <button
                  className="btn-secondary"
                  onClick={async () => {
                    if (await attempt(() => reopenSession(db, w.session!.id), setError)) open(w.session!.id);
                  }}
                >
                  Reopen
                </button>
              )}
            </div>
          ) : w.session ? (
            <button className="btn-primary block" onClick={() => open(w.session!.id)}>
              {past ? 'Finish logging' : 'Resume workout'}, {w.setCount} {w.setCount === 1 ? 'set' : 'sets'} logged
            </button>
          ) : canLog ? (
            <button
              className={`${past ? 'btn-secondary' : 'btn-primary'} block`}
              disabled={!w.plan}
              onClick={async () => {
                let id = '';
                const ok = await attempt(async () => {
                  id = await startOrResume(db, { date, planId: w.planId, time: w.time, plannedTimes: w.plannedTimes, today });
                }, setError);
                if (ok) open(id);
              }}
            >
              {past ? 'Log this workout' : 'Start workout'}
            </button>
          ) : (
            <p className="small-print muted">You can start it on the day.</p>
          )}
          {replacing === i ? (
            <div className="inline-form">
              <PlanSelect
                label="Replace with"
                value=""
                placeholder="Replace with…"
                onChange={async (id) => {
                  if (id && (await change(`Replaced a workout on ${short}`, () => replaceWorkout(db, date, i, id)))) setReplacing(null);
                }}
              />
              <button className="btn-secondary" onClick={() => setReplacing(null)}>Cancel</button>
            </div>
          ) : null}
        </section>
      ))}

      {adding ? (
        <div className="card">
          <div className="card-title">Add a workout to {short}</div>
          <div className="stack">
            <TimeSelect label="Time" value={newTime} onChange={setNewTime} />
            <button className="btn-primary" onClick={buildNew}>Build a new workout</button>
            <p className="small-print muted">Starts empty; you add the exercises. Or use one of your saved workouts:</p>
            <PlanSelect label="Workout to add" value={newPlan} onChange={setNewPlan} />
            <div className="button-row two">
              <button className="btn-secondary" onClick={add} disabled={!newPlan}>Add this workout</button>
              <button className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="day-add">
          <SecondaryButton icon="plus" onClick={() => setAdding(true)}>Add workout</SecondaryButton>
        </div>
      )}
      <ErrorText message={error} />
      <DayNoteSection date={date} />
    </div>
  );
}
