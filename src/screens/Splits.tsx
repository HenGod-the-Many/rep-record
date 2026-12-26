import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addDays, formatDate, todayLocal } from '../db/dates';
import {
  createSplit,
  deleteSchedule,
  deleteSplit,
  duplicateSplit,
  getSplitDays,
  listSchedules,
  listSplits,
  renameSplit,
  scheduleSplit,
  setCycleLength,
  setSplitDayWorkouts,
} from '../db/schedule';
import { DEFAULT_TIME } from '../db/seed';
import { navigate } from '../router';
import { confirmSheet } from '../ui/overlays';
import { withUndo } from '../undo';
import { attempt, ErrorText, Header, RenameField } from './common';
import { ListRow, MoreMenu } from '../ui/components';
import { Icon } from '../ui/icons';
import { LibraryTop, NewSheet } from './Library';
import { PlanSelect, TimeSelect, UndoBar } from './pickers';
import { aboutDuration, cycleWords, planPredictions, predictProgram } from '../db/predictions';

type Unit = 'days' | 'weeks';
const toDays = (n: number, unit: Unit) => (unit === 'weeks' ? n * 7 : n);

function LengthInput(props: { value: string; unit: Unit; onValue: (v: string) => void; onUnit: (u: Unit) => void; label: string }) {
  return (
    <div className="length-input">
      <input type="number" inputMode="numeric" min={1} value={props.value} aria-label={props.label} onChange={(e) => props.onValue(e.target.value)} />
      <select className="select" value={props.unit} aria-label={`${props.label} unit`} onChange={(e) => props.onUnit(e.target.value as Unit)}>
        <option value="days">days</option>
        <option value="weeks">weeks</option>
      </select>
    </div>
  );
}

export function SplitList() {
  const data = useLiveQuery(async () => {
    const [splits, schedules] = await Promise.all([listSplits(db), db.schedules.toArray()]);
    const today = todayLocal();
    return splits.map((s) => {
      const own = schedules.filter((x) => x.splitId === s.id);
      const now = own.some((x) => x.startDate <= today && addDays(x.startDate, x.lengthDays) > today);
      const next = own.filter((x) => x.startDate > today).sort((a, b) => (a.startDate < b.startDate ? -1 : 1))[0];
      return { ...s, when: now ? 'on now' : next ? `starts ${formatDate(next.startDate)}` : own.length ? 'finished' : 'not scheduled' };
    });
  }, []);
  const [adding, setAdding] = useState(false);
  const [len, setLen] = useState('1');
  const [unit, setUnit] = useState<Unit>('weeks');

  const create = async (name: string) => {
    const id = await createSplit(db, name, toDays(Number(len), unit));
    navigate(`/splits/${id}`);
  };

  return (
    <div className="screen">
      <LibraryTop part="programs" addLabel="New program" onAdd={() => setAdding(true)} />
      <UndoBar />
      <p className="small-print muted">A program plans your days: which workout on which day, for as long as you like.</p>
      <ul className="list">
        {(data ?? []).map((s) => (
          <li key={s.id}>
            <ListRow
              title={s.name}
              caption={`${s.cycleDays % 7 === 0 ? `${s.cycleDays / 7}-week` : `${s.cycleDays}-day`} cycle`}
              end={s.when}
              onClick={() => navigate(`/splits/${s.id}`)}
            />
          </li>
        ))}
      </ul>
      {adding && (
        <NewSheet title="New program" label="New program name" onCreate={create} onClose={() => setAdding(false)}>
          <LengthInput label="Cycle length" value={len} unit={unit} onValue={setLen} onUnit={setUnit} />
          <p className="small-print muted">How long before it repeats. Most are 1 week.</p>
        </NewSheet>
      )}
    </div>
  );
}

