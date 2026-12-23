import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { formatDate } from '../db/dates';
import { planChoices } from '../db/prefs';
import { ListRow } from '../ui/components';
import { Sheet } from '../ui/overlays';

/** Start something now (W-31): your saved workouts, the ones done lately first, or an empty one. */
export function StartSheet({ onPick, onClose }: { onPick: (planId: string | null) => void; onClose: () => void }) {
  const choices = useLiveQuery(() => planChoices(db), []);
  return (
    <Sheet title="Start a workout" onClose={onClose}>
      <div className="ui-sheet-list">
        <ListRow title="Empty workout" caption="Add exercises as you go" onClick={() => onPick(null)} />
        {(choices ?? []).map((c) => (
          <ListRow
            key={c.plan.id}
            title={c.plan.name}
            caption={`${c.exercises} ${c.exercises === 1 ? 'exercise' : 'exercises'}${c.lastDate ? ` · last ${formatDate(c.lastDate)}` : ''}`}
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
