import { useState } from 'react';
import { COLORS } from '../theme';
import { AddButton, DayDot, IconButton, LargeTitle, ListRow, MainAction, MoreMenu, Note, Plate, SecondaryButton, SegmentedSwitch, StatStrip, TextButton } from './components';
import { Icon, ICON_NAMES } from './icons';

/** Dev-only page (#/ui) showing the shared pieces in every colour, for screenshots and review. Not in the real app. */
export function Gallery() {
  const [tab, setTab] = useState<'programs' | 'workouts' | 'exercises' | 'warmups'>('programs');
  const noop = () => undefined;
  return (
    <div className="screen">
      <LargeTitle context="Wednesday 25 November" title="Components" corner={<IconButton icon="sliders" label="Settings" onClick={noop} />} action={<AddButton label="New" onClick={noop} />} />
      {COLORS.map((c) => (
        <section key={c.value} data-color={c.value} style={{ background: 'var(--bg)', color: 'var(--ink)', padding: '12px 0 28px' }}>
          <h2 className="ui-section-label">{c.label}</h2>
          <Plate><button className="plate-hub" onClick={noop}>Start</button></Plate>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', margin: '18px 0' }}>
            <DayDot status="done" /><DayDot status="planned" today /><DayDot status="planned" /><DayDot status="missed" /><DayDot status="rest" /><DayDot status="sick" />
          </div>
          <Note>Bar path felt better today</Note>
          <div style={{ margin: '16px 0' }}><MainAction onClick={noop}>Done</MainAction></div>
          <StatStrip stats={[{ value: 52, caption: 'minutes' }, { value: 19, caption: 'sets' }, { value: '12,400', caption: 'lb lifted' }]} />
          <SegmentedSwitch label={`Library, ${c.label}`} value={tab} onChange={setTab} options={[{ value: 'programs', label: 'Programs' }, { value: 'workouts', label: 'Workouts' }, { value: 'exercises', label: 'Exercises' }, { value: 'warmups', label: 'Warm-ups' }]} />
          <ListRow title="Bench press" caption="Barbell" end="180 lb" onClick={noop} />
          <ListRow quiet title="Weeks in a row" value={6} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', margin: '16px 0' }}>
            <SecondaryButton icon="plus" onClick={noop}>Add exercise</SecondaryButton>
            <TextButton onClick={noop}>Edit</TextButton>
            <TextButton danger onClick={noop}>Remove</TextButton>
            <MoreMenu label={`More, ${c.label}`} items={[{ label: 'Move day', onSelect: noop }, { label: 'Clear day', onSelect: noop, danger: true }]} />
          </div>
        </section>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {ICON_NAMES.map((n) => (
          <span key={n} title={n}><Icon name={n} /></span>
        ))}
      </div>
    </div>
  );
}
