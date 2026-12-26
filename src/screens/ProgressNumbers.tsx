import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDistance, formatDuration } from '../db/activities';
import { formatMetric } from '../db/body';
import { formatDay } from '../db/dates';
import { lastSeven, totals, volumeNow, type ProgressData } from '../db/progress';
import { availableCards, chosenCards, monthRange, moveCard, setCardShown, type CardInfo } from '../db/stats';
import { toDisplay } from '../db/units';
import { navigate } from '../router';
import { ListRow, TextButton } from '../ui/components';
import { Icon } from '../ui/icons';
import { Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';
import { whole } from './progressText';

/** The plain numbers at the end of Progress (W-12, W-34): the ones you chose, in your order. */
export function ProgressNumbers({ data, streak }: { data: ProgressData; streak: number }) {
  const cards = useLiveQuery(async () => ({ chosen: await chosenCards(db), available: await availableCards(db) }), []);
  const [choosing, setChoosing] = useState(false);
  if (!cards) return null;
  return (
    <section id="progress-trends" className="progress-section">
      {cards.chosen.length > 0 && <h2 className="ui-section-label">In numbers</h2>}
      {cards.chosen.map((c) => {
        const { value, caption, to } = numberOf(c.id, data, streak);
        return <ListRow key={c.id} quiet title={c.label} caption={caption} value={value} onClick={() => navigate(to)} />;
      })}
      <div className="row-links"><TextButton onClick={() => setChoosing(true)}>Choose what shows</TextButton></div>
      {choosing && <ChooseSheet chosen={cards.chosen} available={cards.available} onClose={() => setChoosing(false)} />}
    </section>
  );
}

function numberOf(id: string, data: ProgressData, streak: number): { value: string; caption?: string; to: string } {
  const { unit, today } = data;
  const week = lastSeven(today);
  const now = totals(data, week);
  switch (id) {
    case 'workouts-month':
      return { value: String(totals(data, monthRange(today)).workouts), to: `/calendar?m=${today.slice(0, 7)}` };
    case 'workouts-week':
      return { value: String(now.workouts), to: '/workouts' };
    case 'minutes-week':
      return { value: `${whole(now.strengthMin + now.cardioMin)} min`, to: '/workouts' };
    case 'sets-week':
      return { value: String(now.sets), to: '/workouts' };
    case 'volume-week': {
      const { volumeLb, changePct: pct } = volumeNow(data);
      return {
        value: `${whole(toDisplay(volumeLb, unit))} ${unit}`,
        caption: pct === null ? undefined : pct === 0 ? 'The same as the 7 days before' : `${Math.abs(pct)}% ${pct > 0 ? 'more' : 'less'} than the 7 days before`,
        to: '/workouts',
      };
    }
    case 'activities-week': {
      const list = data.moved.filter((m) => m.date >= week.from);
      const miles = list.reduce((n, m) => n + (m.distanceMi ?? 0), 0);
      return {
        value: String(list.length),
        caption: list.length ? `${formatDuration(list.reduce((n, m) => n + m.seconds, 0))}${miles ? `, ${formatDistance(miles, unit)}` : ''}` : undefined,
        to: '/workouts',
      };
    }
    case 'streak':
      return { value: String(streak), to: '/calendar' };
    default: {
      const metric = data.metrics.find((m) => `metric:${m.id}` === id);
      const e = metric && data.entries.get(metric.id)?.[0];
      return { value: metric && e ? formatMetric(metric, e.value, unit) : 'None yet', caption: e ? formatDay(e.date) : undefined, to: `/body/${id.replace(/^metric:/, '')}` };
    }
  }
}

/** Which numbers show, and in what order. */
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
