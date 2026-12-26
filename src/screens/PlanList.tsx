import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Folder, type Plan } from '../db/db';
import { createPlan } from '../db/plans';
import { createFolder, deleteFolder, duplicateFolder, listFolders, moveFolder, plansInFolder, renameFolder } from '../db/folders';
import { navigate } from '../router';
import { confirmSheet } from '../ui/overlays';
import { attempt, ErrorText, RenameField } from './common';
import { ListRow, MoreMenu, SecondaryButton } from '../ui/components';
import { Icon } from '../ui/icons';
import { LibraryTop, NewSheet } from './Library';
import { programWorkouts } from '../db/schedule';
import { aboutMinutes } from '../db/averages';
import { planPredictions } from '../db/predictions';
import { todayLocal } from '../db/dates';

type Counted = Plan & { count: number; predictedMs?: number; /** The weekdays it is on in your program. */ days?: string };

/** Folders left open, kept while the app runs so coming back from a plan keeps them open. */
const openFolders: Record<string, boolean> = {};

export function PlanList() {
  const data = useLiveQuery(async () => {
    const [folders, entries] = await Promise.all([listFolders(db), db.planExercises.toArray()]);
    const predicted = await planPredictions(db, todayLocal());
    const counts = new Map<string, number>();
    for (const e of entries) counts.set(e.planId, (counts.get(e.planId) ?? 0) + 1);
    const withCount = (ps: Plan[]): Counted[] => ps.map((p) => ({ ...p, count: counts.get(p.id) ?? 0, predictedMs: predicted.get(p.id) }));
    const inFolders = await Promise.all(folders.map(async (f) => ({ folder: f, plans: withCount(await plansInFolder(db, f.id)) })));
    const program = await programWorkouts(db, todayLocal());
    const days = new Map(program.map((p) => [p.planId, p.days]));
    const mine = withCount((await db.plans.bulkGet(program.map((p) => p.planId))).filter((p): p is Plan => !!p && !p.hidden)).map((p) => ({ ...p, days: days.get(p.id) }));
    const loose = withCount(await plansInFolder(db, null)).filter((p) => !days.has(p.id));
    return { inFolders, mine, loose };
  }, []);
  const [adding, setAdding] = useState<'workout' | 'folder' | null>(null);
  const [open, setOpenState] = useState<Record<string, boolean>>(() => ({ ...openFolders }));
  const setOpen = (change: (o: Record<string, boolean>) => Record<string, boolean>) =>
    setOpenState((o) => {
      const next = change(o);
      Object.assign(openFolders, next);
      return next;
    });
  const folders = data?.inFolders ?? [];
  const mine = data?.mine ?? [];
  const loose = data?.loose ?? [];
  return (
    <div className="screen">
      <LibraryTop part="workouts" addLabel="New workout" onAdd={() => setAdding('workout')} />

      {mine.length > 0 && (
        <>
          <h2 className="group-title">In your program</h2>
          <PlanRows plans={mine} />
        </>
      )}
      {folders.length > 0 && <h2 className="group-title">Folders</h2>}
      {folders.map(({ folder, plans }, i) => (
        <FolderGroup
          key={folder.id}
          folder={folder}
          plans={plans}
          open={!!open[folder.id]}
          first={i === 0}
          last={i === folders.length - 1}
          onToggle={() => setOpen((o) => ({ ...o, [folder.id]: !o[folder.id] }))}
          onOpenCopy={(id) => setOpen((o) => ({ ...o, [id]: true }))}
        />
      ))}

      {loose.length > 0 && (mine.length > 0 || folders.length > 0) && <h2 className="group-title">Others</h2>}
      <PlanRows plans={loose} />

      <SecondaryButton onClick={() => setAdding('folder')}>New folder</SecondaryButton>
      {adding === 'workout' && (
        <NewSheet title="New workout" label="New workout name" placeholder="Name, e.g. Push" onCreate={async (name) => navigate(`/plans/${await createPlan(db, name)}`)} onClose={() => setAdding(null)} />
      )}
      {adding === 'folder' && (
        <NewSheet
          title="New folder"
          label="New folder name"
          onCreate={async (name) => {
            const id = await createFolder(db, name);
            setOpen((o) => ({ ...o, [id]: true }));
          }}
          onClose={() => setAdding(null)}
        />
      )}
    </div>
  );
}

function PlanRows({ plans }: { plans: Counted[] }) {
  if (!plans.length) return null;
  return (
    <ul className="list">
      {plans.map((p) => (
        <li key={p.id}>
          <ListRow
            title={p.name}
            caption={`${p.count} exercise${p.count === 1 ? '' : 's'}${p.predictedMs !== undefined ? `, ${aboutMinutes(p.predictedMs)}` : ''}`}
            end={p.days || undefined}
            onClick={() => navigate(`/plans/${p.id}`)}
          />
        </li>
      ))}
    </ul>
  );
}

function FolderGroup(props: {
  folder: Folder;
  plans: Counted[];
  open: boolean;
  first: boolean;
  last: boolean;
  onToggle: () => void;
  onOpenCopy: (id: string) => void;
}) {
  const { folder, plans, open } = props;
  const [renaming, setRenaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) => attempt(fn, setError);

  const remove = async () => {
    const what = plans.length === 0 ? 'It is empty.' : `Its ${plans.length} workout${plans.length === 1 ? '' : 's'} will be kept, outside any folder.`;
    if (!(await confirmSheet({ title: `Delete the folder ${folder.name}?`, body: what, confirm: 'Delete folder', danger: true }))) return;
    await run(() => deleteFolder(db, folder.id));
  };
  const copy = async () => {
    let id = '';
    if (await run(async () => { id = await duplicateFolder(db, folder.id); })) props.onOpenCopy(id);
  };

  return (
    <section className={`folder${open ? ' open' : ''}`}>
      <button className="folder-head" aria-expanded={open} onClick={props.onToggle}>
        <span className="row-main">{folder.name}</span>
        <span className="row-sub">
          {plans.length} workout{plans.length === 1 ? '' : 's'}
        </span>
        <span className="folder-icon"><Icon name="chevron-right" size={18} strong /></span>
      </button>
      {open && (
        <>
          {plans.length === 0 ? (
            <p className="small-print muted">Empty. Open a workout and choose this folder under "Folder".</p>
          ) : (
            <PlanRows plans={plans} />
          )}
          {renaming !== null ? (
            <RenameField label="Folder name" initial={renaming} onSave={(n) => renameFolder(db, folder.id, n)} onClose={() => setRenaming(null)} onError={setError} />
          ) : (
            <div className="folder-actions">
              <MoreMenu
                label={`More for folder ${folder.name}`}
                items={[
                  { label: 'Rename', onSelect: () => setRenaming(folder.name) },
                  { label: 'Duplicate', onSelect: copy },
                  { label: 'Move up', disabled: props.first, onSelect: () => run(() => moveFolder(db, folder.id, -1)) },
                  { label: 'Move down', disabled: props.last, onSelect: () => run(() => moveFolder(db, folder.id, 1)) },
                  { label: 'Delete folder', danger: true, onSelect: remove },
                ]}
              />
            </div>
          )}
          <ErrorText message={error} />
        </>
      )}
    </section>
  );
}
