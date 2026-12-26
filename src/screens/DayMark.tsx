import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DayKind } from '../db/db';
import { getDayNote, setDayKind } from '../db/journal';
import { recoveryFor } from '../db/recovery';
import { TextButton } from '../ui/components';
import { attempt, ErrorText } from './common';

/** Sick and rest days (W-30, R-20.1 to R-20.5): the mark on a date, how to set it, and recovery suggestions. */

export const KIND_NAME: Record<DayKind, string> = { sick: 'Sick', rest: 'Resting' };
/** The one name for marking a day, and for taking the mark off, wherever it is offered. */
export const MARK_DAY = 'Sick or resting';
export const NOT_AFTER_ALL: Record<DayKind, string> = { sick: 'Not sick after all', rest: 'Not resting after all' };

/** The date's mark, or null; undefined while loading. */
export function useDayKind(date: string): DayKind | null | undefined {
  return useLiveQuery(async () => (await getDayNote(db, date)).dayKind ?? null, [date]);
}

/** Two buttons, Sick and Resting, plus Cancel. */
export function MarkChooser({ date, onDone }: { date: string; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const mark = async (k: DayKind) => {
    if (await attempt(() => setDayKind(db, date, k), setError)) onDone();
  };
  return (
    <div className="card day-mark-choose" role="group" aria-label={MARK_DAY}>
      <div className="card-title">{MARK_DAY}</div>
      <div className="button-row two">
        <button className="btn-secondary" onClick={() => mark('sick')}>Sick</button>
        <button className="btn-secondary" onClick={() => mark('rest')}>Resting</button>
      </div>
      <p className="small-print muted">Sick never counts against you and keeps your streak. Resting is your call: planned workouts still count.</p>
      <TextButton onClick={onDone}>Cancel</TextButton>
      <ErrorText message={error} />
    </div>
  );
}

/** What a marked day says, with Clear; a resting day adds the Recovery card. */
export function DayMarkCard({ date, kind }: { date: string; kind: DayKind }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <section className={`card day-mark is-${kind}`} aria-label={KIND_NAME[kind]}>
        <div className="card-head">
          <div>
            <div className="card-title">{KIND_NAME[kind]}</div>
            <div className="row-sub">
              {kind === 'sick' ? 'Planned workouts are skipped. This never counts against you.' : 'Planned workouts are skipped. Enjoy the day off.'}
            </div>
          </div>
          <TextButton onClick={() => attempt(() => setDayKind(db, date, null), setError)}>Clear</TextButton>
        </div>
        <ErrorText message={error} />
      </section>
      {kind === 'rest' && <RecoveryCard date={date} />}
    </>
  );
}

export function RecoveryCard({ date }: { date: string }) {
  const tips = useLiveQuery(() => recoveryFor(db, date), [date]);
  if (!tips) return null;
  return (
    <section className="card recovery" aria-label="Recovery">
      <div className="card-title">Recovery</div>
      <ul className="recovery-list">
        {tips.map((t) => <li key={t}>{t}</li>)}
      </ul>
      <p className="small-print muted">General advice, not medical advice.</p>
    </section>
  );
}
