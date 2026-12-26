import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Exercise, type ExerciseKind, type PlanExercise, type Session, type SetLog, type SetPart } from '../db/db';
import { adjustSet, deleteSet, logSet, prefillFor, setToFailure, totalReps, undoDeleteSet, updateSetParts, type Prefill } from '../db/logging';
import { formatWeight, stepWeight, type Unit } from '../db/units';
import { formatTargets } from '../format';
import { adviceLine, cardAdviceFor, isActionable } from '../db/progression';
import type { LoggingPrefs } from '../db/prefs';
import { marksBefore, recordSets } from '../db/stats';
import { readySound, stopRest } from '../rest';
import { toast } from '../ui/overlays';
import { attempt } from './common';

export const EMPTY: SetPart = { weightLb: null, reps: null, seconds: null };

/** "135 lb × 8", "+25 lb × 8", "12 reps", "60 s"; several parts joined with →. */
export function partsText(parts: SetPart[], kind: ExerciseKind, unit: Unit): string {
  return parts
    .map((p) => {
      if (kind === 'activity') return `${Math.round((p.seconds ?? 0) / 60)} min`;
      if (kind === 'timed') return `${p.seconds ?? '–'} s`;
      if (kind === 'bodyweight') return p.weightLb ? `+${formatWeight(p.weightLb, unit)} × ${p.reps ?? '–'}` : `${p.reps ?? '–'} reps`;
      return `${p.weightLb === null ? '–' : formatWeight(p.weightLb, unit)} × ${p.reps ?? '–'}`;
    })
    .join(' → ');
}

export function wholeOrNull(text: string): number | null {
  const v = Number(text.trim());
  return Number.isInteger(v) && v > 0 ? v : null;
}

/**
 * Typed-but-unlogged numbers and added rows, kept for the life of the app so
 * they survive leaving the logging screen (for example to look at History)
 * and coming back. Keyed by workout, plan slot and exercise.
 */
const kept = new Map<string, { drafts: Map<string, SetPart>; rows: number }>();
function draftsFor(key: string) {
  let d = kept.get(key);
  if (!d) kept.set(key, (d = { drafts: new Map(), rows: 0 }));
  return d;
}

/** Rows an exercise shows: its target sets, any logged past them, and the ones added by hand. */
export function rowsOf(sessionId: string, entry: PlanExercise, exerciseId: string, logs: SetLog[]): number {
  const maxLogged = logs.reduce((m, l) => Math.max(m, l.setNumber), 0);
  return Math.max(entry.targetSets, maxLogged, kept.get(`${sessionId}:${entry.id}:${exerciseId}`)?.rows ?? 0);
}

/** One more set than it shows now. */
export function addRow(sessionId: string, entry: PlanExercise, exerciseId: string, logs: SetLog[]) {
  draftsFor(`${sessionId}:${entry.id}:${exerciseId}`).rows = rowsOf(sessionId, entry, exerciseId, logs) + 1;
}

/**
 * Everything the sets of one exercise in one workout can do (W-06, W-31):
 * numbers filled in from last time, logging, changing and deleting a set, and
 * the advice. Shared by the cards with every set and by one set at a time, so
 * the two always agree.
 */
