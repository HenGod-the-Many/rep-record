import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Session } from '../db/db';
import { formatDate, timeLabel } from '../db/dates';
import { foldSummary } from '../db/fold';
import { workoutSummary } from '../db/summary';
import { saveAsWorkout } from '../db/startNow';
import { getUnit, toDisplay } from '../db/units';
import { goBack, navigate } from '../router';
import { recordWeight } from '../format';
import { toast } from '../ui/overlays';
import { ListRow, LargeTitle, MainAction, SecondaryButton, StatStrip } from '../ui/components';
import { attempt, ErrorText, Header } from './common';
import { WorkoutNote } from './Journal';
import { whole } from './WeekNumbers';

/** Keep a workout made up as you went, to do it again (W-31). */
function KeepCard({ session, unnamed }: { session: Session; unnamed: boolean }) {
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (saved) return null;
  const save = async () => {
    let id = '';
    const kept = name.trim();
    if (!kept) return setError('Give it a name first.');
    if (await attempt(async () => { id = await saveAsWorkout(db, session.id, kept); }, setError)) {
      setSaved(true);
      toast(`${kept} saved to your workouts`, { label: 'Open', run: () => navigate(`/plans/${id}`) });
    }
  };
  return (
    <section className="card keep-card">
      <div className="card-title">Do this again?</div>
      <p className="small-print muted">{unnamed ? 'Save it with your workouts, with these exercises and sets.' : 'You added exercises. Save this version as a workout of its own.'}</p>
      <div className="inline-form">
        <input value={name} aria-label="Name for this workout" placeholder="Name, e.g. Travel day" onChange={(e) => setName(e.target.value)} />
        <button className="btn-secondary" onClick={() => void save()}>Save</button>
      </div>
      <ErrorText message={error} />
    </section>
  );
}

/** Right after Finish (W-31): what the workout came to, its records, and a place for a note. */
export function WorkoutDone({ sessionId, back }: { sessionId: string; back?: string }) {
  const data = useLiveQuery(async () => {
    const summary = await workoutSummary(db, sessionId);
    if (!summary) return null;
    const plan = summary.session.planId ? await db.plans.get(summary.session.planId) : undefined;
    return { ...summary, unit: await getUnit(db), unnamed: !!plan?.hidden && !plan.sourcePlanId };
  }, [sessionId]);
  if (data === undefined) return <div className="screen" />;
  if (data === null) {
    return (
      <div className="screen">
        <Header title="Workout" back={back ?? '/today'} />
        <p className="banner">This workout no longer exists.</p>
      </div>
    );
  }
  const { session, unit, records, previous, exercises } = data;
  const minutes = Math.round(data.ms / 60_000);
  const vol = (lb: number) => `${whole(toDisplay(lb, unit))} ${unit}`;
  const here = `/done/${sessionId}${back ? `?back=${encodeURIComponent(back)}` : ''}`;
  const n = data.workoutsThisWeek;
  const when = `${formatDate(session.date)}, ${timeLabel(session.time).toLowerCase()}`;
  return (
    <div className="screen">
      {back ? (
        <>
          <Header title={session.planName} back={back} />
          <p className="subtitle">{when}</p>
        </>
      ) : <LargeTitle context={when} title={session.planName} />}
      <StatStrip
        stats={[
          { value: minutes ? whole(minutes) : '–', caption: session.loggedLater ? 'minutes (estimate)' : minutes === 1 ? 'minute' : 'minutes' },
          { value: data.sets, caption: data.sets === 1 ? 'set' : 'sets' },
          { value: data.volumeLb ? whole(toDisplay(data.volumeLb, unit)) : '–', caption: `${unit} lifted` },
        ]}
      />
      <p className="done-compare">
        {/* More than last time is worth saying; less is given as plain numbers, since a shorter day is no failure. */}
        {previous &&
          (previous.volumeLb > 0 && data.volumeLb > previous.volumeLb
            ? `${vol(data.volumeLb - previous.volumeLb)} more than last time (${formatDate(previous.date)}).`
            : `Last time (${formatDate(previous.date)}): ${previous.sets} ${previous.sets === 1 ? 'set' : 'sets'}${previous.volumeLb > 0 ? `, ${vol(previous.volumeLb)}` : ''}.`)}{' '}
        {session.finishedAt !== null && `Workout ${n} ${session.loggedLater || back ? 'that' : 'this'} week.`}
      </p>

      {records.length > 0 && (
        <section className="progress-section">
          <h2 className="ui-section-label">New records</h2>
          {records.map((r) => (
            <ListRow
              key={`${r.exerciseId}:${r.record}`}
              title={r.name}
              caption={r.record === 'heaviest' ? 'Heaviest' : 'Est. 1-rep max'}
              value={<span className="pr-value">{recordWeight(r, unit)}</span>}
              onClick={() => navigate(`/exercises/${r.exerciseId}/history?back=${encodeURIComponent(here)}`)}
            />
          ))}
        </section>
      )}

      {exercises.length > 0 && (
        <section className="progress-section">
          <h2 className="ui-section-label">What you did</h2>
          {exercises.map(({ exercise, logs }) => {
            const text = foldSummary(exercise.name, exercise.kind, logs, unit);
            return <ListRow key={exercise.id} title={exercise.name} caption={text.startsWith(`${exercise.name}, `) ? text.slice(exercise.name.length + 2) : text} />;
          })}
        </section>
      )}

      {(data.unnamed || (session.extraEntries?.length ?? 0) > 0) && exercises.length > 0 && <KeepCard session={session} unnamed={data.unnamed} />}

      <WorkoutNote key={session.id} sessionId={session.id} value={session.journalNote} />
      <div className="done-actions">
        <MainAction icon="check" onClick={() => (back ? goBack(back) : navigate('/today', { replace: true }))}>Done</MainAction>
        <SecondaryButton onClick={() => navigate(`/log/${sessionId}?back=${encodeURIComponent(here)}`)}>Change something</SecondaryButton>
      </div>
    </div>
  );
}
