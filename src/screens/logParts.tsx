import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { platesFor } from '../db/prefs';
import type { Unit } from '../db/units';
import { Icon } from '../ui/icons';

/** A number that can be typed over: saved when the box loses focus or Enter is pressed. */
export function useTyped(props: { label: string; display: string; placeholder?: string; onCommit: (text: string) => void }) {
  const [text, setText] = useState(props.display);
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Asked of the page, not of `focused`: typing can start before this first runs, and it must never wipe that.
    if (document.activeElement !== ref.current) setText(props.display);
  }, [props.display, focused]);
  return {
    ref,
    inputMode: 'decimal' as const,
    enterKeyHint: 'done' as const,
    'aria-label': props.label,
    value: text,
    placeholder: props.placeholder,
    onFocus: (e: FocusEvent<HTMLInputElement>) => {
      setFocused(true);
      e.target.select();
    },
    onChange: (e: ChangeEvent<HTMLInputElement>) => setText(e.target.value),
    onBlur: (e: FocusEvent<HTMLInputElement>) => {
      setFocused(false);
      if (e.target.value !== props.display) props.onCommit(e.target.value);
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') e.currentTarget.blur();
    },
  };
}

/** The one big number of a set: − and + beside it, and it can be typed over. `under` says what it counts. */
export function BigStepper(props: { label: string; display: string; placeholder?: string; under: ReactNode; downLabel?: string; upLabel?: string; onStep: (d: 1 | -1) => void; onCommit: (text: string) => void }) {
  const typed = useTyped(props);
  // Longer numbers are drawn smaller so they never run into the buttons.
  const shown = typed.value || props.placeholder || '0';
  const size = shown.length - (/[.,]/.test(shown) ? 0.6 : 0);
  return (
    <div className="big-step">
      <button className="big-btn" aria-label={props.downLabel ?? `${props.label} down`} onClick={() => props.onStep(-1)}><Icon name="minus" size={26} strong /></button>
      <label className="big-value">
        <input {...typed} style={{ '--chars': Math.max(2, size) } as CSSProperties} />
        <span className="big-under">{props.under}</span>
      </label>
      <button className="big-btn" aria-label={props.upLabel ?? `${props.label} up`} onClick={() => props.onStep(1)}><Icon name="plus" size={26} strong /></button>
    </div>
  );
}

/** Width and height of each plate as drawn, by its weight. */
const DRAWN: Record<Unit, Record<number, [number, number]>> = {
  lb: { 45: [22, 112], 35: [18, 96], 25: [15, 80], 10: [12, 62], 5: [10, 48], 2.5: [8, 38] },
  kg: { 25: [22, 112], 20: [20, 104], 15: [17, 90], 10: [14, 76], 5: [12, 60], 2.5: [10, 48], 1.25: [8, 38] },
};

/** The bar as you load it: the plates for each side, biggest on the inside. */
export function Barbell({ weightLb, barLb, unit }: { weightLb: number | null; barLb: number; unit: Unit }) {
  const load = weightLb === null || !barLb ? null : platesFor(weightLb, barLb, unit);
  if (!load) return null;
  const plate = (p: number, i: number) => {
    const [width, height] = DRAWN[unit][p] ?? [12, 60];
    return <span key={i} className="iron" style={{ width: `${(width / 112) * 100}cqh`, height: `${(height / 112) * 100}cqh` }} />;
  };
  return (
    <div className="barbell" aria-hidden="true">
      <span className="sleeve" />
      {[...load.perSide].reverse().map(plate)}
      <span className="collar" />
      <span className="shaft" />
      <span className="collar" />
      {load.perSide.map(plate)}
      <span className="sleeve" />
    </div>
  );
}

/** 1 to 10 in one row, easy to nothing left. Tapping the chosen one again clears it. */
export function EffortScale({ value, label, onPick }: { value: number | null; label: string; onPick: (d: number | null) => void }) {
  return (
    <div className="effort">
      <div className="effort-row" role="group" aria-label={label}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((d) => (
          <button key={d} className={value === d ? 'on' : ''} aria-pressed={value === d} onClick={() => onPick(value === d ? null : d)}>{d}</button>
        ))}
      </div>
      <div className="effort-ends" aria-hidden="true"><span>easy</span><span>nothing left</span></div>
    </div>
  );
}

/** Done, now, or still to come, at the front of a line. */
export function StepMark({ done, now }: { done: boolean; now: boolean }) {
  return (
    <span className={`step-mark${done ? ' done' : now ? ' now' : ''}`}>
      {done && <Icon name="check" size={15} strong />}
      <span className="visually-hidden">{done ? 'Done: ' : now ? 'Now: ' : ''}</span>
    </span>
  );
}
