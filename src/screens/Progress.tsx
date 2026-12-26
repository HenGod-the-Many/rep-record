import { useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate } from '../db/dates';
import { weekStreak } from '../db/home';
import {
  against, averagePct, feltOf, getRange, graphed, lastSeven, lastSevenPlan, liftLine, liftsShown, loadOf, loadProgress, minutesByBucket, pctOf, periodOf, RANGE_KEY, RANGES, totals, weightTrend, worthKnowing,
  type Against, type Felt, type LiftLine, type Load, type Period, type ProgressData, type RangeId, type WeightTrend, type Worth,
} from '../db/progress';
import { toDisplay } from '../db/units';
import { recordWeight } from '../format';
import { arrivedBy, currentPath, navigate } from '../router';
import { useToday } from '../useToday';
import { LargeTitle, ListRow, SegmentedSwitch, TextButton } from '../ui/components';
import { Icon } from '../ui/icons';
import { RATING_NAME } from './Journal';
import { ProgressBody } from './ProgressBody';
import { ProgressCardio } from './ProgressCardio';
import { pctText, SmallColumns, Spark } from './ProgressCharts';
import { ProgressNumbers } from './ProgressNumbers';
import { ProgressRecovery } from './ProgressRecovery';
import { ProgressStrength } from './ProgressStrength';
import { PAGES, pagePath, rememberPage, type ProgressPage } from './progressPages';
import { lately, moved, one, ratingRange, whole } from './progressText';
import { WeightSheet } from './WeightSheet';

/** Home's numbers open the page that has them (R-16.4). */
const FOCUS: Record<string, ProgressPage> = { records: 'strength', workouts: 'all', trends: 'all' };

export interface PageProps {
  data: ProgressData;
  period: Period;
  lines: LiftLine[];
  trend: WeightTrend | null;
}

interface Loaded { data: ProgressData; plan: Awaited<ReturnType<typeof lastSevenPlan>>; streak: number }

/** What was read last time, to show at once while it is read again: with years of sets that takes a moment. */
let lastLoaded: Loaded | undefined;

/**
 * Progress (W-34): everything on one screen, with a page behind each tile. One
 * choice of time for all of it; tap or swipe from page to page.
 */
export function Progress({ query }: { query: URLSearchParams }) {
  const today = useToday();
  const focus = query.get('focus');
  const page = PAGES.find((p) => p.value === query.get('p'))?.value ?? FOCUS[focus ?? ''] ?? 'all';
  const range = useLiveQuery(() => getRange(db), []);
  const loaded = useLiveQuery(async (): Promise<Loaded> => {
    const data = await loadProgress(db, today);
    const [plan, streak] = await Promise.all([lastSevenPlan(db, data), weekStreak(db, today)]);
    return { data, plan, streak };
  }, [today], lastLoaded?.data.today === today ? lastLoaded : undefined);
  useEffect(() => {
    lastLoaded = loaded;
  }, [loaded]);
  const data = loaded?.data;
  const [weighing, setWeighing] = useState(false);
  useEffect(() => {
    rememberPage(page);
  }, [page]);

  const shown = useMemo(() => {
    if (!data || !range) return null;
    const period = periodOf(range, today, data.first);
    return { data, period, lines: liftsShown(data).map((id) => liftLine(data, period, id)), trend: weightTrend(data, period) };
  }, [data, range, today]);

  const ready = !!shown;
  useEffect(() => {
    // Coming back reopens Progress where it was left instead.
    if (ready && focus && arrivedBy() === 'new') document.getElementById(`progress-${focus}`)?.scrollIntoView({ block: 'start' });
  }, [ready, focus]);

  // Which side the next page comes in from.
  const came = useRef<'left' | 'right' | null>(null);
  const go = (p: ProgressPage) => {
    if (p === page) return;
    came.current = at(p) > at(page) ? 'right' : 'left';
    navigate(pagePath(p), { replace: true });
  };
  const swipe = useSwipe((d) => {
    const next = PAGES[at(page) + d];
    if (next) go(next.value);
  });

  return (
    <div className="screen progress" {...swipe}>
      <LargeTitle
        title="Progress"
        action={
          <span className="pill-pick">
            <select aria-label="How far back" value={range ?? '3m'} onChange={(e) => void db.settings.put({ key: RANGE_KEY, value: e.target.value as RangeId })}>
              {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <Icon name="chevron-down" size={16} strong />
          </span>
        }
      />
      <div className="progress-switch">
        <SegmentedSwitch label="What to show" options={PAGES} value={page} onChange={go} />
      </div>
      {shown && (
        <div key={page} className={came.current ? `progress-page from-${came.current}` : 'progress-page'}>
          {page === 'all' && loaded && <Overview {...shown} plan={loaded.plan} streak={loaded.streak} go={go} onWeigh={() => setWeighing(true)} />}
          {page === 'strength' && <ProgressStrength {...shown} />}
          {page === 'cardio' && <ProgressCardio {...shown} />}
          {page === 'body' && <ProgressBody {...shown} onWeigh={() => setWeighing(true)} />}
          {page === 'recovery' && <ProgressRecovery {...shown} />}
        </div>
      )}
      {weighing && data && <WeightSheet date={today} today={today} onClose={() => setWeighing(false)} />}
    </div>
  );
}

const at = (p: ProgressPage) => PAGES.findIndex((x) => x.value === p);

/** A sideways swipe, not one that starts at the edge (the phone's own Back) or on a graph being read. */
function useSwipe(onSwipe: (d: -1 | 1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0];
      const el = e.target as Element;
      const free = e.touches.length === 1 && t.clientX > 30 && t.clientX < window.innerWidth - 20 && !el.closest('[role="slider"], input, textarea, select, dialog, .muscle-chips');
      start.current = free ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - from.x;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(t.clientY - from.y)) onSwipe(dx < 0 ? 1 : -1);
    },
    onTouchCancel: () => {
      start.current = null;
    },
  };
}

