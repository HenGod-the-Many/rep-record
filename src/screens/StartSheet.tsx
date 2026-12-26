import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate } from '../db/dates';
import { planChoices } from '../db/prefs';
import { ListRow } from '../ui/components';
import { Sheet } from '../ui/overlays';

/** Start something now (W-31): your saved workouts, that day's plan and the ones done lately first, or an empty one. */
export function StartSheet({ title = 'Start a workout', corner, planned = [], onPick, onClose }: { title?: string; corner?: ReactNode; planned?: string[]; onPick: (planId: string | null) => void; onClose: () => void }) {
  const all = useLiveQuery(() => planChoices(db), []);
  const choices = all && [...all].sort((a, b) => Number(planned.includes(b.plan.id)) - Number(planned.includes(a.plan.id)));
  return (
    <Sheet title={title} corner={corner} onClose={onClose}>
      <div className="ui-sheet-list">
        <ListRow title="Empty workout" caption="Add exercises as you go" onClick={() => onPick(null)} />
        {(choices ?? []).map((c) => (
          <ListRow
            key={c.plan.id}
            title={c.plan.name}
            caption={`${planned.includes(c.plan.id) ? 'Planned, ' : ''}${c.exercises} ${c.exercises === 1 ? 'exercise' : 'exercises'}${c.lastDate ? `, last ${formatDate(c.lastDate)}` : ''}`}
            onClick={() => onPick(c.plan.id)}
          />
        ))}
      </div>
      <div className="ui-sheet-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
