import { useState } from 'react';

/**
 * A time that can be set by hand (W-26, R-17.12, R-17.13): shows the time, a
 * "set by hand" mark when it is, and Edit time. Editing takes whole minutes, or
 * minutes and seconds; Clear brings the worked-out time back.
 */
export function TimeEdit(props: {
  /** What the time is of, for screen readers: "Workout time", "Bench press time". */
  label: string;
  ms: number;
  byHand: boolean;
  /** Minutes and seconds (an exercise) instead of whole minutes (a workout). */
  withSeconds?: boolean;
  /** Show the time itself next to the button (the workout's is already on the timer). */
  showTime?: boolean;
  /** Leave out the "set by hand" mark (the workout timer says it in its label). */
  hideMark?: boolean;
  onSave: (ms: number | null) => Promise<boolean>;
}) {
  const { label, ms, byHand, withSeconds, showTime } = props;
  const [editing, setEditing] = useState(false);
  const [min, setMin] = useState('');
  const [sec, setSec] = useState('');
  const open = () => {
    const total = Math.round(ms / 1000);
    setMin(String(withSeconds ? Math.floor(total / 60) : Math.round(total / 60)));
    setSec(String(total % 60));
    setEditing(true);
  };
  const value = (): number | null => {
    const m = Number(min || 0);
    const s = withSeconds ? Number(sec || 0) : 0;
    if (!Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0 || s >= 60 || (m === 0 && s === 0)) return null;
    return Math.round((m * 60 + s) * 1000);
  };
  const save = async (v: number | null) => {
    if (await props.onSave(v)) setEditing(false);
  };
  if (!editing) {
    return (
      <div className="time-edit">
        {showTime && <span className="time-edit-value">Time {timeText(ms, withSeconds)}</span>}
        {byHand && !props.hideMark && <span className="by-hand">set by hand</span>}
        <button className="btn-secondary time-edit-button" aria-label={`Edit time: ${label.toLowerCase()}`} onClick={open}>
          Edit time
        </button>
      </div>
    );
  }
  const v = value();
  return (
    <div className="time-edit editing" role="group" aria-label={`Edit ${label.toLowerCase()}`}>
      <label className="time-field">
        <input type="number" inputMode="numeric" min={0} value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minutes" />
        <span>min</span>
      </label>
      {withSeconds && (
        <label className="time-field">
          <input type="number" inputMode="numeric" min={0} max={59} value={sec} onChange={(e) => setSec(e.target.value)} aria-label="Seconds" />
          <span>s</span>
        </label>
      )}
      <button className="btn-primary" disabled={v === null} onClick={() => save(v)}>
        Save
      </button>
      {byHand && (
        <button className="btn-secondary" onClick={() => save(null)}>
          Clear
        </button>
      )}
      <button className="btn-secondary" onClick={() => setEditing(false)}>
        Cancel
      </button>
    </div>
  );
}

/** "42 min", or "6:30" with seconds. */
export function timeText(ms: number, withSeconds?: boolean): string {
  const total = Math.round(ms / 1000);
  if (!withSeconds) return `${Math.round(total / 60)} min`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
