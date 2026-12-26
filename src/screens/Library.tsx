import { useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { navigate } from '../router';
import { AddButton, LargeTitle, SegmentedSwitch } from '../ui/components';
import { Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';

/**
 * Library (W-20, R-16.5): Programs, Workouts, Exercises, Warm-ups behind one
 * switch. Each part keeps its old route (/splits, /plans, /exercises,
 * /warmups), so old links still work; only the words on screen changed.
 */
export type LibraryPart = 'programs' | 'workouts' | 'exercises' | 'warmups';

export const LIBRARY_PATHS: Record<LibraryPart, string> = {
  programs: '/splits',
  workouts: '/plans',
  exercises: '/exercises',
  warmups: '/warmups',
};

const OPTIONS: { value: LibraryPart; label: string }[] = [
  { value: 'programs', label: 'Programs' },
  { value: 'workouts', label: 'Workouts' },
  { value: 'exercises', label: 'Exercises' },
  { value: 'warmups', label: 'Warm-ups' },
];

const KEY = 'rr-library';

/** The Library tab reopens the part last used. */
export function lastLibraryPath(): string {
  try {
    const v = localStorage.getItem(KEY) as LibraryPart | null;
    return v && v in LIBRARY_PATHS ? LIBRARY_PATHS[v] : LIBRARY_PATHS.programs;
  } catch {
    return LIBRARY_PATHS.programs;
  }
}

function remember(part: LibraryPart) {
  try {
    localStorage.setItem(KEY, part);
  } catch {
    // not kept; the tab falls back to Programs
  }
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The top of every part: what is in the library, + to make a new one, and the switch between the parts. */
export function LibraryTop({ part, addLabel, onAdd }: { part: LibraryPart; addLabel: string; onAdd: () => void }) {
  useEffect(() => remember(part), [part]);
  const has = useLiveQuery(async () => ({ exercises: await db.exercises.filter((e) => !e.archived).count(), workouts: await db.plans.filter((p) => !p.hidden).count() }), []);
  return (
    <>
      <LargeTitle context={has ? `${count(has.exercises, 'exercise')}, ${count(has.workouts, 'workout')}` : ' '} title="Library" action={<AddButton label={addLabel} onClick={onAdd} />} />
      <div className="library-switch">
        <SegmentedSwitch label="Library section" options={OPTIONS} value={part} onChange={(p) => navigate(LIBRARY_PATHS[p], { replace: true })} />
      </div>
    </>
  );
}

/** Make something new: a name, anything else it needs, and Create. */
export function NewSheet({ title, label, placeholder, children, onCreate, onClose }: { title: string; label: string; placeholder?: string; children?: ReactNode; onCreate: (name: string) => Promise<unknown>; onClose: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const create = async () => {
    if (await attempt(() => onCreate(name), setError)) onClose();
  };
  return (
    <Sheet title={title} scroll onClose={onClose}>
      <div className="stack">
        <input data-first aria-label={label} placeholder={placeholder ?? 'Name'} value={name} enterKeyHint="done" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void create()} />
        {children}
        <ErrorText message={error} />
      </div>
      <div className="ui-sheet-actions">
        <button className="btn-primary" onClick={() => void create()}>Create</button>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