// ---------- everything on one screen ----------

/** Workouts listed before you open them all. */
const LATEST = 4;

const SAID: Record<Against, string> = { below: 'below usual', in: 'as usual', above: 'above usual' };

function Overview({ data, period, lines, trend, plan, streak, go, onWeigh }: PageProps & { plan: { done: number; planned: number; more: number } | null; streak: number; go: (p: ProgressPage) => void; onWeigh: () => void }) {
  const { unit, today } = data;
  const week = lastSeven(today);
  const seven = totals(data, week);
  const workouts = data.trained.filter((t) => t.date >= week.from).reverse().slice(0, LATEST);

  return (
    <>
      <div className="tiles">
        <StrengthTile lines={lines} onOpen={() => go('strength')} />
        <Tile name="Cardio" value={String(seven.cardioMin)} unit="min" sub={`of ${data.goalMin} in 7 days`} onOpen={() => go('cardio')}>
          <SmallColumns values={minutesByBucket(data, period).map((m) => m.cardioMin)} goal={data.goalMin} />
        </Tile>
        <div className="tile-with">
          {trend ? (
            <Tile name="Body" value={one(toDisplay(trend.nowLb, unit))} unit={unit} sub={trend.points.length > 1 ? moved(Number(one(toDisplay(trend.startLb, unit))), Number(one(toDisplay(trend.nowLb, unit))), unit) : 'your weight'} onOpen={() => go('body')}>
              <Spark values={trend.points.map((p) => p.averageLb)} />
            </Tile>
          ) : (
            <Tile name="Body" empty="Weigh in, and your weight shows here" onOpen={() => go('body')} />
          )}
          <button className="tile-add" aria-label="Weigh in" onClick={onWeigh}><Icon name="plus" size={20} strong /></button>
        </div>
        <RecoveryTile felt={feltOf(data, period)} load={loadOf(data, period)} onOpen={() => go('recovery')} />
      </div>

      <section className="progress-section">
        <h2 className="ui-section-label">Worth knowing</h2>
        <ListRow
          title={plan ? `${plan.done} of ${plan.planned} workouts done` : seven.workouts === 1 ? '1 workout done' : `${seven.workouts} workouts done`}
          caption={`In 7 days${plan?.more ? `, and ${plan.more} more` : ''}${streak > 1 ? `, ${streak} weeks in a row` : ''}`}
          onClick={() => navigate('/workouts')}
        />
        {worthKnowing(data, period, lines.map((l) => l.id)).map((w) => <WorthRow key={w.kind} w={w} data={data} go={go} />)}
      </section>

      <section id="progress-workouts" className="progress-section">
        <h2 className="ui-section-label">Latest workouts</h2>
        {!workouts.length && <p className="ui-caption">No workouts in the last 7 days.</p>}
        {workouts.map((w) => {
          const min = Math.round((w.strengthMs + w.cardioMs) / 60_000);
          return (
            <ListRow
              key={w.id}
              title={w.name}
              caption={`${formatDate(w.date)}${w.finished ? '' : ', not finished'}${w.byHand ? ', time set by hand' : w.loggedLater ? ', time estimated' : ''}`}
              value={min ? `${min} min` : undefined}
              onClick={() => navigate(`/log/${w.id}?back=${encodeURIComponent(currentPath())}`)}
            />
          );
        })}
        <div className="row-links"><TextButton onClick={() => navigate('/workouts')}>All workouts</TextButton></div>
      </section>

      <ProgressNumbers data={data} streak={streak} />
    </>
  );
}

