import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { weekdayLongName } from '../db/dates';
import { getWeekStart, setWeekStart } from '../db/schedule';
import { getUnit, setUnit, type Unit } from '../db/units';
import { DEFAULT_LEVEL, getJump, getLevel, JUMPS, setJump, setLevel, type Level } from '../db/progression';
import { listMetrics } from '../db/body';
import { barShown, BARS, barToLb, getLoggingPrefs, REST_CHOICES, restLabel, setLoggingPref } from '../db/prefs';
import { fitsByItself, setFitsByItself } from '../db/routines';
import { navigate } from '../router';
import { COLORS, setColor, setThemeChoice, useColor, useThemeChoice, type ThemeChoice } from '../theme';
import { ChoiceRow, type RowChoice } from '../ui/ChoiceRow';
import { ListRow, Note, Plate, SegmentedSwitch } from '../ui/components';
import { Header } from './common';
import { BackupSection } from './Backup';
import { BodyMetricsSection } from './Body';
import { ScreenCheck } from './ScreenCheck';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** W-28: how strictly the advice decides when to add weight, with what each level means. */
const LEVELS: RowChoice<Level>[] = [
  { value: 'off', label: 'Off', meaning: 'No advice. The 1-rep max forecast stays on History.' },
  { value: 'conservative', label: 'Conservative', meaning: 'After 2 workouts in a row at the top of the range, effort 8 or less. Adds 2.5% upper body, 5% lower body.' },
  { value: 'standard', label: 'Standard', meaning: 'After 1 workout at the top of the range, effort 9 or less. Adds 2.5% upper body, 5% lower body.' },
  { value: 'aggressive', label: 'Aggressive', meaning: 'After 1 workout at the top of the range, any effort short of failure. Adds 5% upper body, 10% lower body.' },
];

/** The five colours (W-32), each drawn as its own plate, and what the one you chose looks like. */
function ColorSection() {
  const color = useColor();
  const theme = useThemeChoice();
  return (
    <>
      <section aria-label="Color">
        <h2 className="ui-section-label">Color</h2>
        <div className="colors" role="radiogroup" aria-label="Color">
          {COLORS.map((c) => (
            <button key={c.value} role="radio" aria-checked={color === c.value} onClick={() => setColor(c.value)}>
              <span className="color-disc" data-color={c.value} />
              <span>{c.label}</span>
            </button>
          ))}
        </div>
        {/* Only a picture: the real ones are on Home. */}
        <div className="color-look" aria-hidden="true">
          <Plate><span className="plate-hub">Start</span></Plate>
          <div>
            <span className="color-done">Done</span>
            <Note>Felt strong</Note>
          </div>
        </div>
      </section>
      <section aria-label="Light or dark">
        <h2 className="ui-section-label">Light or dark</h2>
        <SegmentedSwitch label="Light or dark" options={THEMES} value={theme} onChange={setThemeChoice} />
        <p className="ui-caption">Auto follows your phone.</p>
      </section>
    </>
  );
}

