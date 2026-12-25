import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addDays, formatDate, timeLabel } from '../db/dates';
import { findSession, startOrResume } from '../db/logging';
import { startNow } from '../db/startNow';
import { getEntries } from '../db/plans';
import { aboutMinutes } from '../db/averages';
import { planPredictions } from '../db/predictions';
import { resolveDate } from '../db/schedule';
import { entryOn, parseShown, saveEntry } from '../db/body';
import { navigate } from '../router';
import { HeroCard, IconButton, LargeTitle, ListRow, MainAction, SecondaryButton, TextButton } from '../ui/components';
import { attempt, ErrorText } from './common';
import { BackupReminder } from './DayView';
import { StartSheet } from './StartSheet';
import { dismissToast } from '../ui/overlays';
import { DayNoteSection } from './Journal';
import { DayMarkCard, KIND_NAME, MarkChooser, useDayKind } from './DayMark';
import { UndoBar } from './pickers';
import { bodyweightText, TrendTiles, useWeekNumbers, WeekStrip, type WeekTarget } from './WeekNumbers';

/**
 * Home (W-20, R-16.4): today's workout with Start, this week's numbers, trends,
 * the day note and the backup reminder. Settings sit behind the gear. Changes
 * to today (add, replace, move, clear) are on today's day screen ("Edit today").
 * Tapping a number or trend opens its detail in Progress.
 */
