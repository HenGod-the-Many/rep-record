import { useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { distanceUnit, fromShownDistance } from '../db/activities';
import { activityChoices, addCardio, openOn } from '../db/addDay';
import { listMetrics } from '../db/body';
import { formatDate, formatDay } from '../db/dates';
import { db, type DayKind } from '../db/db';
import { getDayNote, setDayKind } from '../db/journal';
import { discardSession } from '../db/logging';
import { resolveDate } from '../db/schedule';
import { getUnit } from '../db/units';
import { currentPath, navigate } from '../router';
import { ListRow } from '../ui/components';
import { Icon } from '../ui/icons';
import { dismissToast, Sheet, toast } from '../ui/overlays';
import { useToday } from '../useToday';
import { attempt, ErrorText } from './common';
import { KIND_NAME, MARK_DAY, NOT_AFTER_ALL } from './DayMark';
import { DayNoteFields } from './Journal';
import { EffortScale } from './logParts';
import { StartSheet } from './StartSheet';
import { WeightSheet } from './WeightSheet';

type Step = 'menu' | 'workout' | 'cardio' | 'weight' | 'feel' | 'measure' | 'mark';

/**
 * The + in the tab bar (W-34): anything you did or measured, on today or a day
 * gone by, from any screen. The day sits in the corner of every step. `start`
 * is the day the screen under it is about.
 */
export function AddSheet({ start, onClose }: { start: string; onClose: () => void }) {
  const today = useToday();
  const [date, setDate] = useState(start);
  const [step, setStep] = useState<Step>('menu');
  const [error, setError] = useState<string | null>(null);
  const corner = <DayPick date={date} today={today} onPick={setDate} />;
  const planned = useLiveQuery(async () => (await resolveDate(db, date)).workouts.map((w) => w.planId), [date]);
  const on = date === today ? '' : `, ${formatDate(date)}`;

  const busy = useRef(false); // a second tap must not add it twice
  const workout = async (planId: string | null) => {
    if (busy.current) return;
    busy.current = true;
    let id = '';
    if (await attempt(async () => { id = await openOn(db, date, today, planId); }, setError)) {
      dismissToast();
      onClose();
      navigate(`/log/${id}?back=${encodeURIComponent(currentPath())}`);
    } else {
      busy.current = false;
      setStep('menu');
    }
  };

  if (step === 'workout') return <StartSheet title={date === today ? undefined : 'Which workout?'} corner={corner} planned={planned} onPick={(id) => void workout(id)} onClose={onClose} />;
  if (step === 'cardio') return <CardioSheet date={date} today={today} corner={corner} on={on} onClose={onClose} />;
  if (step === 'weight') return <WeightSheet key={date} date={date} today={today} corner={corner} onSaved={(text) => toast(`${text} saved${on}`)} onClose={onClose} />;
  if (step === 'measure') return <MeasureSheet date={date} corner={corner} onClose={onClose} />;
  if (step === 'mark') return <MarkSheet key={date} date={date} corner={corner} on={on} onClose={onClose} />;
  if (step === 'feel') {
    return (
      <Sheet title={date === today ? 'How do you feel?' : 'How did you feel?'} corner={corner} scroll onClose={onClose}>
        <DayNoteFields key={date} date={date} />
        <div className="ui-sheet-actions"><button className="btn-primary" onClick={onClose}>Done</button></div>
      </Sheet>
    );
  }
  return (
    <Sheet title="Add" corner={corner} scroll onClose={onClose}>
      <ErrorText message={error} />
      <div className="add-rows">
        <ListRow icon="dumbbell" title="Workout" caption={date === today ? 'Start one now' : 'One you did that day'} onClick={() => setStep('workout')} />
        <ListRow icon="pulse" title="Cardio" caption="A run, ride, walk or swim you did" onClick={() => setStep('cardio')} />
        <ListRow icon="scale" title="Bodyweight" onClick={() => setStep('weight')} />
        <ListRow icon="smile" title="How you feel" caption="Sleep, energy, soreness, a note" onClick={() => setStep('feel')} />
        <ListRow icon="camera" title="Photo or measurement" onClick={() => setStep('measure')} />
        <ListRow icon="moon" title={MARK_DAY} onClick={() => setStep('mark')} />
      </div>
      <div className="ui-sheet-actions"><button className="btn-secondary" onClick={onClose}>Cancel</button></div>
    </Sheet>
  );
}

/** "Today", or the day you chose. The phone's own date picker opens under it. */
function DayPick({ date, today, onPick }: { date: string; today: string; onPick: (d: string) => void }) {
  return (
    <span className="pill-pick day-pick">
      <span aria-hidden="true">{date === today ? 'Today' : formatDay(date, today)}</span>
      <Icon name="chevron-down" size={16} strong />
      <input
        type="date"
        aria-label="Day"
        value={date}
        max={today}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // The phone opens its own.
          }
        }}
        onChange={(e) => onPick(!e.target.value || e.target.value > today ? today : e.target.value)}
      />
    </span>
  );
}

