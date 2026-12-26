import { useSyncExternalStore } from 'react';

/**
 * How the workout being logged is shown (W-32): one set at a time ("focus"), or
 * every exercise with all its sets ("all"). Remembered per workout for as long
 * as the app is open, so a look at an exercise's history comes back to the same
 * place. Nothing is saved.
 */
export type LogView = 'focus' | 'all';

export interface LogPlace {
  view?: LogView;
  /** The exercise or group chosen by hand, instead of the first one not done; or 'warmup' or 'cooldown'. */
  unit?: string | null;
  /** The warm-up was passed over, or finished. */
  pastWarmup?: boolean;
  /** So was the cool-down (W-33). */
  pastCooldown?: boolean;
}
const places = new Map<string, LogPlace>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const NOWHERE: LogPlace = {};

export const useLogPlace = (sessionId: string): LogPlace => useSyncExternalStore(subscribe, () => places.get(sessionId) ?? NOWHERE);

export function setLogPlace(sessionId: string, change: LogPlace) {
  places.set(sessionId, { ...places.get(sessionId), ...change });
  emit();
}

/** Whether one set at a time has the screen right now: then there are no tabs and no bar under it. */
let focus = false;
export function setFocusView(on: boolean) {
  if (on === focus) return;
  focus = on;
  emit();
}
export const useFocusView = () => useSyncExternalStore(subscribe, () => focus);
