import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { weekdayName } from '../db/dates';
import { getWeekStart, setWeekStart } from '../db/schedule';
import { getUnit, setUnit } from '../db/units';
import { Header } from './common';
import { BackupSection } from './Backup';
import { BodyMetricsSection } from './Body';
import { ScreenCheck } from './ScreenCheck';
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '../theme';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function Settings() {
  const weekStart = useLiveQuery(() => getWeekStart(db), []);
  const unit = useLiveQuery(() => getUnit(db), []);
  const theme = useThemeChoice();
  return (
    <div className="screen">
      <Header title="Settings" back="/today" />
      <div className="field" role="group" aria-label="Appearance">
        <span>Appearance (Auto follows your phone's light or dark setting)</span>
        <div className="segmented">
          {THEMES.map((t) => (
            <button key={t.value} className={theme === t.value ? 'active' : ''} aria-pressed={theme === t.value} onClick={() => setThemeChoice(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="field" role="group" aria-label="Weight unit">
        <span>Weight unit (weights are stored in pounds; switching changes only what you see)</span>
        <div className="segmented two">
          {(['lb', 'kg'] as const).map((u) => (
            <button key={u} className={unit === u ? 'active' : ''} aria-pressed={unit === u} onClick={() => setUnit(db, u)}>
              {u}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>Week starts on (used by "Move within the week" and the calendar)</span>
        <select className="select" value={weekStart ?? 1} onChange={(e) => setWeekStart(db, Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <option key={d} value={d}>
              {weekdayName(d)}
            </option>
          ))}
        </select>
      </label>
      <BodyMetricsSection />
      <BackupSection />
      <ScreenCheck />
    </div>
  );
}