export function SplitEdit({ splitId }: { splitId: string }) {
  const data = useLiveQuery(async () => {
    const split = await db.splits.get(splitId);
    if (!split) return { split: null, days: [], schedules: [], names: new Map<string, string>(), perPlan: new Map<string, number>() };
    const [days, schedules, plans, perPlan] = await Promise.all([getSplitDays(db, splitId), listSchedules(db, splitId), db.plans.toArray(), planPredictions(db, todayLocal())]);
    return { split, days, schedules, names: new Map(plans.map((p) => [p.id, p.name])), perPlan };
  }, [splitId]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [cycle, setCycle] = useState<string | null>(null);
  const [cycleUnit, setCycleUnit] = useState<Unit>('days');
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [newPlan, setNewPlan] = useState('');
  const [newTime, setNewTime] = useState(DEFAULT_TIME);
  const [start, setStart] = useState(todayLocal());
  const [schedLen, setSchedLen] = useState('4');
  const [schedUnit, setSchedUnit] = useState<Unit>('weeks');
  const [error, setError] = useState<string | null>(null);

  if (!data) return <div className="screen"><Header title="Program" back="/splits" /></div>;
  if (!data.split) {
    return (
      <div className="screen">
        <Header title="Program" back="/splits" />
        <p className="muted">This program no longer exists.</p>
      </div>
    );
  }
  const { split, days, schedules, names, perPlan } = data;
  // Predicted time per day and per cycle (W-22, R-17.10).
  const predicted = predictProgram(days, perPlan);

  const saveCycle = async () => {
    if (cycle === null) return;
    const n = toDays(Number(cycle), cycleUnit);
    if (n < split.cycleDays && !(await confirmSheet({ title: `Shorten the cycle to ${n} days?`, body: `Days ${n + 1} to ${split.cycleDays} will be removed.`, confirm: 'Shorten', danger: true }))) return;
    if (await attempt(() => setCycleLength(db, splitId, n), setError)) setCycle(null);
  };
  const addWorkout = async (dayId: string, current: { planId: string; time: string }[]) => {
    if (!newPlan) return setError('Pick a workout to add.');
    if (await attempt(() => setSplitDayWorkouts(db, dayId, [...current, { planId: newPlan, time: newTime }]), setError)) {
      setAddingTo(null);
      setNewPlan('');
    }
  };
  const schedule = async () => {
    if (await attempt(() => withUndo(`Scheduled ${split.name}`, () => scheduleSplit(db, splitId, start, toDays(Number(schedLen), schedUnit))), setError)) {
      navigate(`/calendar?m=${start.slice(0, 7)}`);
    }
  };
  const remove = async () => {
    const ranges = schedules.map((s) => `${formatDate(s.startDate)} – ${formatDate(addDays(s.startDate, s.lengthDays - 1))}`);
    const body = ranges.length ? `It is on your calendar (${ranges.join('; ')}). Those planned days will be removed too. You can undo right after.` : 'Its workouts are kept. You can undo right after.';
    if (!(await confirmSheet({ title: `Delete ${split.name}?`, body, confirm: 'Delete program', danger: true }))) return;
    if (await attempt(() => withUndo(`Deleted ${split.name}`, () => deleteSplit(db, splitId)), setError)) navigate('/splits');
  };

  return (
    <div className="screen">
      <Header
        title={split.name}
        back="/splits"
        action={
          <MoreMenu
            label={`More for ${split.name}`}
            items={[
              { label: 'Rename', onSelect: () => setRenaming(split.name) },
              { label: 'Duplicate', onSelect: async () => navigate(`/splits/${await duplicateSplit(db, splitId)}`) },
              { label: 'Delete program', danger: true, onSelect: remove },
            ]}
          />
        }
      />
      {renaming === null ? null : (
        <RenameField label="Program name" initial={renaming} onSave={(n) => renameSplit(db, splitId, n)} onClose={() => setRenaming(null)} onError={setError} />
      )}
      <ErrorText message={error} />

      <div className="section-head cycle-line">
        <p>
          <strong>Repeats every {split.cycleDays} days</strong>
          {predicted.totalMs > 0 && <span className="ui-caption">Predicted {aboutDuration(predicted.totalMs)} {cycleWords(split.cycleDays)}</span>}
        </p>
        {cycle === null && <button className="btn-secondary small-btn" onClick={() => { setCycle(String(split.cycleDays)); setCycleUnit('days'); }}>Change</button>}
      </div>
      {cycle !== null && (
        <div className="stack">
          <LengthInput label="Cycle length" value={cycle} unit={cycleUnit} onValue={setCycle} onUnit={setCycleUnit} />
          <div className="button-row two">
            <button className="btn-primary" onClick={saveCycle}>Save</button>
            <button className="btn-secondary" onClick={() => setCycle(null)}>Cancel</button>
          </div>
        </div>
      )}

      <ul className="list">
        {days.map((d) => (
          <li key={d.id} className="program-day">
            <div className="section-head">
              <h3>
                Day {d.dayIndex + 1}
                <span className="ui-caption">{d.workouts.length === 0 ? 'Rest' : predicted.perDay.has(d.id) ? aboutDuration(predicted.perDay.get(d.id)!) : ''}</span>
              </h3>
              {addingTo !== d.id && <button className="icon-btn" aria-label={`Add a workout to day ${d.dayIndex + 1}`} onClick={() => { setAddingTo(d.id); setNewPlan(''); }}><Icon name="plus" size={22} strong /></button>}
            </div>
            {d.workouts.map((w, i) => (
              <div className="workout-line" key={i}>
                <span>
                  <strong>{names.get(w.planId) ?? 'Deleted workout'}</strong>
                  {d.workouts.length > 1 && perPlan.has(w.planId) && <span className="muted">, {aboutDuration(perPlan.get(w.planId)!)}</span>}
                </span>
                <span className="workout-actions">
                  <TimeSelect
                    label={`Time for ${names.get(w.planId)}`}
                    value={w.time}
                    onChange={(t) => attempt(() => setSplitDayWorkouts(db, d.id, d.workouts.map((x, j) => (j === i ? { ...x, time: t } : x))), setError)}
                  />
                  <button
                    className="icon-btn"
                    aria-label={`Remove ${names.get(w.planId)} from day ${d.dayIndex + 1}`}
                    onClick={() => attempt(() => setSplitDayWorkouts(db, d.id, d.workouts.filter((_, j) => j !== i)), setError)}
                  >
                    <Icon name="close" size={20} />
                  </button>
                </span>
              </div>
            ))}
            {addingTo === d.id && (
              <div className="stack program-add">
                <PlanSelect label={`Workout for day ${d.dayIndex + 1}`} value={newPlan} onChange={setNewPlan} />
                <TimeSelect label="Time" value={newTime} onChange={setNewTime} />
                <div className="button-row two">
                  <button className="btn-primary" onClick={() => addWorkout(d.id, d.workouts)}>Add</button>
                  <button className="btn-secondary" onClick={() => setAddingTo(null)}>Cancel</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      <h2 className="group-title">On the calendar</h2>
      {schedules.length === 0 && <p className="muted small-print">Not scheduled yet.</p>}
      <ul className="list">
        {schedules.map((s) => (
          <li key={s.id} className="alt-row">
            <span>
              {formatDate(s.startDate)} to {formatDate(addDays(s.startDate, s.lengthDays - 1))}
            </span>
            <MoreMenu
              label={`More for ${formatDate(s.startDate)}`}
              items={[{ label: 'Remove from the calendar', danger: true, onSelect: () => attempt(() => withUndo('Removed a schedule', () => deleteSchedule(db, s.id)), setError) }]}
            />
          </li>
        ))}
      </ul>
      <div className="schedule-new">
        <h2 className="group-title">Schedule this program</h2>
        <div className="stack">
          <label className="field">
            <span>Start date (day 1 of the cycle)</span>
            <input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </label>
          <LengthInput label="For" value={schedLen} unit={schedUnit} onValue={setSchedLen} onUnit={setSchedUnit} />
          <button className="btn-primary" onClick={schedule}>Schedule</button>
        </div>
      </div>
    </div>
  );
}