const number = (text: string) => Number(text.trim().replace(',', '.'));

function CardioSheet({ date, today, corner, on, onClose }: { date: string; today: string; corner: ReactNode; on: string; onClose: () => void }) {
  const data = useLiveQuery(async () => ({ list: await activityChoices(db), unit: await getUnit(db) }), []);
  const [picked, setPicked] = useState<string | null>(null);
  const [minutes, setMinutes] = useState('');
  const [distance, setDistance] = useState('');
  const [effort, setEffort] = useState<number | null>(null);
  const [heart, setHeart] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chosen = data?.list.find((e) => e.id === picked) ?? data?.list[0];
  const unit = data?.unit ?? 'lb';

  const busy = useRef(false); // a second tap must not save it twice
  const save = async () => {
    if (!chosen || busy.current) return;
    busy.current = true;
    let id = '';
    const ok = await attempt(async () => {
      if (distance.trim() && chosen.hasDistance && !(number(distance) > 0)) throw new Error('Enter the distance as a number, or leave it empty.');
      id = await addCardio(db, date, today, {
        exerciseId: chosen.id,
        seconds: Math.round(number(minutes || '0') * 60),
        distanceMi: chosen.hasDistance && distance.trim() ? fromShownDistance(number(distance), unit) : null,
        effort,
        avgHr: heart.trim() ? number(heart) : null,
      });
    }, setError);
    busy.current = ok;
    if (!ok) return;
    onClose();
    toast(`${chosen.name} saved${on}`, { label: 'Undo', run: () => void discardSession(db, id) });
  };

  return (
    <Sheet title="Cardio" corner={corner} scroll onClose={onClose}>
      <label className="field">
        <span>What did you do?</span>
        <select className="select" value={chosen?.id ?? ''} onChange={(e) => setPicked(e.target.value)}>
          {data?.list.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </label>
      <div className="field-pair">
        <label className="field">
          <span>Minutes</span>
          <input inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </label>
        {chosen?.hasDistance && (
          <label className="field">
            <span>Distance ({distanceUnit(unit)})</span>
            <input inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} />
          </label>
        )}
      </div>
      <div className="field">
        <span>How hard was it?</span>
        <EffortScale value={effort} label="Effort, 1 easy to 10 all-out" onPick={setEffort} />
      </div>
      <label className="field">
        <span>Average heart rate, if you know it</span>
        <input inputMode="numeric" value={heart} onChange={(e) => setHeart(e.target.value)} />
      </label>
      <ErrorText message={error} />
      <div className="ui-sheet-actions">
        <button className="btn-primary" onClick={() => void save()}>Save</button>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}

/** What you measure; each opens its own page with the day filled in. */
function MeasureSheet({ date, corner, onClose }: { date: string; corner: ReactNode; onClose: () => void }) {
  const metrics = useLiveQuery(() => listMetrics(db), []);
  const open = (path: string) => {
    onClose();
    navigate(`${path}?${new URLSearchParams({ d: date, back: currentPath() })}`);
  };
  return (
    <Sheet title="Photo or measurement" corner={corner} scroll onClose={onClose}>
      <ListRow title="Progress photo" caption="Stays on this phone" onClick={() => open('/body/photos')} />
      {metrics?.filter((m) => m.kind !== 'photos' && m.id !== 'bodyweight' && (m.alwaysOn || m.enabled)).map((m) => <ListRow key={m.id} title={m.name} onClick={() => open(`/body/${m.id}`)} />)}
      <ListRow title="Something else" caption="Switch on more, or add your own" onClick={() => open('/settings/body')} />
      <div className="ui-sheet-actions"><button className="btn-secondary" onClick={onClose}>Cancel</button></div>
    </Sheet>
  );
}

function MarkSheet({ date, corner, on, onClose }: { date: string; corner: ReactNode; on: string; onClose: () => void }) {
  const now = useLiveQuery(async () => (await getDayNote(db, date)).dayKind ?? null, [date]);
  const [error, setError] = useState<string | null>(null);
  const mark = async (kind: DayKind | null) => {
    const before = now ?? null;
    if (!(await attempt(() => setDayKind(db, date, kind), setError))) return;
    onClose();
    toast(kind ? `${KIND_NAME[kind]}${on}` : `Mark taken off${on}`, { label: 'Undo', run: () => void setDayKind(db, date, before) });
  };
  return (
    <Sheet title={MARK_DAY} corner={corner} scroll onClose={onClose}>
      <ListRow title="Sick" caption="Planned workouts are skipped. It never counts against you." end={now === 'sick' ? 'now' : undefined} onClick={() => void mark('sick')} />
      <ListRow title="Resting" caption="Your call. Planned workouts are skipped, but still count as planned." end={now === 'rest' ? 'now' : undefined} onClick={() => void mark('rest')} />
      {now && <ListRow title={NOT_AFTER_ALL[now]} onClick={() => void mark(null)} />}
      <ErrorText message={error} />
      <div className="ui-sheet-actions"><button className="btn-secondary" onClick={onClose}>Cancel</button></div>
    </Sheet>
  );
}
