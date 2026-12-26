import { useState, type CSSProperties } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { PATHS } from '../db/exerciseData';
import { placeOnPath } from '../db/library';
import { graphed, isWeight, liftsShown, LIT_KEY, MOST_LIFTS, musclesNow, pctOf, setLifts, shortNames, type LiftLine, type MuscleNow, type ProgressData } from '../db/progress';
import { newestOfEach } from '../db/stats';
import type { Unit } from '../db/units';
import { recordWeight } from '../format';
import { currentPath, navigate } from '../router';
import { ListRow, TextButton } from '../ui/components';
import { Icon } from '../ui/icons';
import { Sheet } from '../ui/overlays';
import { attempt, ErrorText } from './common';
import type { PageProps } from './Progress';
import { bucketName, DarkCard, Lines, pctText } from './ProgressCharts';
import { lately, liftNumber, liftUnit, MEASURE_SAID, moved, whole } from './progressText';

/** Records listed before you ask for all of them. */
const FEW = 5;

/** Your lifts on one graph, then sets by muscle, skills and records (W-34). */
export function ProgressStrength({ data, period, lines }: PageProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const history = (id: string) => navigate(`/exercises/${id}/history?back=${encodeURIComponent(currentPath())}`);
  const graph = graphed(lines);
  const lit = graph.find((l) => l.id === (picked ?? data.lit)) ?? graph[0];
  const light = (id: string) => {
    setPicked(id);
    void db.settings.put({ key: LIT_KEY, value: id });
  };

  return (
    <>
      {lit ? <LiftGraph key={`${lit.id} ${period.id}`} graph={graph} lit={lit} data={data} period={period} />
        : <p className="banner">{data.lifts.size ? `None of your lifts in ${period.id === 'all' ? 'all this time' : `the last ${period.label}`}.` : 'Log a workout, and how your lifts are going shows here.'}</p>}

      <ul className="lift-list" style={lines.some((l) => Math.abs(l.pct ?? 0) >= 99.5) ? ({ '--pct': '4.8ch' } as CSSProperties) : undefined}>
        {lines.map((l) => {
          const drawn = graph.includes(l);
          const row = <LiftRow line={l} unit={data.unit} drawn={drawn} on={l === lit} />;
          return (
            <li key={l.id}>
              {drawn && l !== lit
                ? <button className="lift-line" onClick={() => light(l.id)}><span className="visually-hidden">Light up </span>{row}</button>
                : <button className={l === lit ? 'lift-line on' : 'lift-line'} onClick={() => history(l.id)}>{row}<span className="visually-hidden">, history</span><Icon name="chevron-right" size={18} strong className="ui-row-chevron" /></button>}
            </li>
          );
        })}
      </ul>
      <div className="row-links">
        {data.lifts.size > 0 && <TextButton onClick={() => setChoosing(true)}>Choose your lifts</TextButton>}
        <TextButton onClick={() => navigate('/exercises')}>Every exercise</TextButton>
      </div>

      <Muscles rows={musclesNow(data)} />
      <Skills />
      <Records data={data} period={period} lifts={lines.map((l) => l.id)} onOpen={history} />
      {choosing && <ChooseLifts data={data} onClose={() => setChoosing(false)} />}
    </>
  );
}

function LiftGraph({ graph, lit, data, period }: { graph: LiftLine[]; lit: LiftLine; data: ProgressData; period: PageProps['period'] }) {
  const [at, setAt] = useState<number | null>(null);
  const names = shortNames(graph.map((l) => l.name));
  const n = (v: number) => liftNumber(lit, v, data.unit);
  const unit = liftUnit(lit, data.unit);
  const newest = lit.values.reduce<number>((a, v, i) => (v === null ? a : i), 0);
  const here = at ?? newest;
  const value = lit.values[here]!;
  const text = (i: number) => `${bucketName(period.buckets[i])}: ${n(lit.values[i]!)} ${unit}, ${pctText(pctOf(lit)[i]!)}`;
  return (
    <DarkCard
      label={`${lit.name}, ${MEASURE_SAID[lit.measure]}`}
      value={n(value)}
      unit={unit}
      sub={at === null ? `${lit.name}, ${MEASURE_SAID[lit.measure]}` : `${lit.name}, ${bucketName(period.buckets[here])}`}
      end={lit.pct !== null && moved(n(lit.first!), n(value), unit)}
    >
      <Lines
        lines={graph.map((l, i) => ({ id: l.id, name: names[i], values: pctOf(l) }))}
        lit={lit.id}
        at={at}
        onAt={setAt}
        from={period.from}
        label={`${lit.name} over time`}
        text={text}
      />
    </DarkCard>
  );
}

