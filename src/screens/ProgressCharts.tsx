import { useId, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { daysBetween, formatDay } from '../db/dates';
import type { Bucket, Usual } from '../db/progress';

/**
 * The graphs of Progress (W-34): one bright line or column and grey ones round
 * it, on the dark card. The big ones are read by tapping or dragging across
 * them, or with the arrow keys; the number at the top of the card follows.
 */

/** Width of the big graphs, in the card at 390 px. They grow and shrink with the screen. */
const W = 318;

type At = number | null;

/** Tap, drag and arrow keys over the points at `xs` (positions of the ones that have something to read). */
function reader(o: { known: number[]; x: (i: number) => number; at: At; onAt: (i: number) => void; label: string; text: (i: number) => string; width?: number }) {
  const { known, x, at, onAt, width = W } = o;
  const here = at !== null && known.includes(at) ? at : known[known.length - 1];
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * width;
    onAt(known.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };
  return {
    here,
    props: {
      role: 'slider',
      tabIndex: 0,
      'aria-label': o.label,
      'aria-valuemin': 1,
      'aria-valuemax': known.length,
      'aria-valuenow': known.indexOf(here) + 1,
      'aria-valuetext': o.text(here),
      onPointerDown: pick,
      onPointerMove: (e: PointerEvent<SVGSVGElement>) => (e.pointerType !== 'mouse' || e.buttons > 0) && pick(e),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const next = known[known.indexOf(here) + (e.key === 'ArrowLeft' ? -1 : 1)];
        if (next !== undefined) onAt(next);
      },
    },
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const path = (pts: [number, number][]) => pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
/** The points a line has, joined over the ones it misses. */
const points = (values: (number | null)[], x: (i: number) => number, y: (v: number) => number) =>
  values.flatMap((v, i): [number, number][] => (v === null ? [] : [[x(i), y(v)]]));

/** "7 days to 14 Dec", "2 weeks to 14 Dec". */
export const bucketName = (b: Bucket) => `${b.weeks === 1 ? '7 days' : `${b.weeks} weeks`} to ${formatDay(b.to)}`;

function Ends({ from }: { from: string }) {
  return <p className="dark-ends"><span>{formatDay(from)}</span><span>Now</span></p>;
}

/** The dark card: a big number, what it is, and what it did; then the graph. */
export function DarkCard({ label, value, unit, sub, end, children }: { label: string; value: ReactNode; unit?: string; sub: ReactNode; end?: ReactNode; children?: ReactNode }) {
  return (
    <section className="dark-card" aria-label={label}>
      <div className="dark-head">
        <p className="dark-value">{value}{unit && <span> {unit}</span>}</p>
        {end && <p className="dark-end">{end}</p>}
      </div>
      <p className="dark-sub">{sub}</p>
      {children}
    </section>
  );
}

// ---------- several lifts, in percent ----------

export interface NamedLine {
  id: string;
  /** Short, for the end of the line. */
  name: string;
  /** Percent, by bucket. */
  values: (number | null)[];
}

const LINES_H = 196;
const LABEL_W = 114;
const LABEL_GAP = 17;

/** Moves labels apart that would sit on each other, staying in order and inside. */
export function spread(wanted: number[], gap: number, lo: number, hi: number): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const at = order.map((o) => o.y);
  for (let k = 0; k < at.length; k++) at[k] = Math.max(at[k], k ? at[k - 1] + gap : lo);
  for (let k = at.length - 1; k >= 0; k--) at[k] = Math.min(at[k], k < at.length - 1 ? at[k + 1] - gap : hi);
  const out: number[] = [];
  order.forEach((o, k) => (out[o.i] = at[k]));
  return out;
}

/** "+17%", "0%", "−3%". */
export const pctText = (v: number) => {
  const n = Math.round(v);
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
};

export function Lines({ lines, lit, at, onAt, from, label, text }: { lines: NamedLine[]; lit: string; at: At; onAt: (i: number) => void; from: string; label: string; text: (i: number) => string }) {
  const bright = lines.find((l) => l.id === lit) ?? lines[0];
  const n = bright.values.length;
  const right = W - LABEL_W;
  const x = (i: number) => (n === 1 ? right : 5 + (i / (n - 1)) * (right - 10));
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  const lo = Math.min(0, ...all);
  const hi = Math.max(lo + 6, ...all); // a change of 1% must not fill the graph
  const y = (v: number) => 12 + (1 - (v - lo) / (hi - lo)) * (LINES_H - 24);
  const step = [2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => (hi - lo) / s <= 4) ?? 1000;
  const grid = Array.from({ length: 12 }, (_, i) => (Math.ceil(lo / step) + i) * step).filter((v) => v <= hi);
  const ends = lines.map((l) => {
    const i = l.values.reduce<number>((a, v, k) => (v === null ? a : k), 0);
    return { i, v: l.values[i] ?? 0 };
  });
  const labels = spread(ends.map((e) => y(e.v)), LABEL_GAP, 10, LINES_H - 8);
  const known = bright.values.flatMap((v, i) => (v === null ? [] : [i]));
  const read = reader({ known, x, at, onAt, label, text });
  // The lit one last, so it lies over the others.
  const order = [...lines.filter((l) => l !== bright), bright];
  return (
    <>
      <svg className="dark-graph" viewBox={`0 0 ${W} ${LINES_H}`} {...read.props}>
        {grid.map((v) => <line key={v} className={v === 0 ? 'g-zero' : 'g-grid'} x1="0" x2={right} y1={y(v)} y2={y(v)} />)}
        {at !== null && <line className="g-cursor" x1={x(read.here)} x2={x(read.here)} y1="0" y2={LINES_H} />}
        {order.map((l) => {
          const on = l === bright;
          const k = lines.indexOf(l);
          const pts = points(l.values, x, y);
          const cy = y(ends[k].v);
          const moved = Math.abs(labels[k] - cy) > 3 || ends[k].i < n - 1;
          return (
            <g key={l.id} className={on ? 'g-on' : 'g-off'}>
              {pts.length > 1 && <polyline points={path(pts)} />}
              {moved && <path className="g-lead" d={`M${r1(x(ends[k].i) + 6)} ${r1(cy)}L${right + 4} ${r1(labels[k])}`} />}
              <circle cx={x(ends[k].i)} cy={cy} r={on ? 5.5 : 4} />
              <text x={right + 9} y={labels[k] + 4.5}>{l.name} {pctText(ends[k].v)}</text>
            </g>
          );
        })}
        {at !== null && <circle className="g-at" cx={x(read.here)} cy={y(bright.values[read.here]!)} r="8" />}
      </svg>
      <p className="dark-ends" style={{ paddingRight: `${(LABEL_W / W) * 100}%` }}><span>{formatDay(from)}</span><span>Now</span></p>
    </>
  );
}

// ---------- columns ----------

const COLS_H = 150;

/** Rounded at the top only: a column stands on its line. */
const column = (x: number, w: number, h: number, H: number) => {
  const r = Math.min(4, w / 2, h);
  return `M${r1(x)} ${H}V${r1(H - h + r)}Q${r1(x)} ${r1(H - h)} ${r1(x + r)} ${r1(H - h)}H${r1(x + w - r)}Q${r1(x + w)} ${r1(H - h)} ${r1(x + w)} ${r1(H - h + r)}V${H}Z`;
};

export function Columns({ values, goal, usual, at, onAt, from, label, text }: { values: number[]; goal?: number; usual?: Usual | null; at: At; onAt: (i: number) => void; from: string; label: string; text: (i: number) => string }) {
  const n = values.length;
  const slot = W / n;
  const w = slot - Math.min(7, slot * 0.28);
  const x = (i: number) => slot * (i + 0.5);
  const top = Math.max(1, ...values, goal ?? 0, usual?.to ?? 0) * 1.03;
  const room = goal ? 24 : 6; // for the goal's name
  const h = (v: number) => (v / top) * (COLS_H - room);
  const read = reader({ known: values.map((_, i) => i), x, at, onAt, label, text });
  return (
    <>
      <svg className="dark-graph" viewBox={`0 0 ${W} ${COLS_H}`} {...read.props}>
        {usual && <rect className="g-band" x="0" width={W} y={COLS_H - h(usual.to)} height={Math.max(2, h(usual.to) - h(usual.from))} rx="6" />}
        {values.map((v, i) => (
          <g key={i}>
            {/* A week with nothing in it is a short line, so it isn't read as missing. */}
            {v > 0 ? <path className={i === read.here ? 'g-col on' : 'g-col'} d={column(x(i) - w / 2, w, Math.max(3, h(v)), COLS_H)} /> : <rect className={i === read.here ? 'g-col on' : 'g-col'} x={x(i) - w / 2} width={w} y={COLS_H - 2} height="2" />}
          </g>
        ))}
        {goal ? (
          <>
            <line className="g-goal" x1="0" x2={W} y1={COLS_H - h(goal)} y2={COLS_H - h(goal)} />
            <text className="g-text" x="0" y={COLS_H - h(goal) - 7}>Goal {goal}</text>
          </>
        ) : null}
      </svg>
      <Ends from={from} />
    </>
  );
}

// ---------- your weight ----------

const TREND_H = 172;
const AXIS_W = 38;

export interface TrendPoint {
  date: string;
  /** As shown: the weigh-in and the 7-day average. */
  value: number;
  average: number;
}

/** Each weigh-in as a dot, and the average through them as the line. */
export function Trend({ list, from, to, at, onAt, label, text }: { list: TrendPoint[]; from: string; to: string; at: At; onAt: (i: number) => void; label: string; text: (i: number) => string }) {
  // Time runs from the first weigh-in when that is well into the period.
  const start = daysBetween(from, list[0].date) > daysBetween(from, to) / 4 ? list[0].date : from;
  const span = Math.max(1, daysBetween(start, to));
  const x = (i: number) => AXIS_W + 6 + (daysBetween(start, list[i].date) / span) * (W - AXIS_W - 14);
  const all = list.flatMap((p) => [p.value, p.average]);
  const mid = (Math.min(...all) + Math.max(...all)) / 2;
  const half = Math.max(1.5, (Math.max(...all) - Math.min(...all)) / 2);
  const [lo, hi] = [mid - half, mid + half];
  const y = (v: number) => 12 + (1 - (v - lo) / (hi - lo)) * (TREND_H - 24);
  const step = [1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s <= 4) ?? 100;
  const grid = Array.from({ length: 8 }, (_, i) => (Math.ceil(lo / step) + i) * step).filter((v) => v <= hi);
  const read = reader({ known: list.map((_, i) => i), x, at, onAt, label, text });
  const p = list[read.here];
  return (
    <>
      <svg className="dark-graph" viewBox={`0 0 ${W} ${TREND_H}`} {...read.props}>
        {grid.map((v) => (
          <g key={v}>
            <line className="g-grid" x1={AXIS_W} x2={W} y1={y(v)} y2={y(v)} />
            <text className="g-text" x="0" y={y(v) + 4.5}>{v}</text>
          </g>
        ))}
        {at !== null && <line className="g-cursor" x1={x(read.here)} x2={x(read.here)} y1="0" y2={TREND_H} />}
        <g className="g-dots">{list.map((q, i) => <circle key={q.date} cx={x(i)} cy={y(q.value)} r={list.length > 120 ? 2 : 3} />)}</g>
        <g className="g-on">
          {list.length > 1 && <polyline points={path(list.map((q, i) => [x(i), y(q.average)]))} />}
          <circle className={at !== null ? 'g-at' : undefined} cx={x(read.here)} cy={y(p.average)} r={at !== null ? 8 : 6} />
        </g>
      </svg>
      <p className="dark-ends" style={{ paddingLeft: `${(AXIS_W / W) * 100}%` }}><span>{formatDay(start)}</span><span>Now</span></p>
    </>
  );
}

// ---------- small ones, to look at and not to read ----------

/** One bright line, ending in a dot, with grey ones behind it and your usual as a band. */
export function Spark({ values, others = [], usual, lo, hi, width = 143, height = 72, flip }: {
  values: (number | null)[]; others?: (number | null)[][]; usual?: Usual | null; lo?: number; hi?: number; width?: number; height?: number; flip?: boolean;
}) {
  const all = [values, ...others].flatMap((l) => l.filter((v): v is number => v !== null)).concat(usual ? [usual.from, usual.to] : []);
  if (!all.length) return null;
  let min = lo ?? Math.min(...all);
  let max = hi ?? Math.max(...all);
  if (max - min < 1e-9) [min, max] = [min - 1, max + 1];
  const n = values.length;
  const x = (i: number) => (n === 1 ? width / 2 : 3 + (i / (n - 1)) * (width - 10));
  const y = (v: number) => {
    const f = (v - min) / (max - min);
    return 7 + (flip ? f : 1 - f) * (height - 14);
  };
  const own = points(values, x, y);
  const [ex, ey] = own[own.length - 1] ?? [0, 0];
  return (
    <svg className="dark-graph small" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {usual && <rect className="g-band" x="0" width={width} y={Math.min(y(usual.to), y(usual.from))} height={Math.max(4, Math.abs(y(usual.from) - y(usual.to)))} rx="5" />}
      {others.map((o, i) => <g key={i} className="g-off"><polyline points={path(points(o, x, y))} /></g>)}
      <g className="g-on">
        {own.length > 1 && <polyline points={path(own)} />}
        {own.length > 0 && <circle cx={ex} cy={ey} r="5" />}
      </g>
    </svg>
  );
}

export function SmallColumns({ values, goal, width = 143, height = 72 }: { values: number[]; goal?: number; width?: number; height?: number }) {
  const slot = width / values.length;
  const w = slot - Math.min(3, slot * 0.25);
  const top = Math.max(1, ...values, goal ?? 0) * 1.03;
  const h = (v: number) => (v / top) * (height - 2);
  return (
    <svg className="dark-graph small" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {values.map((v, i) => <path key={i} className={i === values.length - 1 ? 'g-col on' : 'g-col'} d={column(slot * i + (slot - w) / 2, w, Math.max(2, h(v)), height)} />)}
      {goal ? <line className="g-goal" x1="0" x2={width} y1={height - h(goal)} y2={height - h(goal)} /> : null}
    </svg>
  );
}

// ---------- strength beside cardio ----------

/** Minutes of strength and cardio, one on top of the other. */
export function StackedMinutes({ list, buckets }: { list: { strengthMin: number; cardioMin: number }[]; buckets: Bucket[] }) {
  const id = useId();
  const most = Math.max(1, ...list.map((w) => w.strengthMin + w.cardioMin));
  return (
    <figure className="balance-chart" aria-labelledby={id}>
      <div className="balance-bars" style={{ gridTemplateColumns: `repeat(${list.length}, 1fr)`, gap: list.length > 14 ? 3 : 7 }}>
        {list.map((w, i) => {
          const label = `${bucketName(buckets[i])}: strength ${w.strengthMin} min, cardio ${w.cardioMin} min`;
          return (
            <div key={buckets[i].to} className="balance-col" role="img" aria-label={label} title={label}>
              <div className="balance-stack" style={{ height: `${((w.strengthMin + w.cardioMin) / most) * 100}%` }}>
                {w.cardioMin > 0 && <span className="balance-cardio" style={{ flexGrow: w.cardioMin }} />}
                {w.strengthMin > 0 && <span className="balance-strength" style={{ flexGrow: w.strengthMin }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="balance-axis" aria-hidden="true"><span>{formatDay(buckets[0].from)}</span><span>Now</span></div>
      <figcaption id={id} className="balance-key">
        <span><i className="key-strength" />Strength</span>
        <span><i className="key-cardio" />Cardio</span>
      </figcaption>
    </figure>
  );
}
