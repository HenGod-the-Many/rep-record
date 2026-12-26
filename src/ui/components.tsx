import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatDate, weekday, weekdayName } from '../db/dates';
import type { WeekDay } from '../db/dayInfo';
import type { DayStatus } from '../db/dayStatus';
import { Icon, type IconName } from './icons';
import './ui.css';

/**
 * Shared pieces (decision 0010, docs/design/design-system.md). Built once here
 * and reused; screens don't restyle them.
 */

/** Names longer than this get the smaller title, so most still fit on one line. */
const LONG_TITLE = 14;

/** A main screen's title: a quiet line (with an optional button in its corner), then the big name. */
export function LargeTitle({ context, title, corner, action }: { context?: ReactNode; title: string; corner?: ReactNode; action?: ReactNode }) {
  return (
    <header className="ui-large-title">
      {(context || corner) && (
        <div className="ui-top">
          <p className="ui-context">{context}</p>
          {corner}
        </div>
      )}
      <div className="ui-title-row">
        <h1 className={title.length > LONG_TITLE ? 'long' : undefined}>{title}</h1>
        {action && <div className="ui-title-action">{action}</div>}
      </div>
    </header>
  );
}

/** The screen's one filled button. */
export function MainAction({ icon, children, onClick, disabled }: { icon?: IconName; children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="ui-main-action" onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} strong />}
      <span>{children}</span>
    </button>
  );
}

/** The round + beside a title: make a new one of what the screen lists. */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="ui-add" aria-label={label} onClick={onClick}>
      <Icon name="plus" strong />
    </button>
  );
}

export function SecondaryButton({ children, onClick, icon, disabled }: { children: ReactNode; onClick: () => void; icon?: IconName; disabled?: boolean }) {
  return (
    <button className="ui-secondary" onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} size={20} />}
      <span>{children}</span>
    </button>
  );
}

export function TextButton({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button className={danger ? 'ui-text-btn danger' : 'ui-text-btn'} onClick={onClick}>
      {children}
    </button>
  );
}

/** A button that shows only an icon; the label is for VoiceOver. */
export function IconButton({ icon, label, onClick, disabled, strong }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; strong?: boolean }) {
  return (
    <button className="ui-icon-btn" aria-label={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} strong={strong} />
    </button>
  );
}

export interface Stat {
  value: ReactNode;
  caption: string;
}

/** Three big numbers in a row. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <div className="ui-stat-strip">
      {stats.map((s) => (
        <div key={s.caption} className="ui-stat">
          <span className="ui-big-number">{s.value}</span>
          <span className="ui-caption">{s.caption}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * One line with a thin rule under it: a name, what it is, and at the right a
 * value (bold), a quiet note (`end`), or both. With an action the whole line is
 * a button and shows a small arrow. `quiet` is for facts: the name is the label
 * and the value is what matters.
 * An `icon` goes in front where a list is short and always the same.
 */
