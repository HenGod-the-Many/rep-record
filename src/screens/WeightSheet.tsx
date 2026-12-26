import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { entryOn, parseShown, saveEntry } from '../db/body';
import { formatDate } from '../db/dates';
import { getUnit } from '../db/units';
import { Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';
import { bodyweightText } from './WeekNumbers';

/** Your weight on a day, today unless you say another. The keyboard opens with it. */
export function WeightSheet({ date, today, corner, onSaved, onClose }: { date: string; today: string; corner?: ReactNode; onSaved?: (text: string) => void; onClose: () => void }) {
  const now = useLiveQuery(async () => ({ unit: await getUnit(db), lb: (await entryOn(db, 'bodyweight', date))?.value ?? null }), [date]);
  /** null until you type: the box then holds what that day already has. */
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unit = now?.unit ?? 'lb';
  const text = typed ?? (now && now.lb !== null ? bodyweightText(now.lb, unit) : '');
  const day = date === today ? 'today' : `on ${formatDate(date)}`;
  const save = async () => {
    if (!now) return;
    if (await attempt(() => saveEntry(db, 'bodyweight', date, parseShown('weight', text, unit, now.lb)), setError)) {
      onSaved?.(`${text.trim()} ${unit}`);
      onClose();
    }
  };
  return (
    <Sheet title="Bodyweight" corner={corner} scroll onClose={onClose}>
      <label className="field">
        <span className="visually-hidden">Bodyweight {day} ({unit})</span>
        <span className="input-unit">
          <input data-first inputMode="decimal" enterKeyHint="done" value={text} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} />
          <span aria-hidden="true">{unit}</span>
        </span>
      </label>
      <ErrorText message={error} />
      <div className="ui-sheet-actions">
        <button className="btn-primary" onClick={() => void save()}>Save</button>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
