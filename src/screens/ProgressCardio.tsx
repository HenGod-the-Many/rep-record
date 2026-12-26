import { useState, type ReactNode } from 'react';
import { db } from '../db/db';
import { distanceUnit, formatDistance, formatDuration, toShownDistance } from '../db/activities';
import { balanceLine } from '../db/balance';
import { cardioInDepth, cardioKinds, GOAL_KEY, GOALS, lastSeven, minutesByBucket, totals, type CardioInDepth } from '../db/progress';
import type { Unit } from '../db/units';
import { currentPath, navigate } from '../router';
import { ListRow, TextButton } from '../ui/components';
import { Sheet } from '../ui/overlays';
import type { PageProps } from './Progress';
import { bucketName, Columns, DarkCard, Spark, StackedMinutes } from './ProgressCharts';
import { one, paceText, times } from './progressText';

/** Minutes against your goal, how fast and how far, each kind, and cardio beside strength (W-34). */
export function ProgressCardio({ data, period }: PageProps) {
  const [at, setAt] = useState<number | null>(null);
  const [goal, setGoal] = useState(false);
  const seven = totals(data, lastSeven(data.today)).cardioMin;
  const weeks = minutesByBucket(data, period);
  const kinds = cardioKinds(data, period);
  const depth = cardioInDepth(data, period);
  const left = data.goalMin - seven;
  const read = at === null ? null : period.buckets[at];
  const all = totals(data, period);
  const ever = totals(data, { from: '0000-01-01', to: data.today });

  return (
    <>
      <DarkCard
        label="Cardio minutes"
        value={read ? weeks[at!].cardioMin : seven}
        unit="min"
        sub={read ? `${read.weeks > 1 ? 'a week, ' : ''}${bucketName(read)}` : `of ${data.goalMin} in the last 7 days`}
        end={read ? undefined : left > 0 ? `${left} to go` : 'Goal reached'}
      >
        <Columns key={period.id} values={weeks.map((w) => w.cardioMin)} goal={data.goalMin} at={at} onAt={setAt} from={period.from} label="Cardio minutes over time" text={(i) => `${bucketName(period.buckets[i])}: ${weeks[i].cardioMin} min`} />
      </DarkCard>
      {depth && <InDepth depth={depth} unit={data.unit} />}

      <section className="progress-section">
        <h2 className="ui-section-label">What you did</h2>
        {!kinds.length && <p className="ui-caption">No runs, rides or walks in this time. Add one with the + below.</p>}
        {kinds.map((k) => (
          <ListRow
            key={k.exerciseId}
            title={k.name}
            caption={[times(k.times), k.distanceMi ? formatDistance(Math.round(k.distanceMi * 10) / 10, data.unit) : null].filter(Boolean).join(', ')}
            value={formatDuration(k.seconds)}
            onClick={() => navigate(`/exercises/${k.exerciseId}/history?back=${encodeURIComponent(currentPath())}`)}
          />
        ))}
        <div className="row-links"><TextButton onClick={() => setGoal(true)}>Change your goal</TextButton></div>
      </section>

      <section id="progress-balance" className="progress-section" aria-label="Balance">
        <h2 className="ui-section-label">Strength and cardio</h2>
        {ever.strengthMin + ever.cardioMin === 0 ? <p className="ui-caption">No workouts yet.</p> : (
          <>
            <p className="balance-week">{balanceLine(all)}</p>
            <StackedMinutes list={weeks} buckets={period.buckets} />
            {period.id !== 'all' && <p className="ui-caption">Since you started: {balanceLine(ever)}</p>}
          </>
        )}
      </section>
      {goal && <GoalSheet now={data.goalMin} onClose={() => setGoal(false)} />}
    </>
  );
}

/** First and last of the ones that are there. */
const ends = (v: (number | null)[]) => {
  const known = v.filter((x): x is number => x !== null);
  return known.length ? { first: known[0], last: known[known.length - 1], n: known.length } : null;
};

function InDepth({ depth: d, unit }: { depth: CardioInDepth; unit: Unit }) {
  const pace = ends(d.speed);
  const far = ends(d.longest);
  const heart = ends(d.heart);
  const name = d.name.toLowerCase();
  const u = distanceUnit(unit);
  const onFoot = pace && paceText(d.name, pace.last, unit).unit.startsWith('a ');
  return (
    <div className="half-cards">
      {pace && (
        <Half title={`${d.easy ? `Easy ${name}` : d.name} ${onFoot ? 'pace' : 'speed'}`} {...paceText(d.name, pace.last, unit)} was={pace.n > 1 ? paceText(d.name, pace.first, unit).value : null}>
          {/* Faster is up, for a pace too. */}
          <Spark values={d.speed} height={50} />
        </Half>
      )}
      {far && (
        <Half title={`Longest ${name}`} value={one(toShownDistance(far.last, unit))} unit={u} was={far.n > 1 ? `${one(toShownDistance(far.first, unit))} ${u}` : null}>
          <Spark values={d.longest} height={50} />
        </Half>
      )}
      {heart && (
        <Half wide title={`Heart rate, ${d.easy ? `easy ${name}s` : `${name}s`}`} value={String(Math.round(heart.last))} unit="beats a minute" was={heart.n > 1 ? `${Math.round(heart.first)}. Lower at the same pace is fitter` : null}>
          <Spark values={d.heart} height={50} width={318} />
        </Half>
      )}
    </div>
  );
}

function Half({ title, value, unit, was, wide, children }: { title: string; value: string; unit: string; was: string | null; wide?: boolean; children: ReactNode }) {
  return (
    <section className={wide ? 'half-card wide' : 'half-card'} aria-label={title}>
      <h3>{title}</h3>
      <p className="tile-value">{value} <span>{unit}</span></p>
      <p className="tile-sub">{was ? `was ${was}` : 'the first in this time'}</p>
      {children}
    </section>
  );
}

function GoalSheet({ now, onClose }: { now: number; onClose: () => void }) {
  const pick = (value: number) => {
    void db.settings.put({ key: GOAL_KEY, value });
    onClose();
  };
  return (
    <Sheet title="Cardio goal" sub="Minutes in 7 days. For health, 150 to 300 at an easy to medium pace is the usual advice." scroll onClose={onClose}>
      {GOALS.map((g) => <ListRow key={g} title={`${g} minutes`} end={g === now ? 'now' : undefined} onClick={() => pick(g)} />)}
      <div className="ui-sheet-actions"><button className="btn-secondary" onClick={onClose}>Cancel</button></div>
    </Sheet>
  );
}