/** One of the four: what it is, its number, and how it went. The whole tile opens its page. */
function Tile({ name, value, unit, sub, empty, onOpen, children }: { name: string; value?: string; unit?: string; sub?: string; empty?: string; onOpen: () => void; children?: ReactNode }) {
  return (
    <button className="tile" onClick={onOpen}>
      <span className="tile-name">{name}</span>
      {empty ? <span className="tile-empty">{empty}</span> : (
        <>
          <span className="tile-value">{value}{unit && <> <span>{unit}</span></>}</span>
          <span className="tile-sub">{sub}</span>
          {children}
        </>
      )}
    </button>
  );
}

function StrengthTile({ lines, onOpen }: { lines: LiftLine[]; onOpen: () => void }) {
  const list = graphed(lines).filter((l) => l.pct !== null);
  if (!list.length) return <Tile name="Strength" empty="Do a lift in two different weeks, and it shows here" onOpen={onOpen} />;
  const avg = averagePct(list);
  const last = avg[avg.length - 1];
  return (
    <Tile name="Strength" value={pctText(last)} sub={list.length === 1 ? list[0].name : `${list.length} lifts, on average`} onOpen={onOpen}>
      <Spark values={avg} others={list.length > 1 ? list.map(pctOf) : []} />
    </Tile>
  );
}

function RecoveryTile({ felt, load, onOpen }: { felt: Felt[]; load: Load; onOpen: () => void }) {
  // Sleep if you rate it, else energy; without either, how much you did.
  const f = felt.find((x) => x.rating !== 'soreness' && x.now !== null);
  if (f) {
    return (
      <Tile name="Recovery" value={one(f.now!)} unit="of 5" sub={`${RATING_NAME[f.rating]}, ${f.usual ? SAID[against(f.now!, f.usual)] : 'last 7 days'}`} onOpen={onOpen}>
        <Spark values={f.values} usual={f.usual} {...ratingRange(f)} />
      </Tile>
    );
  }
  if (load.rated && load.now > 0) {
    return (
      <Tile name="Recovery" value={whole(load.now)} sub={`Load, ${load.usual ? SAID[against(load.now, load.usual)] : 'last 7 days'}`} onOpen={onOpen}>
        <SmallColumns values={load.values} />
      </Tile>
    );
  }
  return <Tile name="Recovery" empty="Say how you slept, and it shows here" onOpen={onOpen} />;
}

function WorthRow({ w, data, go }: { w: Worth; data: ProgressData; go: (p: ProgressPage) => void }) {
  const history = (id: string) => navigate(`/exercises/${id}/history?back=${encodeURIComponent(currentPath())}`);
  if (w.kind === 'record') {
    const r = w.record;
    return <ListRow title={`${r.name}, new best`} caption={`${recordWeight(r, data.unit)}${r.record === 'e1rm' ? ' for one rep, estimated' : ''}, ${lately(r.date, data.today, true)}`} onClick={() => history(r.exerciseId)} />;
  }
  if (w.kind === 'stuck') return <ListRow title={`${w.name} is stuck`} caption={`No new best in ${w.weeks} weeks`} onClick={() => history(w.exerciseId)} />;
  if (w.kind === 'muscle') return <ListRow title={`Less ${w.muscle.toLowerCase()} than usual`} caption={`${w.sets} ${w.sets === 1 ? 'set' : 'sets'} in 7 days, usually ${w.usual}`} onClick={() => go('strength')} />;
  return <ListRow title="A harder week than usual" caption={`Training load ${whole(w.now)}, usually up to ${whole(w.usual.to)}`} onClick={() => go('recovery')} />;
}
