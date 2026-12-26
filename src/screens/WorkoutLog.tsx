import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate, formatMonth } from '../db/dates';
import { workoutLog, type PastWorkout } from '../db/home';
import { navigate } from '../router';
import { ListRow, TextButton } from '../ui/components';
import { Header } from './common';
import { lastProgressPath } from './progressPages';

const PAGE = 60;

/** Every past workout, newest first, by month (W-31). */
export function WorkoutLog() {
  const all = useLiveQuery(() => workoutLog(db), []);
  const [shown, setShown] = useState(PAGE);
  const months = useMemo(() => {
    const out = new Map<string, PastWorkout[]>();
    for (const w of (all ?? []).slice(0, shown)) out.set(w.date.slice(0, 7), [...(out.get(w.date.slice(0, 7)) ?? []), w]);
    return [...out];
  }, [all, shown]);
  // Counted over everything, so a month cut off by "Show more" still gives its real total.
  const count = (m: string) => (all ?? []).filter((w) => w.date.startsWith(m)).length;
  return (
    <div className="screen">
      <Header title="All workouts" back={lastProgressPath()} />
      {all?.length === 0 && <p className="banner">Workouts appear here once you finish one.</p>}
      {months.map(([m, list]) => (
        <section key={m} className="progress-section">
          <div className="section-head"><h2 className="ui-section-label">{formatMonth(m)}</h2><span className="ui-caption">{count(m)} {count(m) === 1 ? 'workout' : 'workouts'}</span></div>
          {list.map((w) => (
            <ListRow
              key={w.sessionId}
              title={w.name}
              caption={`${formatDate(w.date)}, ${w.sets} ${w.sets === 1 ? 'set' : 'sets'}${w.finished ? '' : ', not finished'}`}
              value={w.minutes ? `${w.minutes} min` : undefined}
              onClick={() => navigate(`/log/${w.sessionId}?back=${encodeURIComponent('/workouts')}`)}
            />
          ))}
        </section>
      ))}
      {all && all.length > shown && <TextButton onClick={() => setShown(shown + PAGE)}>Show more</TextButton>}
    </div>
  );
}
