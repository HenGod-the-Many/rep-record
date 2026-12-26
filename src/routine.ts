import type { WarmupMove } from './db/db';

/**
 * Going through a routine one move at a time (W-33): the steps, and the clock
 * that runs through them. Nothing here draws or makes a sound. `cueFor` is the
 * sentence for a step, on its own so a voice can read it out later.
 */

/** Time to get into a timed move, or to change sides. */
export const LEAD_SECONDS = 5;
/** What a rep takes, for "about 6 min". */
const REP_SECONDS = 3;

export interface Step {
  /** Which tick it belongs to: round r's move i is r * moves.length + i. */
  position: number;
  move: WarmupMove;
  round: number;
  /** A timed move done on each side is two steps. */
  side: 1 | 2 | null;
  /** The clock before it: rest, getting ready, or changing sides. 0 = none. */
  lead: number;
  /** The last step of its move: finishing it ticks the move. */
  ends: boolean;
}

export interface RoutineLike {
  moves: WarmupMove[];
  rounds?: number;
  restSeconds?: number;
}

export function stepsOf({ moves, rounds = 1, restSeconds = 0 }: RoutineLike): Step[] {
  const out: Step[] = [];
  for (let r = 0; r < rounds; r++) {
    moves.forEach((move, i) => {
      const position = r * moves.length + i;
      const rest = position === 0 ? 0 : restSeconds;
      if (move.seconds === null) out.push({ position, move, round: r + 1, side: null, lead: rest, ends: true });
      else {
        const lead = Math.max(rest, LEAD_SECONDS);
        if (move.eachSide) out.push({ position, move, round: r + 1, side: 1, lead, ends: false }, { position, move, round: r + 1, side: 2, lead: LEAD_SECONDS, ends: true });
        else out.push({ position, move, round: r + 1, side: null, lead, ends: true });
      }
    });
  }
  return out;
}

/** How long it takes, in seconds: the clocks, and a fair guess for the reps. */
export const routineSeconds = (r: RoutineLike): number =>
  stepsOf(r).reduce((n, s) => n + s.lead + (s.move.seconds ?? (s.move.reps ?? 0) * REP_SECONDS * (s.move.eachSide ? 2 : 1)), 0);

export const aboutRoutine = (r: RoutineLike): string => `about ${Math.max(1, Math.round(routineSeconds(r) / 60))} min`;

const seconds = (n: number) => (n % 60 === 0 && n >= 60 ? `${n / 60} ${n === 60 ? 'minute' : 'minutes'}` : `${n} seconds`);

/** "Arm circles, 30 seconds", "Open books, 5 each side", "Other side, 30 seconds". */
export function cueFor(s: Step): string {
  if (s.side === 2) return `Other side, ${seconds(s.move.seconds!)}`;
  if (s.move.seconds !== null) return `${s.move.name}, ${seconds(s.move.seconds)}${s.side ? ' each side' : ''}`;
  return `${s.move.name}, ${s.move.reps}${s.move.eachSide ? ' each side' : ` ${s.move.reps === 1 ? 'rep' : 'reps'}`}`;
}

/* ---------- the clock ---------- */

/**
 * Where you are. `wait`: a timed step not begun. `lead`: the short clock before a
 * step. `work`: doing it; a rep move has no clock. A clock is the time it ends,
 * so it stays right if the phone was busy; paused, it is what was left.
 */
export interface Playing {
  at: number;
  phase: 'wait' | 'lead' | 'work';
  endsAt: number | null;
  pausedMs: number | null;
}

/** Coming back this long after a clock ran out: the phone was locked or away, so nothing goes on by itself. */
export const AWAY_MS = 2500;

/** Arriving at a step. `go`: someone just tapped, or the step before ran out, so its clock may start. */
export function arrive(steps: Step[], at: number, now: number, go: boolean): Playing {
  const s = steps[at];
  if (!s) return { at, phase: 'work', endsAt: null, pausedMs: null };
  if (go && s.lead > 0) return { at, phase: 'lead', endsAt: now + s.lead * 1000, pausedMs: null };
  return { at, phase: s.move.seconds === null ? 'work' : 'wait', endsAt: null, pausedMs: null };
}

/** Begin the step now: from waiting, or cutting its lead short. */
export function begin(steps: Step[], p: Playing, now: number): Playing {
  const secs = steps[p.at]?.move.seconds ?? null;
  return { at: p.at, phase: 'work', endsAt: secs === null ? null : now + secs * 1000, pausedMs: null };
}

export const pausePlaying = (p: Playing, now: number): Playing => (p.endsAt === null ? p : { ...p, endsAt: null, pausedMs: Math.max(0, p.endsAt - now) });
export const resumePlaying = (p: Playing, now: number): Playing => (p.pausedMs === null ? p : { ...p, endsAt: now + p.pausedMs, pausedMs: null });

/** Milliseconds left on the clock; null when there is none. */
export const leftOf = (p: Playing, now: number): number | null => p.pausedMs ?? (p.endsAt === null ? null : Math.max(0, p.endsAt - now));

export interface Tick {
  next: Playing;
  /** A step was finished by the clock: its tick, if it ends the move. */
  finished?: Step;
  /** A sound to make: a move starts, or one ends. */
  sound?: 'go' | 'end';
}

/** What the clock running out does. Null while it has time left. */
export function tick(steps: Step[], p: Playing, now: number): Tick | null {
  if (p.endsAt === null || now < p.endsAt) return null;
  const away = now - p.endsAt > AWAY_MS;
  if (p.phase === 'lead') {
    if (away) return { next: arrive(steps, p.at, now, false) };
    return { next: begin(steps, p, p.endsAt), sound: 'go' };
  }
  return { next: arrive(steps, p.at + 1, now, !away), finished: steps[p.at], sound: away ? undefined : 'end' };
}

/**
 * Where to go on after leaving the screen: the move after the last one ticked, so
 * one you passed over is not brought back. After the final move, the first one
 * still open; past the end when all are done.
 */
export function firstOpen(steps: Step[], checked: number[]): number {
  const done = new Set(checked);
  const last = Math.max(-1, ...checked);
  const after = steps.findIndex((s) => s.position > last);
  if (after >= 0) return after;
  const open = steps.findIndex((s) => !done.has(s.position));
  return open < 0 ? steps.length : open;
}
