import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { setsCsv } from '../db/csv';
import { formatDate, todayLocal } from '../db/dates';
import { ListRow } from '../ui/components';
import { db } from '../db/db';
import {
  BackupError,
  backupFileName,
  backupParts,
  exportData,
  getLastBackup,
  markBackedUp,
  readBackup,
  remindsBackup,
  restoreBackup,
  setRemindsBackup,
  type BackupFile,
  type BackupSummary,
} from '../db/backup';

/** "Sun 20 Dec", like every other date in the app. */
const formatDay = (ms: number | string) => formatDate(todayLocal(new Date(ms)));

/** Desktop browsers without file sharing: save the file as a download. */
function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Settings section: Back up data, Restore from backup, Last backup (W-07). */
export function BackupSection() {
  const last = useLiveQuery(() => getLastBackup(db), []);
  const reminds = useLiveQuery(() => remindsBackup(db), []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, setPending] = useState<{ backup: BackupFile; summary: BackupSummary } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  // Two taps on purpose: the iPhone share sheet only opens straight from a tap,
  // so the file is prepared first and shared by the second tap with no waiting in between.
  const [ready, setReady] = useState<File | null>(null);

  const backUp = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await exportData(db);
      const file = new File(backupParts(data), backupFileName(), { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        setReady(file);
      } else {
        download(file);
        await markBackedUp(db);
        setMessage({ text: 'Backup downloaded. Keep the file somewhere safe.' });
      }
    } catch (e) {
      setMessage({ text: `Backup failed: ${String(e instanceof Error ? e.message : e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };

  const [sheet, setSheet] = useState<File | null>(null);
  const makeCsv = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const file = new File([await setsCsv(db)], `rep-record-sets-${todayLocal()}.csv`, { type: 'text/csv' });
      if (navigator.canShare?.({ files: [file] })) setSheet(file);
      else {
        download(file);
        setMessage({ text: 'Spreadsheet downloaded.' });
      }
    } catch (e) {
      setMessage({ text: `The spreadsheet could not be made: ${String(e instanceof Error ? e.message : e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };
  const shareCsv = (file: File) => {
    navigator
      .share({ files: [file], title: file.name })
      .then(() => setSheet(null))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setSheet(null);
        download(file);
      });
  };

  const share = (file: File) => {
    navigator
      .share({ files: [file], title: file.name })
      .then(async () => {
        await markBackedUp(db);
        setReady(null);
        setMessage({ text: 'Backup saved.' });
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') {
          setMessage({ text: 'Not saved. Tap Save backup file to try again.' });
        } else {
          // Sharing isn't possible here: save the same file as a download instead.
          setReady(null);
          download(file);
          void markBackedUp(db);
          setMessage({ text: 'Sharing did not work here, so the backup was downloaded instead. Keep the file somewhere safe.' });
        }
      });
  };

  const picked = async (f: File | undefined) => {
    if (picker.current) picker.current.value = '';
    if (!f) return;
    setMessage(null);
    try {
      setPending(readBackup(await f.text(), db.verno));
    } catch (e) {
      setPending(null);
      setMessage({ text: e instanceof BackupError ? e.message : "This file can't be read.", error: true });
    }
  };

  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await restoreBackup(db, pending.backup);
      setMessage({ text: `Restored the backup from ${formatDay(pending.summary.exportedAt)}.` });
    } catch (e) {
      setMessage({ text: `Nothing was changed: the backup could not be restored (${String(e instanceof Error ? e.message : e)}).`, error: true });
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  const s = pending?.summary;
  return (
    <section aria-label="Backup">
      <h2 className="ui-section-label">Backup</h2>
      <p className="small-print muted">Your data is only on this phone. Save a backup to Files or iCloud Drive now and then.</p>
      <p className="backup-last"><span>Last backup</span> <strong>{last === undefined ? '…' : last === null ? 'Never' : formatDay(last)}</strong></p>
      <div className="backup-actions">
        {ready ? (
          <>
            <button className="btn-primary" onClick={() => share(ready)}>Save backup file</button>
            <p className="small-print muted">Then choose Save to Files (or iCloud Drive, AirDrop, Mail).</p>
          </>
        ) : (
          <button className="btn-primary" onClick={backUp} disabled={busy}>Back up now</button>
        )}
        <button className="btn-secondary" onClick={() => picker.current?.click()} disabled={busy}>Restore from backup</button>
      </div>
      <label className="switch-row switch-label">
        <input type="checkbox" checked={reminds ?? true} onChange={(e) => void setRemindsBackup(db, e.target.checked)} />
        <span>
          Remind me to back up
          <span className="switch-note">On Home, when the last backup is over a week old.</span>
        </span>
      </label>
      <input
        ref={picker}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => void picked(e.target.files?.[0])}
      />
      {s && (
        <div className="banner restore-confirm" role="alertdialog" aria-label="Confirm restore">
          <p>
            Backup from {formatDay(s.exportedAt)}: {s.exercises} exercises, {s.workouts} workouts, {s.sets} sets.
          </p>
          <p>
            <strong>This replaces all data on this phone.</strong>
          </p>
          <div className="button-row two">
            <button className="btn-danger" onClick={restore} disabled={busy}>
              Replace my data
            </button>
            <button className="btn-secondary" onClick={() => setPending(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <ListRow
        title={sheet ? 'Save spreadsheet file' : 'Export sets as a spreadsheet (CSV)'}
        caption="For Numbers or Excel. Only the backup above can restore the app."
        onClick={() => !busy && (sheet ? shareCsv(sheet) : void makeCsv())}
      />
      {message && (
        <p className={message.error ? 'error' : 'small-print'} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
