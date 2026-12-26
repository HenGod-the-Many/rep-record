import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatMetric, toShown, unitLabel } from '../db/body';
import { daysBetween, formatDate, formatDay } from '../db/dates';
import { liftForWeight, metricChange, waistToHeight, type Period } from '../db/progress';
import { toDisplay } from '../db/units';
import { currentPath, navigate } from '../router';
import { ListRow, MainAction, TextButton } from '../ui/components';
import { Thumb } from './Body';
import type { PageProps } from './Progress';
import { DarkCard, Trend } from './ProgressCharts';
import { moved, one } from './progressText';

/** Your weight first, the way to add to it, then everything else you measure (W-34). */
export function ProgressBody({ data, period, lines, trend, onWeigh }: PageProps & { onWeigh: () => void }) {
  const [at, setAt] = useState<number | null>(null);
  const { unit, today } = data;
  const w = (lb: number) => Number(one(toDisplay(lb, unit)));
  const last = data.weighIns[data.weighIns.length - 1];
  const ratio = waistToHeight(data, period);
  const lift = liftForWeight(lines, trend);
  // Height hardly changes, so it comes last.
  const others = data.metrics.filter((m) => m.id !== 'bodyweight').sort((a, b) => Number(a.id === 'height') - Number(b.id === 'height'));

  return (
    <>
      {trend ? (
        <DarkCard
          label="Your weight"
          value={w(at === null ? trend.nowLb : trend.points[at].averageLb)}
          unit={unit}
          sub={at === null ? about(trend.perWeekLb === null ? null : toDisplay(trend.perWeekLb, unit), unit) : `${formatDate(trend.points[at].date)}, weighed ${w(trend.points[at].lb)} ${unit}`}
          end={trend.points.length > 1 && moved(w(trend.startLb), w(at === null ? trend.nowLb : trend.points[at].averageLb), unit)}
        >
          <Trend
            key={period.id}
            list={trend.points.map((p) => ({ date: p.date, value: toDisplay(p.lb, unit), average: toDisplay(p.averageLb, unit) }))}
            from={period.from}
            to={today}
            at={at}
            onAt={setAt}
            label="Your weight over time"
            text={(i) => `${formatDate(trend.points[i].date)}: weighed ${w(trend.points[i].lb)} ${unit}, average ${w(trend.points[i].averageLb)} ${unit}`}
          />
        </DarkCard>
      ) : (
        <p className="banner">{last ? `You last weighed in on ${formatDate(last.date)}, at ${w(last.lb)} ${unit}.` : 'Weigh in now and then, and your weight shows here.'}</p>
      )}
      <div className="page-action"><MainAction onClick={onWeigh}>Weigh in</MainAction></div>

      <div className="body-rows">
        {data.weighIns.length > 0 && <ListRow title="Every weigh-in" end={`${data.weighIns.length}, last ${formatDay(last.date)}`} onClick={() => navigate('/body/bodyweight')} />}
        {others.map((m) => {
          const c = metricChange(data, period, m.id);
          const to = () => navigate(`/body/${m.id}`);
          if (!c) return <ListRow key={m.id} title={m.name} end="Add it" onClick={to} />;
          const diff = c.was === null || m.id === 'height' ? null : Math.round((toShown(m.kind, c.now, unit) - toShown(m.kind, c.was, unit)) * 10) / 10;
          return (
            <ListRow
              key={m.id}
              title={m.name}
              caption={formatDay(c.date)}
              value={<Pair now={formatMetric(m, c.now, unit)} was={diff === null ? undefined : diff === 0 ? 'no change' : `${Math.abs(diff)} ${unitLabel(m, unit)} ${diff < 0 ? 'less' : 'more'}`} />}
              onClick={to}
            />
          );
        })}
        {ratio && (
          <ListRow title="Waist to height" caption="Healthy is under 0.5" value={<Pair now={ratio.now.toFixed(2)} was={ratio.was === null || ratio.was.toFixed(2) === ratio.now.toFixed(2) ? undefined : `was ${ratio.was.toFixed(2)}`} />} onClick={() => navigate('/body/waist')} />
        )}
        {lift && (
          <ListRow
            title={`${lift.line.name} for your weight`}
            caption="Best for one rep, divided by what you weigh"
            value={<Pair now={`${lift.now.toFixed(2)} ×`} was={lift.was === null || lift.was.toFixed(2) === lift.now.toFixed(2) ? undefined : `was ${lift.was.toFixed(2)}`} />}
            onClick={() => navigate(`/exercises/${lift.line.id}/history?back=${encodeURIComponent(currentPath())}`)}
          />
        )}
      </div>
      {data.photosOn && <Photos photos={data.photos} period={period} />}
      <div className="row-links"><TextButton onClick={() => navigate(`/settings/body?back=${encodeURIComponent(currentPath())}`)}>Choose measurements</TextButton></div>
    </>
  );
}

const about = (perWeek: number | null, unit: string) => {
  const n = perWeek === null ? 0 : Math.round(Math.abs(perWeek) * 10) / 10;
  return perWeek === null ? '7-day average' : n === 0 ? '7-day average, holding steady' : `7-day average, ${perWeek < 0 ? 'down' : 'up'} ${n} ${unit} a week`;
};

const Pair = ({ now, was }: { now: string; was?: string }) => <span className="value-pair"><b>{now}</b>{was && <small>{was}</small>}</span>;

/** The first photo of the period beside the newest. */
function Photos({ photos, period }: { photos: { id: string; date: string }[]; period: Period }) {
  const open = () => navigate('/body/photos');
  const newest = photos[photos.length - 1];
  const first = photos.find((p) => p.date >= period.from) ?? photos[0];
  const pair = !newest ? [] : first.id === newest.id ? [newest] : [first, newest];
  const key = pair.map((p) => p.id).join(' ');
  const shown = useLiveQuery(async () => (await db.photos.bulkGet(key ? key.split(' ') : [])).filter((p) => !!p), [key]);
  if (!newest) return <ListRow title="Progress photos" end="Add one" onClick={open} />;
  return (
    <section className="progress-section">
      <div className="section-head">
        <h2 className="ui-section-label">Photos</h2>
        {pair.length > 1 && <span className="section-note">{daysBetween(first.date, newest.date)} days apart</span>}
      </div>
      <div className="photo-pair">
        {shown?.map((p) => (
          <figure key={p.id}>
            <Thumb blob={p.image} label={`Photos, ${formatDate(p.date)}`} onOpen={open} />
            <figcaption>{formatDay(p.date)}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
