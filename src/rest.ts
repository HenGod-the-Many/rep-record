import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * The rest timer (W-31). It keeps the time the rest ends, not a count, so it
 * stays right when the phone sleeps or the app is closed and reopened. Kept
 * outside the database on purpose: it is over in minutes and is no part of
 * your training record.
 */
export interface Rest {
  sessionId: string;
  /** What was just done, e.g. "Bench press". */
  label: string;
  startedAt: number;
  endsAt: number;
}

const KEY = 'restTimer';
/** How long "Rest over" stays after the end. */
export const OVER_MS = 60_000;

let current: Rest | null = read();
const listeners = new Set<() => void>();

function read(): Rest | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Rest | null;
    return r && typeof r.endsAt === 'number' && typeof r.sessionId === 'string' && r.endsAt + OVER_MS > Date.now() ? r : null;
  } catch {
    return null;
  }
}

function set(r: Rest | null) {
  current = r;
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r));
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode or full storage: the timer still runs while the app is open.
  }
  listeners.forEach((l) => l());
}

export function startRest(sessionId: string, label: string, seconds: number, now = Date.now()) {
  if (seconds <= 0) return;
  set({ sessionId, label, startedAt: now, endsAt: now + seconds * 1000 });
}

export function stopRest(sessionId?: string) {
  if (current && (!sessionId || current.sessionId === sessionId)) set(null);
}

/** 15 seconds more or less. Taking away the last seconds ends the rest now. */
export function adjustRest(seconds: number, now = Date.now()) {
  if (!current) return;
  // After the end, more time counts from now.
  const base = Math.max(current.endsAt, now);
  set({ ...current, endsAt: Math.max(now, base + seconds * 1000) });
}

export const getRest = () => current;

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** The running rest and the milliseconds left (negative once it is over), updated as it runs. */
export function useRest(): { rest: Rest; leftMs: number } | null {
  const rest = useSyncExternalStore(subscribe, getRest);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!rest) return;
    setNow(Date.now());
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t > rest.endsAt + OVER_MS) stopRest(rest.sessionId);
    };
    const id = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [rest]);
  return rest ? { rest, leftMs: rest.endsAt - Math.max(now, rest.startedAt) } : null;
}

/* ---------- sound ---------- */

let audio: AudioContext | null = null;

/** iPhone only lets sound start from a tap, so the tick that starts a rest also readies the sound. */
export function readySound() {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    // Play over music instead of stopping it, where the phone supports asking.
    if (nav.audioSession) nav.audioSession.type = 'transient';
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => undefined);
  } catch {
    // No sound here; the bar still shows the end of the rest.
  }
}

/** Two short notes, and a buzz on phones that allow it (iPhone doesn't, from a web app). */
export function playRestOver() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    if (!audio || audio.state !== 'running') return;
    const t = audio.currentTime;
    [660, 880].forEach((hz, i) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.35, t + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.16);
      o.connect(g).connect(audio!.destination);
      o.start(t + i * 0.18);
      o.stop(t + i * 0.18 + 0.18);
    });
  } catch {
    // Sound is a bonus, never a reason to fail.
  }
}