/** While you train (W-31): rest timer, screen, plates, and the advice (W-28). */
function WorkoutSection({ unit }: { unit: Unit }) {
  const prefs = useLiveQuery(() => getLoggingPrefs(db), []);
  const level = useLiveQuery(() => getLevel(db), []) ?? DEFAULT_LEVEL;
  const jump = useLiveQuery(() => getJump(db, unit), [unit]);
  const fit = useLiveQuery(() => fitsByItself(db), []);
  if (!prefs) return null;
  const canStayOn = 'wakeLock' in navigator;
  const bar = prefs.barLb > 0 ? barShown(prefs.barLb, unit) : 0;
  const bars = [...new Set([...BARS[unit], bar])].filter((b) => b > 0);
  const rests = [...new Set([...REST_CHOICES, prefs.restSeconds])].sort((a, b) => a - b);
  return (
    <section aria-label="During a workout">
      <h2 className="ui-section-label">During a workout</h2>
      <ChoiceRow
        title="Rest timer"
        about="Starts when you finish a set. An exercise can have its own rest: open it in the Library, then Edit."
        choices={rests.map((s) => ({ value: s, label: restLabel(s) }))}
        value={prefs.restSeconds}
        onChange={(s) => void setLoggingPref(db, 'restSeconds', s)}
      />
      {prefs.restSeconds > 0 && (
        <label className="switch-row switch-label">
          <input type="checkbox" checked={prefs.restSound} onChange={(e) => setLoggingPref(db, 'restSound', e.target.checked)} />
          <span>
            Sound when rest ends
            <span className="switch-note">Only while Rep Record is open on the screen.</span>
          </span>
        </label>
      )}
      <ChoiceRow
        title="Warm-ups and cool-downs"
        about="A workout can always have its own: open it in the Library, under Options."
        choices={[
          { value: 'fit', label: 'The ones that fit', meaning: 'Picked by what the workout trains. You can skip one with a tap.' },
          { value: 'picked', label: 'Only the ones I pick', meaning: 'A workout with none picked starts with its first exercise.' },
        ]}
        value={fit === undefined ? undefined : fit ? 'fit' : 'picked'}
        onChange={(v) => void setFitsByItself(db, v === 'fit')}
      />
      {canStayOn && (
        <label className="switch-row switch-label">
          <input type="checkbox" checked={prefs.keepAwake} onChange={(e) => setLoggingPref(db, 'keepAwake', e.target.checked)} />
          <span>Keep the screen on</span>
        </label>
      )}
      <ChoiceRow
        title="Plates to show"
        about="On barbell lifts, what to put on each side of the bar."
        choices={[{ value: 0, label: 'Off' }, ...bars.map((b) => ({ value: b, label: `${b} ${unit} bar` }))]}
        value={bar}
        onChange={(b) => void setLoggingPref(db, 'barLb', b === 0 ? 0 : barToLb(b, unit))}
      />
      <ChoiceRow title="Advice on adding weight" about="After a stall it suggests a reset 10 to 15% lighter." choices={LEVELS} value={level} onChange={(l) => void setLevel(db, l)} />
      {level !== 'off' && (
        <ChoiceRow
          title="Smallest weight jump"
          about="The least you can add with the plates and dumbbells you have."
          choices={JUMPS[unit].map((j) => ({ value: j, label: `${j} ${unit}` }))}
          value={jump}
          onChange={(j) => void setJump(db, unit, j)}
        />
      )}
    </section>
  );
}

export function Settings() {
  const weekStart = useLiveQuery(() => getWeekStart(db), []);
  const unit = useLiveQuery(() => getUnit(db), []);
  const on = useLiveQuery(async () => (await listMetrics(db)).filter((m) => m.alwaysOn || m.enabled).length, []);
  return (
    <div className="screen settings">
      <Header title="Settings" back="/today" />
      <ColorSection />
      <WorkoutSection unit={unit ?? 'lb'} />
      <section aria-label="Units and week">
        <h2 className="ui-section-label">Units and week</h2>
        <ChoiceRow
          title="Weights in"
          about="Changes only what you see. Nothing you logged is altered."
          choices={[{ value: 'lb', label: 'Pounds', meaning: 'lb' }, { value: 'kg', label: 'Kilograms', meaning: 'kg' }]}
          value={unit}
          onChange={(u) => void setUnit(db, u as Unit)}
        />
        <ChoiceRow title="Week starts on" choices={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: weekdayLongName(d) }))} value={weekStart} onChange={(d) => void setWeekStart(db, d)} />
        <ListRow quiet title="Body measurements" end={on === undefined ? '' : `${on} on`} onClick={() => navigate('/settings/body')} />
      </section>
      <BackupSection />
      <ScreenCheck />
    </div>
  );
}

/** Settings, Body measurements: which ones to keep track of, and your own. */
export function BodySettings({ back = '/settings' }: { back?: string }) {
  return (
    <div className="screen">
      <Header title="Body measurements" back={back} />
      <BodyMetricsSection />
    </div>
  );
}
