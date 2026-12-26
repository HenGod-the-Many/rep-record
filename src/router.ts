import { useSyncExternalStore } from 'react';

/**
 * Minimal hash router: "#/plans/abc?mode=add" -> { parts: ['plans','abc'], query }.
 * Hash routing works on GitHub Pages without server rewrites.
 */
export interface Route {
  parts: string[];
  query: URLSearchParams;
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  const decode = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s; // malformed %-escape: use it as typed rather than crash
    }
  };
  return { parts: path.split('/').filter(Boolean).map(decode), query: new URLSearchParams(qs) };
}

/**
 * The screens opened so far, so "‹ Back" can go back to the screen it came
 * from (W-31): that keeps the phone's own swipe-back in step, and lets the
 * screen reopen where it was left. `arrival` says how the current screen was
 * reached: 'new' opens at the top, 'back' where it was.
 */
if (typeof window !== 'undefined' && !window.location.hash) window.history.replaceState(null, '', '#/today');
const trail: string[] = typeof window === 'undefined' ? [] : [window.location.hash];
let arrival: 'new' | 'back' = 'new';
/** What our own navigation is about to do; null when the browser moves by itself (a swipe back or forward). */
let intent: 'new' | 'back' | 'replace' | null = null;
/** Where a Back should land, checked on arrival. */
let expected: string | null = null;

function onHashChange() {
  const hash = window.location.hash;
  const how = intent;
  intent = null;
  if (expected !== null && expected !== hash) {
    // The browser's history held something else: go straight to the right screen.
    const to = expected;
    expected = null;
    intent = 'replace';
    trail[trail.length - 1] = hash;
    window.location.replace(to);
    return;
  }
  expected = null;
  if (how === 'replace') trail[trail.length - 1] = hash;
  else if (how === 'new') trail.push(hash);
  else if (trail.length > 1 && trail[trail.length - 2] === hash) trail.pop();
  else trail.push(hash);
  arrival = how === null || how === 'back' ? 'back' : 'new';
}
// Registered before any component subscribes, so `arrival` is right by the time screens render.
if (typeof window !== 'undefined') window.addEventListener('hashchange', onHashChange);

/** How the current screen was reached. */
export const arrivedBy = () => arrival;

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

const currentHash = () => window.location.hash;

export function useRoute(): Route {
  return parse(useSyncExternalStore(subscribe, currentHash));
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, currentHash);
}

/** This screen's own address, for a `back` that is a real step back and not a second copy of the screen. */
export const currentPath = () => window.location.hash.slice(1);

const hashOf = (path: string) => `#${path.startsWith('/') ? path : `/${path}`}`;

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const url = hashOf(path);
  if (url === window.location.hash) return; // no hashchange would follow
  intent = opts.replace ? 'replace' : 'new';
  if (opts.replace) window.location.replace(url);
  else window.location.hash = url;
}

/** Go back to `path`: a real step back when that is the screen before this one, so it reopens where it was left. */
export function goBack(path: string) {
  const url = hashOf(path);
  if (url === window.location.hash) return;
  intent = 'back';
  if (trail.length > 1 && trail[trail.length - 2] === url) {
    expected = url;
    window.history.back();
  } else {
    window.location.hash = url;
  }
}
