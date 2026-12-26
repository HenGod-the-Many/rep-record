import { useState } from 'react';
import { formatDay } from '../db/dates';
import { against, feltOf, loadOf, restAndCare } from '../db/progress';
import { navigate } from '../router';
import { ListRow, MainAction } from '../ui/components';
import { Sheet } from '../ui/overlays';
import { DayNoteFields, RATING_NAME } from './Journal';
import type { PageProps } from './Progress';
import { bucketName, Columns, Spark } from './ProgressCharts';
import { besideUsual, one, ratingRange, whole } from './progressText';

/** How you slept and felt, how much you trained, and the rest you took, each against your usual (W-34). */
export function ProgressRecovery({ data, period }: PageProps) {
  const [at, setAt] = useState<number | null>(null);
  const [rating, setRating] = useState(false);
  const felt = feltOf(data, period);
  const load = loadOf(data, period);
  const care = restAndCare(data, period);
  const any = felt.some((f) => f.now !== null || f.values.some((v) => v !== null));
  const usual = felt.some((f) => f.usual);
  const inTime = period.id === 'all' ? 'In all' : `In ${period.label}`;

  return (
    <>
      <section className="dark-card" aria-label="How you felt">
        <div className="dark-title">
          <h2>How you felt</h2>
          {usual && <span className="band-key">your usual</span>}
        </div>
        {any ? (
          <>
            {felt.map((f) => (
              <div key={f.rating} className="felt-row" role="img" aria-label={`${RATING_NAME[f.rating]}, ${f.now === null ? 'not rated in the last 7 days' : `${one(f.now)} of 5 in the last 7 days${f.usual ? `, ${against(f.now, f.usual) === 'in' ? 'as usual' : `${against(f.now, f.usual)} your usual`}` : ''}`}`}>
                <div>
                  <p className="felt-name">{RATING_NAME[f.rating]}</p>
                  <p className="felt-value">{f.now === null ? <span>not lately</span> : <>{one(f.now)}<span> of 5</span></>}</p>
                </div>
                <Spark values={f.values} usual={f.usual} {...ratingRange(f)} width={222} height={54} />
              </div>
            ))}
            <p className="dark-ends felt-ends"><span>{formatDay(period.from)}</span><span>Now</span></p>
          </>
        ) : <p className="dark-sub">Say how you slept and feel, now and then, and it shows here beside your training.</p>}
      </section>

      <div className="page-action"><MainAction onClick={() => setRating(true)}>How do you feel today?</MainAction></div>

      <section className="dark-card" aria-label="Training load">
        <div className="dark-title">
          <h2>Training load</h2>
          <span>Minutes × how hard</span>
        </div>
        {load.rated ? (
          <>
            <p className="load-value"><b>{whole(at === null ? load.now : load.values[at])}</b> {at === null ? (load.usual ? besideUsual(load.now, load.usual, (n) => whole(Math.round(n / 50) * 50)) : 'in the last 7 days') : `${period.buckets[at].weeks > 1 ? 'a week, ' : ''}${bucketName(period.buckets[at])}`}</p>
            <Columns key={period.id} values={load.values} usual={load.usual} at={at} onAt={setAt} from={period.from} label="Training load over time" text={(i) => `${bucketName(period.buckets[i])}: ${whole(load.values[i])}`} />
          </>
        ) : <p className="dark-sub">Say how hard your sets and runs were, and how much you ask of yourself shows here.</p>}
      </section>

      <section className="progress-section">
        <h2 className="ui-section-label">Rest and care</h2>
        <ListRow quiet title="Rest days, last 7 days" value={care.restDays} onClick={() => navigate('/calendar')} />
        <ListRow quiet title={`Sick days, ${inTime.toLowerCase()}`} value={care.sickDays} onClick={() => navigate('/calendar')} />
        {care.warmups.of > 0 && <ListRow quiet title="Warm-ups done" caption={inTime} value={`${care.warmups.done} of ${care.warmups.of}`} />}
        {care.cooldowns.of > 0 && <ListRow quiet title="Cool-downs done" caption={inTime} value={`${care.cooldowns.done} of ${care.cooldowns.of}`} />}
        <ListRow title="Stretching sessions" caption="Hips, back, shoulders, whole body" onClick={() => navigate('/warmups')} />
      </section>
      {rating && (
        <Sheet title="How do you feel today?" scroll onClose={() => setRating(false)}>
          <DayNoteFields date={data.today} />
          <div className="ui-sheet-actions"><button className="btn-primary" onClick={() => setRating(false)}>Done</button></div>
        </Sheet>
      )}
    </>
  );
}