export function useSets(props: { session: Session; entry: PlanExercise; exercise: Exercise; logs: SetLog[]; unit: Unit; prefs: LoggingPrefs; onLogged?: (setNumber: number) => void }) {
  const { session, entry, exercise, logs, unit, prefs } = props;
  const kind = exercise.kind;
  const prefill = useLiveQuery(() => prefillFor(db, session.id, exercise.id, 30), [session.id, exercise.id]);
  // W-21: today's aim from last time, then next time's advice once today's aim is logged.
  // A live query, so it updates by itself after every tick (R-06.8).
  const progress = useLiveQuery(
    () => (kind === 'weight' ? cardAdviceFor(db, session.id, exercise.id, entry, session.date, unit) : null),
    [session.id, session.date, exercise.id, entry.targetSets, entry.repMin, entry.repMax, kind, unit],
  );
  // R-06.9: the card speaks only when there is something to do.
  const advice = progress && isActionable(progress.advice) ? progress : null;
  const adviceText = advice ? adviceLine(advice.advice, unit, advice.when) : null;
  const store = draftsFor(`${session.id}:${entry.id}:${exercise.id}`);
  const drafts = useRef(store.drafts);
  const [, rerender] = useState(0);
  const addSet = () => {
    addRow(session.id, entry, exercise.id, logs);
    rerender((x) => x + 1);
  };
  /** A message, and the set it is about: it shows under that set, where you just tapped (W-31). */
  const [problem, setProblem] = useState<{ text: string; set: number | null } | null>(null);
  const setError = (text: string | null, set: number | null = null) => setProblem(text === null ? null : { text, set });
  // Records as they happen (W-31): what this exercise stood at before today.
  const before = useLiveQuery(() => (kind === 'weight' ? marksBefore(db, session.id, exercise.id) : null), [session.id, exercise.id, kind]);
  const recordsHere = recordSets(before ?? null, logs);
  /** The bar's weight for the plates line, or 0 when this exercise has no plates to show. */
  const barLb = kind === 'weight' && exercise.equipment.trim().toLowerCase() === 'barbell' ? prefs.barLb : 0;

  const byNumber = new Map(logs.map((l) => [l.setNumber, l]));
  const rows = rowsOf(session.id, entry, exercise.id, logs);
  const draftKey = (n: number) => `${exercise.id}:${n}`;

  /**
   * What a row holds now: the logged set, else the typed draft, else the
   * pre-fill from last time. With no history (first time) an untouched row
   * copies the set above it, so set 2 onward is still one tap.
   */
  const partsOf = (n: number, lastTime = prefill): SetPart[] => {
    const log = byNumber.get(n);
    if (log) return log.parts;
    const d = drafts.current.get(draftKey(n));
    if (d) return [d];
    const p: Prefill | undefined = lastTime?.[n - 1];
    if (p) {
      // After a failure last time there may be nothing to copy: aim for the plan's target
      // (for timed exercises repMax is seconds).
      const failed = p.last.toFailure && kind !== 'activity';
      const reps = p.reps ?? (failed && kind !== 'timed' ? entry.repMax : null);
      const seconds = p.seconds ?? (failed && kind === 'timed' ? entry.repMax : null);
      return [{ weightLb: p.weightLb, reps, seconds }];
    }
    if (n > 1) {
      const above = partsOf(n - 1, lastTime);
      return [{ ...above[0], reps: above[0].reps === null ? null : totalReps(above) }];
    }
    return [EMPTY];
  };

  const run = (fn: () => Promise<unknown>, set: number | null = null) => attempt(fn, (m) => setError(m, set));

  /** One ± tap on part i of a row: on a logged set it changes the saved value; on an unlogged row, the draft. */
  const stepRow = (n: number, change: (p: SetPart) => SetPart, i = 0) => {
    const log = byNumber.get(n);
    if (log) return run(() => adjustSet(db, log.id, change, i), n);
    // Last time's numbers are still on their way: a step from nothing would wipe them out.
    if (prefill === undefined && !drafts.current.has(draftKey(n))) return;
    return setRow(n, change(partsOf(n)[0]));
  };

  /**
   * Save new numbers for a row: straight to the database if logged, else into the draft.
   * With a part index only that part of a weight-changed set changes; without one the set becomes this one part.
   */
  const setRow = (n: number, part: SetPart, i?: number) => {
    const log = byNumber.get(n);
    if (log) return run(() => updateSetParts(db, log.id, i === undefined ? [part] : log.parts.map((p, j) => (j === i ? part : p))), n);
    drafts.current.set(draftKey(n), part);
    if (problem?.set === n) setProblem(null);
    rerender((x) => x + 1);
    return Promise.resolve(true);
  };

  /** One ± tap on the weight. A bodyweight exercise steps down to no added weight at all. */
  const stepWeightRow = (n: number, d: 1 | -1, i?: number) =>
    stepRow(n, (p) => {
      const w = stepWeight(p.weightLb, d, unit);
      return { ...p, weightLb: kind === 'bodyweight' && w === 0 ? null : w };
    }, i);
  /** The first − or + on an empty box starts from the target, not from zero (W-31). */
  const stepFrom = (v: number | null, d: number, least: number) => (v === null ? Math.max(least, entry.repMin) : Math.max(least, v + d));

  /**
   * W-28 answer 5: "Use 140 lb" puts today's advised weight (add weight or reset)
   * on this exercise's rows not logged yet. Shown only while it would change something.
   */
  const advisedLb = advice && advice.when === 'Today' && (advice.advice.kind === 'weight' || advice.advice.kind === 'reset') ? (advice.advice.useLb ?? advice.advice.nextLb) : null;
  const openRows = Array.from({ length: rows }, (_, i) => i + 1).filter((n) => !byNumber.has(n));
  const useLb = advisedLb !== null && openRows.some((n) => partsOf(n)[0].weightLb !== advisedLb) ? advisedLb : null;
  const applyAdvice = () => {
    if (useLb === null) return;
    for (const n of openRows) drafts.current.set(draftKey(n), { ...partsOf(n)[0], weightLb: useLb });
    rerender((x) => x + 1);
  };

  const log = async (n: number, given?: SetPart[], extraFields: { toFailure?: boolean } = {}) => {
    readySound(); // straight from the tap, or iPhone won't let the end of the rest make a sound
    // A quick tap can beat last time's numbers to the screen: wait for them instead of calling the set empty.
    const parts = given ?? partsOf(n, prefill ?? (await prefillFor(db, session.id, exercise.id, 30)));
    const ok = await run(
      () => logSet(db, { sessionId: session.id, exerciseId: exercise.id, planExerciseId: entry.id, setNumber: n, parts, ...extraFields }),
      n,
    );
    if (ok) {
      props.onLogged?.(n);
      drafts.current.delete(draftKey(n));
    }
    return ok;
  };

  /** A weight change or a failed set: change set n, logging it if it wasn't. */
  const change = (n: number, parts: SetPart[], failed: boolean) => {
    const existing = byNumber.get(n);
    return existing
      ? run(async () => {
          await updateSetParts(db, existing.id, parts);
          if (failed) await setToFailure(db, existing.id, true);
        })
      : log(n, parts, failed ? { toFailure: true } : {});
  };

  const removeSet = (setId: string, n: number) =>
    run(async () => {
      const gone = await deleteSet(db, setId);
      if (!gone) return;
      // Taking back the set just done takes back its rest too.
      const others = await db.setLogs.where('sessionId').equals(session.id).toArray();
      if (!others.some((l) => l.loggedAt > gone.loggedAt)) stopRest(session.id);
      toast(`Set ${n} of ${exercise.name} deleted`, { label: 'Undo', run: () => void run(() => undoDeleteSet(db, gone)) });
    }, n);

  /** The same set last time, if there was one. */
  const lastSet = (n: number) => prefill?.[n - 1]?.last;
  const lastLine = (n: number) => {
    const p = lastSet(n);
    if (!p) return n === 1 && !prefill?.length ? `target ${formatTargets(entry, kind, unit)}` : '';
    const bits = [`last: ${partsText(p.parts, kind, unit)}`];
    if (p.difficulty !== null) bits.push(`${p.difficulty}/10`);
    if (p.toFailure) bits.push('to failure');
    return bits.join(', ');
  };

  return {
    kind, prefill, advice, adviceText, addSet, problem, setProblem, setError, recordsHere, barLb, byNumber, rows, openRows,
    partsOf, run, stepRow, setRow, stepWeightRow, stepFrom, useLb, applyAdvice, log, change, removeSet, lastSet, lastLine,
    repHint: entry.repMin === entry.repMax ? `${entry.repMin}` : `${entry.repMin}–${entry.repMax}`,
  };
}