const signed = (n: number) => (n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}` : '0');

function LiftRow({ line, unit, drawn, on }: { line: LiftLine; unit: Unit; drawn: boolean; on: boolean }) {
  const n = (v: number) => liftNumber(line, v, unit);
  const u = liftUnit(line, unit);
  const change = line.pct === null ? '' : isWeight(line) ? pctText(line.pct) : signed(n(line.last!) - n(line.first!));
  return (
    <>
      <span className={`lift-dot${drawn ? (on ? ' on' : '') : ' none'}`} aria-hidden="true" />
      <span className="lift-name">{line.name}</span>
      <span className="lift-from">{line.last === null ? 'not lately' : n(line.first!) === n(line.last) ? `${n(line.last)} ${u}` : `${n(line.first!)} to ${n(line.last)} ${u}`}</span>
      <span className="lift-pct">{change}</span>
    </>
  );
}

/** Sets by muscle in the last 7 days; the thin line is your usual. */
function Muscles({ rows }: { rows: MuscleNow[] }) {
  const most = Math.max(1, ...rows.map((r) => Math.max(r.sets, r.usual ?? 0)));
  const usual = rows.some((r) => r.usual !== null);
  return (
    <section className="progress-section">
      <div className="section-head">
        <h2 className="ui-section-label">Sets in the last 7 days</h2>
        {usual && <span className="muscle-key">your usual</span>}
      </div>
      {!rows.length && <p className="ui-caption">Sets you log show here by muscle.</p>}
      <ul className="muscle-grid">
        {rows.map((r) => (
          <li key={r.muscle} aria-label={`${r.muscle}, ${r.sets} sets${r.usual !== null ? `, usually ${r.usual}` : ''}`}>
            <span className="muscle-head" aria-hidden="true"><span>{r.muscle}</span><b>{r.sets}</b></span>
            <span className="muscle-track" aria-hidden="true">
              {r.sets > 0 && <span className="muscle-fill" style={{ width: `${(r.sets / most) * 100}%` }} />}
              {r.usual !== null && r.usual > 0 && <span className="muscle-usual" style={{ left: `${(r.usual / most) * 100}%` }} />}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The skills you have started, with how far you are. */
function Skills() {
  const begun = useLiveQuery(async () => {
    const all = await Promise.all(PATHS.map(async (path) => ({ path, at: await placeOnPath(db, path) })));
    return all.filter((s) => s.at.now > 0 || s.at.tried.size > 0);
  }, []);
  if (!begun) return null;
  return (
    <section className="progress-section">
      <h2 className="ui-section-label">Skills</h2>
      {begun.map(({ path, at }) => {
        const done = at.now >= path.steps.length;
        const step = path.steps[Math.min(at.now, path.steps.length - 1)];
        return (
          <ListRow
            key={path.id}
            title={path.name}
            caption={done ? 'Done' : `Step ${at.now + 1} of ${path.steps.length}, ${step[0].toLowerCase()}`}
            end={<span className="skill-steps" aria-hidden="true">{path.steps.map(([name], i) => <i key={name} className={i < at.now ? 'on' : ''} />)}</span>}
            onClick={() => navigate(`/skills/${path.id}?back=${encodeURIComponent(currentPath())}`)}
          />
        );
      })}
      {!begun.length && <ListRow title="Learn a skill" caption="Handstand, muscle-up, front lever, step by step" onClick={() => navigate('/skills')} />}
    </section>
  );
}

/** New bests in the period: your own lifts first, in their order, the others newest first. */
function Records({ data, period, lifts, onOpen }: { data: ProgressData; period: PageProps['period']; lifts: string[]; onOpen: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const here = data.records.filter((r) => r.date >= period.from);
  const each = newestOfEach(here);
  const place = (id: string) => (lifts.includes(id) ? lifts.indexOf(id) : lifts.length);
  const list = [...each].sort((a, b) => place(a.exerciseId) - place(b.exerciseId));
  return (
    <section id="progress-records" className="progress-section">
      <div className="section-head">
        <h2 className="ui-section-label">Records</h2>
        {here.length > 0 && <span className="section-note">{whole(here.length)} in {period.id === 'all' ? 'all' : period.label}</span>}
      </div>
      {!list.length && <p className="ui-caption">No new records in this time. The first time you do a lift sets the mark to beat.</p>}
      {(all ? list : list.slice(0, FEW)).map((r) => (
        <ListRow key={r.exerciseId} title={r.name} caption={`${lately(r.date, data.today)}${r.record === 'e1rm' ? ', best for one rep, estimated' : ''}`} value={recordWeight(r, data.unit)} onClick={() => onOpen(r.exerciseId)} />
      ))}
      {list.length > FEW && <div className="row-links"><TextButton onClick={() => setAll(!all)}>{all ? 'Show fewer' : `All ${list.length} exercises`}</TextButton></div>}
    </section>
  );
}

/** Which lifts Progress follows, and in what order. */
function ChooseLifts({ data, onClose }: { data: ProgressData; onClose: () => void }) {
  const [ids, setIds] = useState(() => liftsShown(data));
  const [term, setTerm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = (next: string[]) => {
    setIds(next);
    void attempt(() => setLifts(db, next), setError);
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...ids];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    save(next);
  };
  const full = ids.length >= MOST_LIFTS;
  const rest = [...data.lifts.keys()]
    .filter((id) => !ids.includes(id))
    .map((id) => data.exercises.get(id)!)
    .filter((e) => e.name.toLowerCase().includes(term.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet title="Your lifts" sub={`Up to ${MOST_LIFTS}. They always show in this order.`} tall onClose={onClose}>
      <ErrorText message={error} />
      <ul className="list">
        {ids.map((id, i) => {
          const name = data.exercises.get(id)!.name;
          return (
            <li key={id} className="card-choice">
              <label className="switch-label">
                <input type="checkbox" checked disabled={ids.length === 1} onChange={() => save(ids.filter((x) => x !== id))} />
                <span>{name}</span>
              </label>
              <button className="icon-btn" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="arrow-up" size={20} /></button>
              <button className="icon-btn" aria-label={`Move ${name} down`} disabled={i === ids.length - 1} onClick={() => move(i, 1)}><Icon name="arrow-down" size={20} /></button>
            </li>
          );
        })}
      </ul>
      <h3 className="group-title">Others you have done</h3>
      <input className="search" type="search" placeholder="Search" aria-label="Search your exercises" value={term} onChange={(e) => setTerm(e.target.value)} />
      <ul className="list">
        {rest.map((e) => (
          <li key={e.id} className="card-choice">
            <label className="switch-label">
              <input type="checkbox" checked={false} disabled={full} onChange={() => save([...ids, e.id])} />
              <span>{e.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {!rest.length && <p className="muted">{term ? 'No exercises match.' : 'Exercises you log show up here.'}</p>}
    </Sheet>
  );
}
