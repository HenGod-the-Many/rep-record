import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type ExerciseKind } from '../db/db';
import { addDays, formatDate, timeLabel, todayLocal } from '../db/dates';
import { chartPoints, exerciseHistory, records, type ChartPoint, type Mark } from '../db/history';
import { displayNumber, formatWeight, getUnit, toDisplay, type Unit } from '../db/units';
import { Header } from './common';
import { navigate } from '../router';
import { LineChart, type Point } from './LineChart';
import { partsText } from './useSets';
import { caloriesFor, formatDistance, formatDuration, paceOrSpeed } from '../db/activities';
import type { SetLog } from '../db/db';
import { aboutMinutes, exerciseAverageMs } from '../db/averages';
import { adviceDetail, forecastLine, progressionFor } from '../db/progression';
import { libraryEntry } from '../db/exerciseData';
import { AboutExercise, LibraryExerciseScreen } from './Exercises';
import { currentPath } from '../router';

/** Typed calories, or the estimate marked as such. Nothing when there is no bodyweight yet. */
function ActivityCalories({ log, exerciseId, date }: { log: SetLog; exerciseId: string; date: string }) {
  const c = useLiveQuery(async () => {
    const ex = await db.exercises.get(exerciseId);
    return ex ? caloriesFor(db, log, ex, date) : null;
  }, [log, exerciseId, date]);
  if (!c || c.kcal === null) return null;
  return <span className="muted">{c.estimated ? `≈ ${c.kcal} kcal (estimate)` : `${c.kcal} kcal`}</span>;
}


const SERIES: Record<ExerciseKind, { label: string; weight: boolean; unit: string }[]> = {
  weight: [
    { label: 'Heaviest', weight: true, unit: '' },
    { label: 'Est. 1-rep max', weight: true, unit: '' },
  ],
  bodyweight: [{ label: 'Most reps', weight: false, unit: '' }],
  timed: [{ label: 'Longest hold', weight: false, unit: 's' }],
  activity: [{ label: 'Duration', weight: false, unit: 'min' }],
};

/** Chart points in the unit shown: weights converted to kg when that is the setting. */
function shownPoints(points: ChartPoint[], kind: ExerciseKind, unit: Unit): Point[] {
  const w = SERIES[kind][0].weight;
  // The second line of a weight exercise is the 1-rep max estimate: whole numbers.
  return points.map((p) => ({ date: p.date, values: p.values.map((v, i) => (v === null || !w ? v : i === 1 ? Math.round(toDisplay(v, unit)) : Number(displayNumber(v, unit)))) }));
}

function MarkLine({ label, mark, text }: { label: string; mark: Mark | null; text: (m: Mark) => string }) {
  return (
    <div className="record">
      <span className="muted">{label}</span>
      <strong>{mark ? text(mark) : '—'}</strong>
      {mark && <span className="muted small-print">{mark.date ? formatDate(mark.date) : ''}</span>}
    </div>
  );
}

