import { useState, type ReactNode } from 'react';
import { ListRow } from './components';
import { Icon } from './icons';
import { Sheet } from './overlays';

export interface RowChoice<T> {
  value: T;
  label: string;
  /** What the row says once it is chosen, when the label is no answer by itself. */
  short?: string;
  /** What choosing it does, when the label can't say it. */
  meaning?: string;
}

/** A setting on one line, with what it is now at the right. Tap it to choose another; choosing closes the sheet. */
export function ChoiceRow<T extends string | number>({ title, about, choices, value, onChange }: { title: string; about?: ReactNode; choices: RowChoice<T>[]; value: T | undefined; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false);
  const now = choices.find((c) => c.value === value);
  return (
    <div className="choice-row">
      <ListRow quiet title={title} end={now?.short ?? now?.label ?? ''} onClick={() => setOpen(true)} />
      {open && (
        <Sheet title={title} sub={about} scroll onClose={() => setOpen(false)}>
          <div className="choices" role="radiogroup" aria-label={title}>
            {choices.map((c) => (
              <button
                key={c.value}
                role="radio"
                aria-checked={c.value === value}
                onClick={() => {
                  onChange(c.value);
                  setOpen(false);
                }}
              >
                <span className="choice-mark">{c.value === value && <Icon name="check" size={18} strong />}</span>
                <span className="ui-row-text">
                  <span className="ui-row-title">{c.label}</span>
                  {c.meaning && <span className="ui-caption">{c.meaning}</span>}
                </span>
              </button>
            ))}
          </div>
          <div className="ui-sheet-actions"><button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button></div>
        </Sheet>
      )}
    </div>
  );
}
