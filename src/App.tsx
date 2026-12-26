import { Fragment, useEffect, useRef, useState } from 'react';
import { currentPath, useRoute, navigate } from './router';
import { AddSheet } from './screens/AddSheet';
import { ExerciseList } from './screens/ExerciseList';
import { AllExercises, SkillList, SkillPath } from './screens/Exercises';
import { ExerciseForm } from './screens/ExerciseForm';
import { PlanList } from './screens/PlanList';
import { PlanDetail } from './screens/PlanDetail';
import { EntryEdit } from './screens/EntryEdit';
import { ExercisePicker } from './screens/ExercisePicker';
import { DayView } from './screens/DayView';
import { Home } from './screens/Home';
import { MoveDay } from './screens/MoveDay';
import { Calendar } from './screens/Calendar';
import { SplitEdit, SplitList } from './screens/Splits';
import { BodySettings, Settings } from './screens/Settings';
import { LogWorkout } from './screens/LogWorkout';
import { History } from './screens/History';
import { WarmupEdit, WarmupList } from './screens/Warmups';
import { MovePicker } from './screens/MovePicker';
import { RoutineGo } from './screens/Player';
import { MetricPage, PhotosPage } from './screens/Body';
import { Progress } from './screens/Progress';
import { lastProgressPath } from './screens/progressPages';
import { WorkoutDone } from './screens/WorkoutDone';
import { WorkoutLog } from './screens/WorkoutLog';
import { WorkoutBar } from './screens/WorkoutBar';
import { useFocusView } from './logView';
import { prefersLessMotion, useScrollMemory } from './scroll';
import { Overlays } from './ui/overlays';
import { useToday } from './useToday';
import { applyUpdate, useUpdateReady } from './pwa';
import { Gallery } from './ui/Gallery';
import { Icon } from './ui/icons';
import { TABS, tabFor, tabPath, type TabKey } from './tabs';
import { lastLibraryPath } from './screens/Library';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** #/library opens the part of the Library used last. */
function LibraryRedirect() {
  useEffect(() => navigate(lastLibraryPath(), { replace: true }), []);
  return null;
}

function Screen() {
  const { parts, query } = useRoute();
  const [section, id, sub, subId] = parts;
  const back = query.get('back') ?? undefined;
  const today = useToday();

  if (section === 'exercises' && id === 'all') return <AllExercises />;
  if (section === 'skills' && id) return <SkillPath id={id} back={back?.startsWith('/') ? back : undefined} />;
  if (section === 'skills') return <SkillList />;
  if (section === 'exercises' && id && sub === 'history') return <History exerciseId={id} back={back?.startsWith('/') ? back : '/exercises'} />;
  if (section === 'exercises' && id) return <ExerciseForm id={id === 'new' ? null : id} back={back?.startsWith('/') ? back : '/exercises'} startName={query.get('name') ?? ''} />;
  if (section === 'exercises') return <ExerciseList />;
  if (section === 'plans' && id && sub === 'entry' && subId) return <EntryEdit planId={id} entryId={subId} />;
  if (section === 'plans' && id) return <PlanDetail planId={id} backTo={back?.startsWith('/') ? back : undefined} />;
  if (section === 'plans') return <PlanList />;
  if (section === 'warmups' && id && sub === 'add') return <MovePicker routineId={id} />;
  if (section === 'warmups' && id && sub === 'go') return <RoutineGo id={id} />;
  if (section === 'warmups' && id) return <WarmupEdit warmupId={id} />;
  if (section === 'warmups') return <WarmupList />;
  if (section === 'library') return <LibraryRedirect />;
  if (section === 'pick') return <ExercisePicker query={query} />;
  if (section === 'splits' && id) return <SplitEdit splitId={id} />;
  if (section === 'splits') return <SplitList />;
  if (section === 'calendar') {
    const m = query.get('m');
    const d = query.get('d');
    return <Calendar month={m && /^\d{4}-\d{2}$/.test(m) ? m : today.slice(0, 7)} date={d && DATE.test(d) ? d : undefined} />;
  }
  if (section === 'day' && id && DATE.test(id)) return <DayView date={id} add={query.has('add')} back={back ?? `/calendar?m=${id.slice(0, 7)}&d=${id}`} />;
  if (section === 'move' && id && DATE.test(id)) return <MoveDay date={id} back={back ?? `/day/${id}`} />;
  const from = back?.startsWith('/') ? back : undefined;
  if (section === 'settings' && id === 'body') return <BodySettings back={from} />;
  if (section === 'settings') return <Settings />;
  const d = query.get('d');
  const day = d && DATE.test(d) ? d : undefined;
  if (section === 'body' && id === 'photos') return <PhotosPage day={day} back={from} />;
  if (section === 'body' && id) return <MetricPage metricId={id} day={day} back={from} />;
  if (section === 'body') return <Progress query={query} />;
  if (import.meta.env.DEV && section === 'ui') return <Gallery />;
  if (section === 'log' && id) return <LogWorkout key={id} sessionId={id} back={back?.startsWith('/') ? back : '/today'} />;
  if (section === 'done' && id) return <WorkoutDone sessionId={id} back={back?.startsWith('/') ? back : undefined} />;
  if (section === 'workouts') return <WorkoutLog />;
  return <Home key={today} today={today} />;
}

/** The day the open screen is about, for what you add there: a day already past, or today. */
function dayInView(parts: string[], query: URLSearchParams, today: string): string {
  const d = parts[0] === 'day' ? parts[1] : parts[0] === 'calendar' ? query.get('d') : null;
  return d && DATE.test(d) && d < today ? d : today;
}

export function App() {
  const { parts, query } = useRoute();
  const today = useToday();
  /** The day the Add sheet opened on; null while it is closed. */
  const [adding, setAdding] = useState<string | null>(null);
  // Going back with the sheet open closes it, like the sheets that belong to a screen.
  const path = currentPath();
  useEffect(() => setAdding(null), [path]);
  const active = tabFor(parts, query);
  const updateReady = useUpdateReady();
  const content = useRef<HTMLElement>(null);
  const bare = useFocusView();
  useScrollMemory(content);
  const openTab = (key: TabKey) => {
    const to = tabPath(key, lastLibraryPath(), lastProgressPath());
    // Already there: back to the top, as in other apps.
    if (to === currentPath()) content.current?.scrollTo({ top: 0, behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    else navigate(to);
  };
  return (
    <div className={bare ? 'app bare' : 'app'}>
      {updateReady && (
        <div className="update-bar" role="status">
          <span>A new version of Rep Record is ready.</span>
          <button className="btn-primary" onClick={applyUpdate}>Update</button>
        </div>
      )}
      <main className="content" ref={content}>
        <Screen key={parts.join('/')} />
      </main>
      <div className="dock">
        <Overlays />
        <WorkoutBar parts={parts} bare={bare} />
      </div>
      {!bare && <nav className="tabbar" aria-label="Sections">
        {TABS.map((t, i) => (
          <Fragment key={t.key}>
            {i === TABS.length / 2 && (
              <button className="tab-add" aria-label="Add something" onClick={() => setAdding(dayInView(parts, query, today))}><span><Icon name="plus" size={26} strong /></span></button>
            )}
            <button className={active === t.key ? 'active' : ''} aria-current={active === t.key ? 'page' : undefined} onClick={() => openTab(t.key)}>
              <Icon name={t.icon} filled={active === t.key} size={25} />
              <span>{t.label}</span>
            </button>
          </Fragment>
        ))}
      </nav>}
      {adding && <AddSheet start={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}
