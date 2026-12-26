import { useEffect, useRef, useState, type ReactNode } from 'react';
import { goBack } from '../router';
import { ValidationError } from '../db/errors';
import { Icon } from '../ui/icons';

/** Names up to this long fit on one line at the big size. */
const SHORT_TITLE = 14;

export function Header(props: { title: string; back?: string; action?: ReactNode }) {
  return (
    <header className="header">
      {props.back ? (
        <button className="header-back" onClick={() => goBack(props.back!)} aria-label="Back">
          <Icon name="chevron-left" strong />
        </button>
      ) : (
        <span />
      )}
      <div className="header-action">{props.action}</div>
      <h1 className={props.title.length > SHORT_TITLE ? undefined : 'short'}>{props.title}</h1>
    </header>
  );
}

/** Run an action and turn a ValidationError into a message; rethrow anything else. */
export async function attempt(fn: () => Promise<unknown>, setError: (m: string | null) => void): Promise<boolean> {
  try {
    await fn();
    setError(null);
    return true;
  } catch (e) {
    if (e instanceof ValidationError) {
      setError(e.message);
      return false;
    }
    setError(`Something went wrong: ${String(e)}`);
    return false;
  }
}

export function ErrorText({ message }: { message: string | null }) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null;
}

/** What the logging screen hands each exercise card (W-17): move it in this workout, fold it. */
export interface SlotControls {
  /** Undefined when it can't move that way (first or last). */
  moveUp?: () => void;
  moveDown?: () => void;
  /** Present when the card can fold (every target set logged): tapping the title folds it. */
  onFold?: () => void;
  /** Called when a set of a finished exercise is rated, to fold it. */
  onComplete?: () => void;
  /** Present on an exercise added to this workout only, while it has no sets (W-31). */
  onRemove?: () => void;
}

/** ▲ ▼ for putting an exercise where it was really done. This workout only. */
export function MoveButtons({ name, controls }: { name: string; controls?: SlotControls }) {
  if (!controls) return null;
  return (
    <span className="move-btns">
      <button className="icon-btn" aria-label={`Move ${name} up`} disabled={!controls.moveUp} onClick={controls.moveUp}><Icon name="arrow-up" size={20} /></button>
      <button className="icon-btn" aria-label={`Move ${name} down`} disabled={!controls.moveDown} onClick={controls.moveDown}><Icon name="arrow-down" size={20} /></button>
    </span>
  );
}

/** The card's title; once the exercise is done, tapping it folds the card. */
export function CardTitle({ name, controls, children }: { name: string; controls?: SlotControls; children?: ReactNode }) {
  if (controls?.onFold) {
    return (
      <button className="card-title fold-head" aria-expanded={true} aria-label={`${name}: fold`} onClick={controls.onFold}>
        {name}
        {children}
        <Icon name="chevron-right" size={18} strong className="fold-mark up" />
      </button>
    );
  }
  return (
    <div className="card-title">
      {name}
      {children}
    </div>
  );
}

/** − n + for rounds (W-19). */
export function RoundsStepper({ value, onChange, max = 20 }: { value: number; onChange: (n: number) => void; max?: number }) {
  return (
    <div className="rounds-stepper">
      <span>Rounds</span>
      <button aria-label="Fewer rounds" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
      <span className="rounds-value" aria-live="polite">{value}</span>
      <button aria-label="More rounds" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/**
 * A rename box (W-25, R-17.6): no Save button. The name is saved when the box
 * is left or Enter is pressed; Escape cancels. A refused name (empty, or already
 * in use) shows its error and keeps the box open with the old name kept.
 */
export function RenameField(props: { label: string; initial: string; onSave: (name: string) => Promise<unknown>; onClose: () => void; onError: (m: string | null) => void }) {
  const [value, setValue] = useState(props.initial);
  const done = useRef(false);
  // Closing the screen with a changed name still in the box saves it (a refused name is dropped).
  const latest = useRef({ value, initial: props.initial, onSave: props.onSave });
  latest.current = { value, initial: props.initial, onSave: props.onSave };
  useEffect(
    () => () => {
      const l = latest.current;
      if (!done.current && l.value.trim() !== l.initial.trim()) l.onSave(l.value).catch(() => undefined);
    },
    [],
  );
  const finish = async () => {
    if (done.current) return;
    done.current = true;
    if (value.trim() === props.initial.trim() || (await attempt(() => props.onSave(value), props.onError))) props.onClose();
    else done.current = false;
  };
  return (
    <div className="inline-form">
      <input
        aria-label={props.label}
        value={value}
        autoFocus
        enterKeyHint="done"
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => void finish()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void finish();
          } else if (e.key === 'Escape') {
            done.current = true;
            props.onError(null);
            props.onClose();
          }
        }}
      />
    </div>
  );
}