export function ListRow({ icon, title, caption, value, end, quiet, label, onClick }: {
  icon?: IconName; title: ReactNode; caption?: ReactNode; value?: ReactNode; end?: ReactNode; quiet?: boolean; label?: string; onClick?: () => void;
}) {
  const inner = (
    <>
      {icon && <Icon name={icon} className="ui-row-icon" />}
      <span className="ui-row-text">
        <span className="ui-row-title">{title}</span>
        {caption && <span className="ui-caption">{caption}</span>}
      </span>
      {value !== undefined && <span className="ui-row-value">{value}</span>}
      {end !== undefined && <span className="ui-row-end">{end}</span>}
      {onClick && <Icon name="chevron-right" size={18} strong className="ui-row-chevron" />}
    </>
  );
  const cls = quiet ? 'ui-row quiet' : 'ui-row';
  return onClick ? (
    <button className={cls} aria-label={label} onClick={onClick}>{inner}</button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Your own words, in a pale bubble. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="note">{children}</p>;
}

/** How a day's circle looks, by what is on it. Today's is a little weight plate until it is done. */
export function DayDot({ status, today, children }: { status: DayStatus; today?: boolean; children?: ReactNode }) {
  const now = today && status !== 'done' ? ' now' : '';
  return <span className={`day-dot is-${status}${today ? ' today' : ''}${now}`}>{children ?? (status === 'done' && <Icon name="check" size={18} strong />)}</span>;
}

/** What a day is, said in words. */
export const DAY_SAID: Record<DayStatus, string> = { done: 'done', planned: 'planned', missed: 'missed', rest: 'rest day', none: 'nothing planned', sick: 'sick', resting: 'resting' };

/** The seven days of a week, each with its workout's short name. Tap one for what is on it. */
export function WeekRow({ days, today, selected, label, onPick }: { days: WeekDay[]; today: string; selected?: string; label: string; onPick: (date: string) => void }) {
  return (
    <div className="week-row" role="group" aria-label={label}>
      {days.map((d) => (
        <button
          key={d.date}
          className={`week-day${d.date === (selected ?? today) ? ' strong' : ''}${d.date === selected ? ' on' : ''}`}
          aria-pressed={selected === undefined ? undefined : d.date === selected}
          onClick={() => onPick(d.date)}
        >
          <span>{weekdayName(weekday(d.date))}</span>
          {/* The rest of what it says, for VoiceOver: "Mon 21 Dec (today): Legs & Abs, planned". */}
          <span className="visually-hidden">{`${formatDate(d.date).slice(4)}${d.date === today ? ' (today)' : ''}: ${[...d.names, DAY_SAID[d.status]].join(', ')}`}</span>
          <DayDot status={d.status} today={d.date === today} />
          <span className="week-short" aria-hidden="true">{d.short}</span>
        </button>
      ))}
    </div>
  );
}

/** The arc round the plate while a rest runs down. */
const ARC = 2 * Math.PI * 128;

/**
 * The weight plate everything starts from: Start on Home, the clock while
 * resting. `hub` is the radius of its middle (of 150); no hub leaves the hole
 * empty, for a day with nothing to start. `left` (0 to 1) draws the rest arc.
 */
export function Plate({ hub = 64, left, children }: { hub?: number; left?: number; children?: ReactNode }) {
  return (
    <div className="plate">
      <svg aria-hidden="true" viewBox="0 0 300 300">
        <circle cx="150" cy="150" r="149" fill="var(--edge)" />
        <circle cx="150" cy="150" r="145" fill="var(--plate)" />
        <path d="M 14 118 A 140 140 0 0 1 118 14" fill="none" stroke="var(--card-ink)" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
        <circle cx="150" cy="150" r={hub + 26} fill="none" stroke="var(--groove)" strokeWidth="2" />
        {left !== undefined && (
          <>
            <circle cx="150" cy="150" r="128" fill="none" stroke="var(--groove)" strokeWidth="10" />
            <circle className="plate-arc" cx="150" cy="150" r="128" fill="none" stroke="var(--arc)" strokeWidth="10" strokeLinecap="round" strokeDasharray={ARC} strokeDashoffset={ARC * (1 - Math.max(0, Math.min(1, left)))} transform="rotate(-90 150 150)" />
          </>
        )}
        <circle cx="150" cy="150" r={hub + 7} fill="var(--steel-ring)" stroke="var(--steel-edge)" />
        {!children && <circle cx="150" cy="150" r={hub - 10} fill="var(--bg)" stroke="var(--steel-edge)" />}
      </svg>
      {children}
    </div>
  );
}

/** A 2-4 way switch, e.g. Library's Programs, Workouts, Exercises, Warm-ups. */
export function SegmentedSwitch<T extends string>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <div className="ui-switch" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** "…" menu for rare and risky actions. Closes on choice, outside tap or Escape. */
export function MoreMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>('.ui-menu button:not(:disabled)')?.focus();
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className="ui-more" ref={box}>
      <button ref={trigger} className="ui-icon-btn" aria-label={label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Icon name="more" />
      </button>
      {open && (
        <ul className="ui-menu" id={id}>
          {items.map((it) => (
            <li key={it.label}>
              <button
                className={it.danger ? 'danger' : ''}
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