export function Home({ today }: { today: string }) {
  const data = useLiveQuery(async () => {
    const day = await resolveDate(db, today);
    const workouts = await Promise.all(
      day.workouts.map(async (w) => {
        const plannedTimes = day.workouts.filter((x) => x.planId === w.planId).map((x) => x.time);
        const session = await findSession(db, { date: today, planId: w.planId, time: w.time, plannedTimes });
        return {
          ...w,
          plannedTimes,
          session,
          setCount: session ? await db.setLogs.where('sessionId').equals(session.id).count() : 0,
          plan: await db.plans.get(w.planId),
          exerciseCount: (await getEntries(db, w.planId)).length,
        };
      }),
    );
    // Nothing on the calendar from here on: offer a program (W-31).
    const programAhead = (await db.schedules.toArray()).some((s) => addDays(s.startDate, s.lengthDays) > today);
    return { day, workouts, programAhead, predictions: await planPredictions(db, today) };
  }, [today]);
  const week = useWeekNumbers(today);
  const [error, setError] = useState<string | null>(null);
  const [addingWeight, setAddingWeight] = useState(false);
  const [weightText, setWeightText] = useState('');
  const [choosing, setChoosing] = useState(false);
  const [starting, setStarting] = useState(false);
  const kind = useDayKind(today);

  const gear = <IconButton icon="gear" label="Settings" onClick={() => navigate('/settings')} />;
  const title = <LargeTitle context={formatDate(today)} title="Today" action={gear} />;
  if (!data || !week || kind === undefined) return <div className="screen">{title}</div>;
  const { day, workouts, programAhead, predictions } = data;
  const { unit } = week;
  const editToday = () => navigate(`/day/${today}?back=${encodeURIComponent('/today')}`);
  const toProgress = (t: WeekTarget) => navigate(`/body?focus=${t}`);

  // A day marked sick or resting offers no workout to start (W-30, R-20.2); started ones still show below.
  const next = kind ? undefined : workouts.find((w) => !(w.session && w.session.finishedAt !== null));
  const others = workouts.filter((w) => w !== next && (!kind || w.session));

  const start = async (w: (typeof workouts)[number]) => {
    if (w.session) return navigate(`/log/${w.session.id}`);
    let id = '';
    if (await attempt(async () => { id = await startOrResume(db, { date: today, planId: w.planId, time: w.time, plannedTimes: w.plannedTimes, today }); }, setError)) {
      dismissToast();
      navigate(`/log/${id}`);
    }
  };
  /** A saved workout, or an empty one, put on today and started (W-31). */
  const startAny = async (planId: string | null) => {
    setStarting(false);
    let id = '';
    if (await attempt(async () => { id = await startNow(db, today, planId); }, setError)) {
      dismissToast();
      navigate(`/log/${id}`);
    }
  };

  // Opens straight from the tap (no waiting), so iPhone shows the keyboard for the focused box.
  const openWeight = () => {
    const e = week.bodyweight?.date === today ? week.bodyweight : null;
    setWeightText(e ? bodyweightText(e.value, unit) : '');
    setAddingWeight(true);
  };
  const saveWeight = async () => {
    const current = (await entryOn(db, 'bodyweight', today))?.value ?? null;
    const ok = await attempt(() => saveEntry(db, 'bodyweight', today, parseShown('weight', weightText, unit, current)), setError);
    if (ok) setAddingWeight(false);
  };

  return (
    <div className="screen">
      {title}
      <BackupReminder />
      <UndoBar />

      {kind ? (
        <HeroCard context="Not training today" name={KIND_NAME[kind]} facts={workouts.length ? `${workouts.length} planned ${workouts.length === 1 ? 'workout' : 'workouts'} skipped` : undefined} />
      ) : next ? (
        <HeroCard
          context={`${timeLabel(next.time)}${workouts.length > 1 ? ` · ${workouts.indexOf(next) + 1} of ${workouts.length}` : ''}`}
          name={next.plan?.name ?? 'Deleted workout'}
          facts={[
            next.session ? `${next.setCount} ${next.setCount === 1 ? 'set' : 'sets'} logged` : `${next.exerciseCount} ${next.exerciseCount === 1 ? 'exercise' : 'exercises'}`,
            predictions.has(next.planId) ? aboutMinutes(predictions.get(next.planId)!) : null,
          ].filter(Boolean).join(' · ')}
        >
          <MainAction onClick={() => start(next)} disabled={!next.plan}>
            {next.session ? 'Resume workout' : 'Start workout'}
          </MainAction>
        </HeroCard>
      ) : (
        <HeroCard
          context={workouts.length ? 'All done today' : day.scheduled || day.overridden ? 'Rest day' : 'Nothing planned'}
          name={workouts.length ? 'Nice work' : day.scheduled || day.overridden ? 'Rest' : 'Free day'}
          facts={workouts.length ? `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'} finished` : day.scheduled || day.overridden ? 'Nothing planned today.' : 'Start a workout whenever you like.'}
        >
          {/* The main thing to do on an empty day; an offer, not a push, on a rest day or once you are done. */}
          {day.scheduled || day.overridden || workouts.length ? (
            <button className="ui-hero-quiet" onClick={() => setStarting(true)}>{workouts.length ? 'Start another workout' : 'Start a workout anyway'}</button>
          ) : (
            <MainAction onClick={() => setStarting(true)}>Start a workout</MainAction>
          )}
        </HeroCard>
      )}
      {others.length > 0 && (
        <div className="home-others">
          {others.map((w, i) => (
            <ListRow
              key={`${w.planId}-${i}`}
              title={w.plan?.name ?? 'Deleted workout'}
              caption={w.session?.finishedAt ? `Done · ${w.setCount} ${w.setCount === 1 ? 'set' : 'sets'}` : timeLabel(w.time)}
              onClick={w.session ? () => navigate(`/log/${w.session!.id}`) : editToday}
            />
          ))}
        </div>
      )}
      {!programAhead && !kind && (
        <div className="home-program">
          <ListRow title="Follow a program" caption="Pick one, and it plans your days for you" onClick={() => navigate('/splits')} />
        </div>
      )}
      {starting && <StartSheet onPick={(id) => void startAny(id)} onClose={() => setStarting(false)} />}
      {kind && <DayMarkCard date={today} kind={kind} />}
      {choosing && !kind && <MarkChooser date={today} onDone={() => setChoosing(false)} />}
      <div className="home-edit">
        <SecondaryButton icon="calendar" onClick={editToday}>Edit today</SecondaryButton>
        {!kind && !choosing && <TextButton onClick={() => setChoosing(true)}>Not training today</TextButton>}
      </div>
      <ErrorText message={error} />

      <WeekStrip d={week} onPick={toProgress} />

      <h2 className="ui-section-label">Trends</h2>
      <TrendTiles d={week} today={today} onBodyweight={openWeight} onTrend={() => toProgress('trends')} />

      {addingWeight && (
        <div className="card home-weight">
          <label className="field">
            <span>Bodyweight today ({unit})</span>
            <input inputMode="decimal" autoFocus value={weightText} onChange={(e) => setWeightText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveWeight()} />
          </label>
          <div className="button-row two">
            <button className="btn-secondary" onClick={saveWeight}>Save</button>
            <TextButton onClick={() => setAddingWeight(false)}>Cancel</TextButton>
          </div>
        </div>
      )}

      <DayNoteSection date={today} />
    </div>
  );
}
