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
import { barShown, BARS, barToLb, getLoggingPrefs, REST_CHOICES, restLabel, setLoggingPref } from '../db/prefs';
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
          {current.value !== 'off' && ' After a stall it suggests a reset 10–15% lighter.'}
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

/** While you train (W-31): rest timer, screen, plates. */
function LoggingSection({ unit }: { unit: Unit }) {
  const prefs = useLiveQuery(() => getLoggingPrefs(db), []);
  if (!prefs) return null;
  const canStayOn = 'wakeLock' in navigator;
  return (
    <section aria-label="During a workout">
      <h2>During a workout</h2>
      <div className="field" role="group" aria-label="Rest timer">
        <span>Rest timer: starts when you tick a set</span>
        <div className="segmented five">
          {REST_CHOICES.map((s) => (
            <button key={s} className={prefs.restSeconds === s ? 'active' : ''} aria-pressed={prefs.restSeconds === s} onClick={() => setLoggingPref(db, 'restSeconds', s)}>
              {restLabel(s)}
            </button>
          ))}
        </div>
        <p className="ui-caption">An exercise can have its own rest: Library → Exercises, tap it, then Edit.</p>
      </div>
      {prefs.restSeconds > 0 && (
        <label className="switch-label">
          <input type="checkbox" checked={prefs.restSound} onChange={(e) => setLoggingPref(db, 'restSound', e.target.checked)} />
          <span>
            Sound when the rest is over
            <span className="ui-caption switch-note">Only while Rep Record is on the screen. iPhone doesn't let a web app sound in the background.</span>
          </span>
        </label>
      )}
      {canStayOn && (
        <label className="switch-label">
          <input type="checkbox" checked={prefs.keepAwake} onChange={(e) => setLoggingPref(db, 'keepAwake', e.target.checked)} />
          <span>Keep the screen on during a workout</span>
        </label>
      )}
      <div className="field plates-field" role="group" aria-label="Plates">
        <span>Show the plates for each side on barbell lifts</span>
        <div className="segmented">
          <button className={prefs.barLb === 0 ? 'active' : ''} aria-pressed={prefs.barLb === 0} onClick={() => setLoggingPref(db, 'barLb', 0)}>Off</button>
          {BARS[unit].map((b) => {
            const on = prefs.barLb > 0 && barShown(prefs.barLb, unit) === b;
            return (
              <button key={b} className={on ? 'active' : ''} aria-pressed={on} onClick={() => setLoggingPref(db, 'barLb', barToLb(b, unit))}>
                {b} {unit} bar
              </button>
            );
          })}
        </div>
      </div>
    </section>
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
      <LoggingSection unit={unit ?? 'lb'} />
      <BodyMetricsSection />
      <BackupSection />
      <ScreenCheck />
    </div>
  );
}
