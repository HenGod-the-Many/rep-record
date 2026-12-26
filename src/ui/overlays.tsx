import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Icon } from './icons';

/**
 * Sheets and short messages (W-31), in place of the browser's own confirm box.
 * `askSheet` and `toast` can be called from anywhere; <Overlays /> in App shows them.
 */

function store<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => {
      value = v;
      listeners.forEach((l) => l());
    },
    subscribe: (cb: () => void) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

/* ---------- sheet ---------- */

/**
 * A sheet from the bottom of the screen. The browser keeps focus inside it and
 * closes it on Escape. `tall` takes almost the whole screen and scrolls, with a
 * close button beside its title; `scroll` is for a short one that may still
 * outgrow the screen; `above` sits over the title and `corner` beside it.
 */
export function Sheet({ title, sub, onClose, tall, scroll, above, corner, children }: { title: string; sub?: ReactNode; onClose: () => void; tall?: boolean; scroll?: boolean; above?: ReactNode; corner?: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const from = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    // A box to type in gets the keyboard at once (iPhone only allows it straight from the tap that opened the sheet).
    el.querySelector<HTMLElement>('[data-first]')?.focus();
    return () => {
      el.close();
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={box}
      className={tall ? 'ui-sheet tall' : 'ui-sheet'}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close.current();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close.current(); // the dimmed part around the sheet
      }}
    >
      <div className={tall || scroll ? 'ui-sheet-body scroll' : 'ui-sheet-body'}>
        {above}
        <div className={corner ? 'ui-sheet-head roomy' : 'ui-sheet-head'}>
          <h2 className="ui-sheet-title" tabIndex={-1}>{title}</h2>
          {corner}
          {tall && <button className="ui-sheet-close" aria-label="Close" onClick={onClose}><Icon name="close" size={20} strong /></button>}
        </div>
        {sub && <p className="ui-sheet-text">{sub}</p>}
        {children}
      </div>
    </dialog>
  );
}

interface Choice {
  value: string;
  label: string;
  /** 'main' is the one filled button; 'danger' removes or replaces something. */
  tone?: 'main' | 'danger';
}
interface Ask {
  title: string;
  body?: ReactNode;
  choices: Choice[];
  cancel: string;
  done: (value: string | null) => void;
}

const asking = store<Ask | null>(null);

/** Ask with a sheet; the answer is the choice's value, or null if it was dismissed. */
export function askSheet(q: { title: string; body?: ReactNode; choices: Choice[]; cancel?: string }): Promise<string | null> {
  asking.get()?.done(null);
  return new Promise((resolve) => {
    asking.set({
      ...q,
      cancel: q.cancel ?? 'Cancel',
      done: (v) => {
        asking.set(null);
        resolve(v);
      },
    });
  });
}

/** Yes or no before something big. True only when `confirm` was tapped. */
export async function confirmSheet(q: { title: string; body?: ReactNode; confirm: string; danger?: boolean; cancel?: string }): Promise<boolean> {
  return (await askSheet({ title: q.title, body: q.body, cancel: q.cancel, choices: [{ value: 'yes', label: q.confirm, tone: q.danger ? 'danger' : 'main' }] })) === 'yes';
}

function AskHost() {
  const ask = useSyncExternalStore(asking.subscribe, asking.get);
  if (!ask) return null;
  return (
    <Sheet key={ask.title} title={ask.title} onClose={() => ask.done(null)}>
      {ask.body && <div className="ui-sheet-text">{ask.body}</div>}
      <div className="ui-sheet-actions">
        {ask.choices.map((c) => (
          <button key={c.value} className={c.tone === 'main' ? 'btn-primary' : c.tone === 'danger' ? 'btn-danger' : 'btn-secondary'} onClick={() => ask.done(c.value)}>
            {c.label}
          </button>
        ))}
        <button className="btn-secondary" onClick={() => ask.done(null)}>{ask.cancel}</button>
      </div>
    </Sheet>
  );
}

/* ---------- toast ---------- */

interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}
const toasts = store<Toast | null>(null);
let toastId = 0;

/** A short message above the tabs. With an action ("Undo") it stays longer. */
export function toast(text: string, action?: Toast['action']) {
  toasts.set({ id: ++toastId, text, action });
}
export const dismissToast = () => toasts.set(null);

const TOAST_MS = 4000;
const TOAST_ACTION_MS = 8000;

function ToastHost() {
  const t = useSyncExternalStore(toasts.subscribe, toasts.get);
  useEffect(() => {
    if (!t) return;
    const id = window.setTimeout(() => {
      if (toasts.get()?.id === t.id) toasts.set(null);
    }, t.action ? TOAST_ACTION_MS : TOAST_MS);
    return () => window.clearTimeout(id);
  }, [t]);
  // The live region stays in the page, so screen readers speak a message when it appears in it.
  return (
    <div className="ui-toast-dock" role="status">
      {t && (
        <div className="ui-toast" key={t.id}>
          <span>{t.text}</span>
          {t.action && (
            <button
              className="ui-toast-action"
              onClick={() => {
                toasts.set(null);
                t.action!.run();
              }}
            >
              {t.action.label}
            </button>
          )}
          <button className="ui-toast-close" aria-label="Dismiss" onClick={dismissToast}><Icon name="close" size={18} /></button>
        </div>
      )}
    </div>
  );
}

export function Overlays() {
  return (
    <>
      <ToastHost />
      <AskHost />
    </>
  );
}