/** An exercise's whole history (W-08): records, chart, and every set by workout. */
export function History({ exerciseId, back }: { exerciseId: string; back: string }) {
  const data = useLiveQuery(async () => {
    const exercise = await db.exercises.get(exerciseId);
    if (!exercise) return null;
    const unit = await getUnit(db);
    // W-21: advice and the 1-rep max forecast, worked out here from the phone's own data (R-06.8).
    const progression = exercise.kind === 'weight' ? await progressionFor(db, exerciseId, { today: todayLocal(), unit }) : null;
    return { exercise, history: await exerciseHistory(db, exerciseId), unit, averageMs: await exerciseAverageMs(db, exerciseId, todayLocal()), progression };
  }, [exerciseId]);
  const [all, setAll] = useState(false);
  const summary = useMemo(
    () => (data ? { r: records(data.history, data.exercise.kind), points: chartPoints(data.history, data.exercise.kind) } : null),
    [data],
  );

  if (data === undefined) return <div className="screen"><Header title="History" back={back} /></div>;
  if (data === null) {
    // From the library, and not one of yours yet.
    const entry = libraryEntry({ id: exerciseId });
    if (entry) return <LibraryExerciseScreen entry={entry} back={back} />;
    return (
      <div className="screen">
        <Header title="History" back={back} />
        <p className="muted">This exercise no longer exists.</p>
      </div>
    );
  }
  const { exercise, history, unit, averageMs, progression } = data;
  const kind = exercise.kind;
  const { r, points } = summary!;
  const from = addDays(todayLocal(), -91);
  const shown = all ? points : points.filter((p) => p.date >= from);
  const wt = (lb: number) => formatWeight(lb, unit);
  // An estimate to a hundredth of a pound says more than it knows.
  const about = (lb: number) => `${Math.round(toDisplay(lb, unit))} ${unit}`;

  return (
    <div className="screen">
      <Header title={exercise.name} back={back} action={<button className="btn-secondary small-btn" onClick={() => navigate(`/exercises/${exerciseId}?back=${encodeURIComponent(`/exercises/${exerciseId}/history?back=${encodeURIComponent(back)}`)}`)}>Edit</button>} />
      {history.length === 0 ? (
        <>
          <p className="banner">No sets logged yet.</p>
          <AboutExercise entry={libraryEntry(exercise)} back={currentPath()} />
        </>
      ) : (
        <>
          {progression && (
            <section className="card next-time" aria-label="Next time">
              <div className="card-title">Next time</div>
              {progression.advice && (
                <p className={`progress-hint${progression.advice.kind === 'reset' ? ' reset' : progression.advice.kind === 'hold' ? '' : ' ready'}`}>{adviceDetail(progression.advice, unit)}</p>
              )}
              <p className="small-print muted">{forecastLine(progression.forecast, unit)}</p>
            </section>
          )}
          <section className="card records" aria-label="Records">
            {kind === 'weight' && (
              <>
                <MarkLine label="Heaviest" mark={r.heaviest} text={(m) => `${wt(m.value)} × ${m.reps}`} />
                <MarkLine label="Best est. 1-rep max" mark={r.bestE1rm} text={(m) => `${about(m.value)} (${wt(m.weightLb!)} × ${m.reps})`} />
              </>
            )}
            {kind === 'bodyweight' && (
              <>
                <MarkLine label="Most reps in a set" mark={r.mostReps} text={(m) => `${m.value} reps`} />
                {r.heaviest && <MarkLine label="Heaviest added" mark={r.heaviest} text={(m) => `+${wt(m.value)} × ${m.reps}`} />}
              </>
            )}
            {kind === 'timed' && <MarkLine label="Longest hold" mark={r.longest} text={(m) => `${m.value} s`} />}
            {averageMs !== null && (
              <div className="record">
                <span className="muted">Average time</span>
                <strong>{aboutMinutes(averageMs)}</strong>
                <span className="muted small-print">last 5 workouts</span>
              </div>
            )}
            {kind === 'activity' && (
              <>
                {exercise.hasDistance && <MarkLine label="Longest distance" mark={r.longestDistance} text={(m) => formatDistance(m.value, unit)} />}
                <MarkLine label="Longest duration" mark={r.longest} text={(m) => formatDuration(m.value)} />
              </>
            )}
          </section>

          {points.length > 0 && (
            <section className="card">
              <div className="chart-head">
                <span className="card-title">Progress</span>
                <div className="segmented two small">
                  <button className={!all ? 'active' : ''} aria-pressed={!all} onClick={() => setAll(false)}>
                    3 months
                  </button>
                  <button className={all ? 'active' : ''} aria-pressed={all} onClick={() => setAll(true)}>
                    All
                  </button>
                </div>
              </div>
              {shown.length ? (
                <LineChart
                  points={shownPoints(shown, kind, unit)}
                  series={SERIES[kind].map((x) => ({ label: x.label, style: 'both' as const }))}
                  unitLabel={SERIES[kind][0].weight ? unit : SERIES[kind][0].unit}
                />
              ) : (
                <p className="small-print muted">Nothing logged in the last 3 months. Tap All to see everything.</p>
              )}
            </section>
          )}

          <AboutExercise entry={libraryEntry(exercise)} back={currentPath()} />

          {history.map(({ session, sets }) => (
            <section key={session.id} className="card history-session">
              <div className="card-title">
                {session.date ? formatDate(session.date) : 'Unknown date'}
                <span className="row-sub">
                  {session.planName}
                  {session.time ? `, ${timeLabel(session.time)}` : ''}
                </span>
              </div>
              <ol className="history-sets">
                {sets.map((s) => (
                  kind === 'activity' ? (
                    <li key={s.id} className="activity-line">
                      <span>{formatDuration(s.parts[0]?.seconds ?? 0)}</span>
                      {s.distanceMi ? <span>{formatDistance(s.distanceMi, unit)}</span> : null}
                      {s.distanceMi ? <span className="muted">{paceOrSpeed(exercise.name, s.parts[0]?.seconds ?? 0, s.distanceMi, unit)}</span> : null}
                      {s.difficulty !== null && <span className="muted">effort {s.difficulty}/10</span>}
                      {s.avgHr ? <span className="muted">{s.avgHr} bpm</span> : null}
                      <ActivityCalories log={s} exerciseId={exercise.id} date={session.date} />
                    </li>
                  ) : (
                  <li key={s.id}>
                    <span className="muted">Set {s.setNumber}</span> {partsText(s.parts, kind, unit)}
                    {s.difficulty !== null && <span className="muted">, {s.difficulty}/10</span>}
                    {s.toFailure && <span className="muted">, to failure</span>}
                  </li>
                  )
                ))}
              </ol>
              {session.journalNote && <p className="small-print muted">{session.journalNote}</p>}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
