import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate, formatDay } from '../db/dates';
import { useToday } from '../useToday';
import { activityTotals, formatDistance, formatDuration } from '../db/activities';
import { formatMetric } from '../db/body';
import {
  availableCards,
  bodyweightCard,
  chosenCards,
  finishedWorkouts,
  metricCard,
  monthRange,
  moveCard,
  recentPrs,
  setCardShown,
  liftingTotals,
  setsByMuscle,
  weekRange,
  type CardInfo,
  type MuscleSets,
  type PrEvent,
} from '../db/stats';
import { displayNumber, getUnit, toDisplay, type Unit } from '../db/units';
import { navigate } from '../router';
import { recordWeight } from '../format';
import { ListRow, TextButton } from '../ui/components';
import { Icon } from '../ui/icons';
import { Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';

interface CardView {
  info: CardInfo;
  big: string | null;
  sub: string;
  empty: string;
  list?: PrEvent[];
  muscles?: MuscleSets[];
  to: string;
}

interface Ctx {
  unit: Unit;
  today: string;
  wk: { from: string; to: string };
  /** Shared by the Sets and Volume cards, worked out once per refresh. */
  totals: () => Promise<{ sets: number; volumeLb: number }>;
}

/** Records always listed, however old. */
const LATEST = 4;

/** Weights on cards: at most one decimal, in the display unit. */
function cardWeight(lb: number, unit: Unit): string {
  return `${Math.round(toDisplay(lb, unit) * 10) / 10} ${unit}`;
}

async function buildCard(info: CardInfo, ctx: Ctx): Promise<CardView> {
  const { unit, today, wk } = ctx;
  switch (info.id) {
    case 'workouts-week': {
      const n = await finishedWorkouts(db, wk.from, wk.to);
      return { info, big: n ? String(n) : null, sub: '', empty: '0', to: '/calendar' };
    }
    case 'workouts-month': {
      const mo = monthRange(today);
      const n = await finishedWorkouts(db, mo.from, mo.to);
      return { info, big: n ? String(n) : null, sub: '', empty: '0', to: `/calendar?m=${today.slice(0, 7)}` };
    }
    case 'sets-week': {
      const n = (await ctx.totals()).sets;
      return { info, big: n ? String(n) : null, sub: '', empty: '0', to: '/calendar' };
    }
    case 'muscles-week':
      return { info, big: null, sub: '', empty: 'No sets this week', muscles: await setsByMuscle(db, wk.from, wk.to), to: '/calendar' };
    case 'volume-week': {
      const lb = (await ctx.totals()).volumeLb;
      return {
        info,
        big: lb ? `${Number(displayNumber(lb, unit)).toLocaleString()} ${unit}` : null,
        sub: 'Weight times reps, on weight exercises',
        empty: '0',
        to: '/calendar',
      };
    }
    case 'recent-prs': {
      // The newest of each exercise (the heaviest weight when a day set both): all of this week's, or the last few.
      const newest = new Map<string, PrEvent>();
      for (const p of await recentPrs(db, Number.POSITIVE_INFINITY)) {
        const had = newest.get(p.exerciseId);
        if (!had || (had.date === p.date && p.record === 'heaviest')) newest.set(p.exerciseId, p);
      }
      const own = [...newest.values()];
      return {
        info,
        big: null,
        sub: '',
        empty: 'No new records yet. A first session sets the starting mark.',
        list: own.filter((p, i) => i < LATEST || p.date >= wk.from),
        to: '/exercises',
      };
    }
    case 'activities-week': {
      const a = await activityTotals(db, wk.from, wk.to);
      return {
        info,
        big: a.count ? String(a.count) : null,
        sub: a.count ? `${formatDuration(a.seconds)}${a.distanceMi ? `, ${formatDistance(a.distanceMi, unit)}` : ''}` : '',
        empty: '0',
        to: '/calendar',
      };
    }
    case 'bodyweight': {
      const b = await bodyweightCard(db);
      return {
        info,
        big: b ? cardWeight(b.valueLb, unit) : null,
        sub: b ? `${formatDate(b.date)}, average of the last 7 days ${cardWeight(b.averageLb, unit)}` : '',
        empty: 'None yet',
        to: '/body/bodyweight',
      };
    }
    default: {
      const id = info.id.replace(/^metric:/, '');
      const m = await metricCard(db, id);
      return {
        info,
        big: m && m.value !== null ? formatMetric(m.metric, m.value, unit) : null,
        sub: m && m.date ? formatDate(m.date) : '',
        empty: 'None yet',
        to: `/body/${id}`,
      };
    }
  }
}

/** Sets per muscle this week as bars, with last week's number beside each (W-31). */
function MuscleBars({ rows }: { rows: MuscleSets[] }) {
  const most = Math.max(1, ...rows.map((r) => Math.max(r.sets, r.before)));
  return (
    <ul className="muscle-list">
      {rows.map((r) => (
        <li key={r.muscle}>
          <span className="muscle-name">{r.muscle}</span>
          <span className="muscle-track" aria-hidden="true">
            {r.sets > 0 && <span className="muscle-fill" style={{ width: `${(r.sets / most) * 100}%` }} />}
            {r.before > 0 && <span className="muscle-before" style={{ left: `${(r.before / most) * 100}%` }} />}
          </span>
          <span className="muscle-sets" aria-label={`${r.sets} sets, ${r.before} last week`}>{r.sets}</span>
        </li>
      ))}
    </ul>
  );
}

/** The numbers you chose for Progress (W-12), in your order. `records` shows the records even when they are not among them. */
export function StatsCards({ records }: { records?: boolean }) {
  const today = useToday();
  const data = useLiveQuery(async () => {
    const unit = await getUnit(db);
    const chosen = await chosenCards(db);
    const available = await availableCards(db);
    const wk = await weekRange(db, today);
    let totals: Promise<{ sets: number; volumeLb: number }> | null = null;
    const ctx: Ctx = { unit, today, wk, totals: () => (totals ??= liftingTotals(db, wk.from, wk.to)) };
    const shown = records && !chosen.some((c) => c.id === 'recent-prs') ? [...available.filter((c) => c.id === 'recent-prs'), ...chosen] : chosen;
    return { cards: await Promise.all(shown.map((c) => buildCard(c, ctx))), chosen, available, unit };
  }, [today, records]);
  const [choosing, setChoosing] = useState(false);
  if (!data) return null;

  // Numbers next to each other share one list.
  const parts: CardView[][] = [];
  for (const c of data.cards) {
    const prev = parts[parts.length - 1];
    if (!c.list && !c.muscles && prev && !prev[0].list && !prev[0].muscles) prev.push(c);
    else parts.push([c]);
  }

  return (
    <>
      {parts.map((part) => {
        const [c] = part;
        if (c.list) {
          return (
            <section key={c.info.id} id="progress-records" className="progress-section">
              <h2 className="ui-section-label">{c.info.label}</h2>
              {c.list.length === 0 && <p className="ui-caption">{c.empty}</p>}
              {c.list.map((p) => (
                <ListRow
                  key={`${p.exerciseId} ${p.date}`}
                  title={p.name}
                  caption={p.record === 'e1rm' ? 'Estimated 1-rep max' : undefined}
                  value={recordWeight(p, data.unit)}
                  end={<span className="record-date">{formatDay(p.date)}</span>}
                  onClick={() => navigate(`/exercises/${p.exerciseId}/history?back=${encodeURIComponent('/body')}`)}
                />
              ))}
            </section>
          );
        }
        if (c.muscles) {
          return (
            <section key={c.info.id} className="progress-section">
              <div className="section-head">
                <h2 className="ui-section-label">{c.info.label}</h2>
                {c.muscles.length > 0 && <span className="muscle-key">last week</span>}
              </div>
              {c.muscles.length === 0 ? <p className="ui-caption">{c.empty}</p> : <MuscleBars rows={c.muscles} />}
            </section>
          );
        }
        return (
          <section key={c.info.id} className="progress-section" aria-label="In numbers">
            {part.map((n) => (
              <ListRow key={n.info.id} quiet title={n.info.label} caption={(n.big && n.sub) || undefined} value={n.big ?? n.empty} onClick={() => navigate(n.to)} />
            ))}
          </section>
        );
      })}
      <div className="after-section">
        <TextButton onClick={() => setChoosing(true)}>Choose what shows</TextButton>
      </div>
      {choosing && <ChooseSheet chosen={data.chosen} available={data.available} onClose={() => setChoosing(false)} />}
    </>
  );
}

/** Which numbers Progress shows, and in what order. */
function ChooseSheet({ chosen, available, onClose }: { chosen: CardInfo[]; available: CardInfo[]; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const hidden = available.filter((c) => !chosen.some((x) => x.id === c.id));
  return (
    <Sheet title="Choose what shows" onClose={onClose}>
      <ul className="list ui-sheet-list">
        {chosen.map((c, i) => (
          <li key={c.id} className="card-choice">
            <label className="switch-label">
              <input type="checkbox" checked onChange={() => attempt(() => setCardShown(db, c.id, false), setError)} />
              <span>{c.label}</span>
            </label>
            <button className="icon-btn" aria-label={`Move ${c.label} up`} disabled={i === 0} onClick={() => attempt(() => moveCard(db, c.id, -1), setError)}><Icon name="arrow-up" size={20} /></button>
            <button className="icon-btn" aria-label={`Move ${c.label} down`} disabled={i === chosen.length - 1} onClick={() => attempt(() => moveCard(db, c.id, 1), setError)}><Icon name="arrow-down" size={20} /></button>
          </li>
        ))}
        {hidden.map((c) => (
          <li key={c.id} className="card-choice">
            <label className="switch-label">
              <input type="checkbox" checked={false} onChange={() => attempt(() => setCardShown(db, c.id, true), setError)} />
              <span>{c.label}</span>
            </label>
          </li>
        ))}
      </ul>
      <ErrorText message={error} />
      <div className="ui-sheet-actions"><button className="btn-primary" onClick={onClose}>Done</button></div>
    </Sheet>
  );
}
