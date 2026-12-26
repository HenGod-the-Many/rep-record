import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addDays, formatDay, weekDates } from '../db/dates';
import { chartPoints, exerciseHistory, weeklyBest } from '../db/history';
import { mainLifts } from '../db/home';
import { getWeekStart } from '../db/schedule';
import { displayNumber, getUnit } from '../db/units';
import { navigate } from '../router';
import { Icon } from '../ui/icons';

export const LIFT_WEEKS = 12;
const W = 318;
const H = 132;

/** The exercise last looked at, so the one you follow is there next time. */
const LIFT_KEY = 'progressLift';

/**
 * How one exercise has gone (W-32): its best in each of the last 12 weeks, on
 * the dark card. Tap or drag across it to read a week. The exercises you do
 * most are above it.
 */
export function LiftCard({ today }: { today: string }) {
  const [at, setAt] = useState<number | null>(null);
  const data = useLiveQuery(async () => {
    const thisWeek = weekDates(today, await getWeekStart(db))[0];
    const weeks = Array.from({ length: LIFT_WEEKS }, (_, i) => addDays(thisWeek, (i - LIFT_WEEKS + 1) * 7));
    const lifts = await mainLifts(db, weeks[0], 8);
    const kept = (await db.settings.get(LIFT_KEY))?.value;
    const shown = lifts.find((l) => l.id === kept) ?? lifts[0];
    if (!shown) return null;
    const unit = await getUnit(db);
    const best = weeklyBest(chartPoints(await exerciseHistory(db, shown.id), shown.kind), weeks);
    const values = shown.kind === 'weight' ? best.map((v) => (v === null ? null : Number(displayNumber(v, unit)))) : best;
    return { lifts, shown, weeks, values, unit: shown.kind === 'weight' ? unit : shown.kind === 'timed' ? 'seconds' : 'reps' };
  }, [today]);

  if (data === undefined) return <div className="lift-card" aria-hidden="true" />;
  if (data === null) return <p className="banner">Log a workout and how your lifts are going shows up here.</p>;
  const { lifts, shown, weeks, values, unit } = data;
  const known = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => x.v !== null);
  const pick = (id: string) => {
    void db.settings.put({ key: LIFT_KEY, value: id });
    setAt(null);
  };

  const chips = (
    <div className="muscle-chips lift-chips" role="group" aria-label="Exercise to show">
      {lifts.map((l) => (
        <button key={l.id} className={l === shown ? 'on' : ''} aria-pressed={l === shown} onClick={() => pick(l.id)}>{l.name}</button>
      ))}
    </div>
  );
  const history = (
    <button className="ui-text-btn lift-more" onClick={() => navigate(`/exercises/${shown.id}/history?back=${encodeURIComponent('/body')}`)}>
      {shown.name} history <Icon name="chevron-right" size={18} strong />
    </button>
  );
  if (!known.length) {
    return (
      <>
        {chips}
        <div className="lift-card"><p className="lift-sub">Nothing in the last {LIFT_WEEKS} weeks.</p></div>
        {history}
      </>
    );
  }

  const here = known.find((k) => k.i === at) ?? known[known.length - 1];
  const lo = Math.min(...known.map((k) => k.v));
  const hi = Math.max(...known.map((k) => k.v));
  const x = (i: number) => (i + 0.5) * (W / LIFT_WEEKS);
  const y = (v: number) => (hi === lo ? H / 2 : 14 + (1 - (v - lo) / (hi - lo)) * (H - 28));
  const week = (i: number) => (i === LIFT_WEEKS - 1 ? 'This week' : `Week of ${formatDay(weeks[i])}`);
  const change = Math.round((known[known.length - 1].v - known[0].v) * 10) / 10;
  const nearest = (e: { currentTarget: SVGSVGElement; clientX: number }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setAt(known.reduce((a, b) => (Math.abs(x(b.i) - px) < Math.abs(x(a.i) - px) ? b : a)).i);
  };
  const step = (d: -1 | 1) => {
    const next = known[known.indexOf(here) + d];
    if (next) setAt(next.i);
  };

  return (
    <>
      {chips}
      <section className="lift-card" aria-label={`${shown.name}, the best of each week`}>
        <div className="lift-head">
          <div>
            <p className="lift-value">{here.v}<span> {unit}</span></p>
            <p className="lift-sub">{week(here.i)}</p>
          </div>
          {known.length > 1 && <p className="lift-change">{change > 0 ? `Up ${change} ${unit}` : change < 0 ? `Down ${-change} ${unit}` : 'No change'}</p>}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="slider"
          tabIndex={0}
          aria-label={`${shown.name}, week by week`}
          aria-valuemin={1}
          aria-valuemax={known.length}
          aria-valuenow={known.indexOf(here) + 1}
          aria-valuetext={`${week(here.i)}: ${here.v} ${unit}`}
          onPointerDown={nearest}
          onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons > 0) && nearest(e)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            step(e.key === 'ArrowLeft' ? -1 : 1);
          }}
        >
          <line className="lift-cursor" x1={x(here.i)} x2={x(here.i)} y1="0" y2={H} />
          {known.length > 1 && <polyline points={known.map((k) => `${x(k.i)},${y(k.v)}`).join(' ')} />}
          {/* A dot for each week you did it, unless that is every week. */}
          {known.length < LIFT_WEEKS && known.map((k) => <circle key={k.i} cx={x(k.i)} cy={y(k.v)} r="4" />)}
          <circle className="on" cx={x(here.i)} cy={y(here.v)} r="8" />
        </svg>
        <p className="lift-ends"><span>{formatDay(weeks[0])}</span><span>This week</span></p>
      </section>
      {history}
    </>
  );
}
