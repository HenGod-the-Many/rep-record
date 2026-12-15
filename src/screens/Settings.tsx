import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { weekdayName } from '../db/dates';
import { getWeekStart, setWeekStart } from '../db/schedule';
import { getUnit, setUnit, type Unit } from '../db/units';
import { DEFAULT_LEVEL, getJump, getLevel, JUMPS, setJump, setLevel, type Level } from '../db/progression';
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

/** W-28: how strictly the advice decides when to add weight, with what each level means. */
const LEVEL_CHOICES: { value: Level; label: string; meaning: string }[] = [
  { value: 'off', label: 'Off', meaning: 'No advice. The 1-rep max forecast stays on History.' },
  { value: 'conservative', label: 'Conservative', meaning: 'Add weight after 2 sessions in a row at the top of the range, effort 8 or less. 2.5% upper body, 5% lower body.' },
  { value: 'standard', label: 'Standard', meaning: 'Add weight after 1 session at the top of the range, effort 9 or less. 2.5% upper body, 5% lower body.' },
  { value: 'aggressive', label: 'Aggressive', meaning: 'Add weight after 1 session at the top of the range, any effort short of failure. 5% upper body, 10% lower body.' },
];

function ProgressionSection({ unit }: { unit: Unit }) {
  const level = useLiveQuery(() => getLevel(db), []);
  const jump = useLiveQuery(() => getJump(db, unit), [unit]);
  const current = LEVEL_CHOICES.find((c) => c.value === (level ?? DEFAULT_LEVEL))!;
  return (
    <>
      <div className="field" role="group" aria-label="Progression">
        <span>Progression advice: when to add weight</span>
        <div className="segmented four">
          {LEVEL_CHOICES.map((c) => (
            <button key={c.value} className={current.value === c.value ? 'active' : ''} aria-pressed={current.value === c.value} onClick={() => setLevel(db, c.value)}>
              {c.label}
            </button>
          ))}
        </div>
        <p className="ui-caption">
          {current.meaning}
          {current.value !== 'off' && ' A reset about 10% lighter is suggested after a stall.'}
        </p>
      </div>
      {current.value !== 'off' && (
        <div className="field" role="group" aria-label="Smallest weight jump">
          <span>Smallest weight jump you can make</span>
          <div className="segmented two">
            {JUMPS[unit].map((j) => (
              <button key={j} className={jump === j ? 'active' : ''} aria-pressed={jump === j} onClick={() => setJump(db, unit, j)}>
                {j} {unit}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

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
      <ProgressionSection unit={unit ?? 'lb'} />
      <BodyMetricsSection />
      <BackupSection />
      <ScreenCheck />
    </div>
  );
}
