import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { balanceBetween, balanceLine, minutesText, overallBalance, weeklyBalance } from '../db/balance';
import { formatDate } from '../db/dates';

/**
 * Strength vs cardio balance on Progress (W-23, R-19.2 to R-19.4): this week's
 * minutes and cardio's share, the last 8 weeks as stacked bars (this week last),
 * and the overall totals. A live query, so it follows every logged or retimed
 * workout by itself.
 */
export function BalanceSection({ today, from, to }: { today: string; from: string; to: string }) {
  const data = useLiveQuery(async () => {
    const [week, weeks, overall] = await Promise.all([balanceBetween(db, from, to), weeklyBalance(db, today), overallBalance(db)]);
    return { week, weeks, overall };
  }, [today, from, to]);
  if (!data) return null;
  const { week, weeks, overall } = data;
  const nothing = overall.strengthMin + overall.cardioMin === 0;
  const max = Math.max(1, ...weeks.map((w) => w.strengthMin + w.cardioMin));

  return (
    <section id="progress-balance" className="progress-section" aria-label="Balance">
      <h2 className="ui-section-label">Balance</h2>
      {nothing ? (
        <p className="ui-caption">No workouts yet.</p>
      ) : (
        <>
          <p className="balance-week">This week: {balanceLine(week)}</p>
          <figure className="balance-chart" aria-label="Strength and cardio minutes, last 8 weeks">
            <div className="balance-bars">
              {weeks.map((w) => {
                const total = w.strengthMin + w.cardioMin;
                const label = `Week of ${formatDate(w.from)}: strength ${minutesText(w.strengthMin)}, cardio ${minutesText(w.cardioMin)}`;
                return (
                  <div key={w.from} className="balance-col" role="img" aria-label={label} title={label}>
                    <div className="balance-stack" style={{ height: `${(total / max) * 100}%` }}>
                      {w.cardioMin > 0 && <span className="balance-cardio" style={{ flexGrow: w.cardioMin }} />}
                      {w.strengthMin > 0 && <span className="balance-strength" style={{ flexGrow: w.strengthMin }} />}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="balance-axis" aria-hidden="true">
              <span>{formatDate(weeks[0].from)}</span>
              <span>This week</span>
            </div>
            <figcaption className="chart-legend">
              <span><i style={{ background: 'var(--accent)' }} />Strength</span>
              <span><i style={{ background: 'var(--chart-2)' }} />Cardio</span>
            </figcaption>
          </figure>
          <p className="ui-caption">Overall: {balanceLine(overall)}</p>
        </>
      )}
    </section>
  );
}
