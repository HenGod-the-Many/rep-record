import { useState } from 'react';
import { daysBetween, formatDate } from '../db/dates';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2 Nov". */
function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTH_SHORT[m - 1]}`;
}

export interface Series {
  label: string;
  /** 'line' joins the points, 'dots' shows only points, 'both' does both. */
  style: 'line' | 'dots' | 'both';
}

export interface Point {
  date: string;
  /** One value per series, already in the unit shown; null where a series has no value that date. */
  values: (number | null)[];
}

const COLORS = ['var(--accent)', 'var(--chart-2)'];

/**
 * A small chart drawn as SVG (no chart library), shared by exercise history
 * (W-08) and body metrics (W-11). The x axis is spaced by real time. With
 * `gapDays`, a line is broken where two points are further apart than that,
 * so a long gap in entries shows as a gap. Tap or drag across it to read a
 * point; until then the newest one is read out (W-31).
 */
export function LineChart({ points, series, unitLabel, gapDays }: { points: Point[]; series: Series[]; unitLabel: string; gapDays?: number }) {
  const [picked, setPicked] = useState<string | null>(null);
  const W = 340;
  const H = 180;
  const pad = { l: 44, r: 8, t: 10, b: 24 };
  const all = points.flatMap((p) => p.values.filter((v): v is number => v !== null));
  if (points.length === 0 || all.length === 0) return null;
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1) {
    lo -= 5;
    hi += 5;
  }
  const span = hi - lo;
  lo = Math.max(0, lo - span * 0.08);
  hi = hi + span * 0.08;
  const t = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const t0 = t(points[0].date);
  const t1 = t(points[points.length - 1].date);
  const x = (d: string) => (t1 === t0 ? pad.l + (W - pad.l - pad.r) / 2 : pad.l + ((t(d) - t0) / (t1 - t0)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const labelIdx = points.length <= 4 ? points.map((_, i) => i) : [0, Math.round((points.length - 1) / 3), Math.round(((points.length - 1) * 2) / 3), points.length - 1];

  /** Runs of consecutive points with a value, split where the gap is too long. */
  const runs = (si: number) => {
    const out: Point[][] = [];
    let cur: Point[] = [];
    for (const p of points) {
      if (p.values[si] === null) continue;
      const prev = cur[cur.length - 1];
      if (prev && gapDays !== undefined && daysBetween(prev.date, p.date) > gapDays) {
        out.push(cur);
        cur = [];
      }
      cur.push(p);
    }
    if (cur.length) out.push(cur);
    return out;
  };

  const at = points.find((p) => p.date === picked) ?? points[points.length - 1];
  const read = (p: Point) => series.map((s, i) => (p.values[i] === null ? null : `${s.label} ${Math.round(p.values[i]! * 100) / 100}${unitLabel ? ` ${unitLabel}` : ''}`)).filter(Boolean).join(', ');
  const pick = (e: { currentTarget: SVGSVGElement; clientX: number }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const near = points.reduce((a, b) => (Math.abs(x(b.date) - px) < Math.abs(x(a.date) - px) ? b : a));
    setPicked(near.date);
  };
  const byKey = (d: -1 | 1) => {
    const i = points.indexOf(at) + d;
    if (points[i]) setPicked(points[i].date);
  };

  return (
    <figure className="chart">
      <p className="chart-read" aria-live="polite">
        <span className="muted">{formatDate(at.date)}</span>
        {series.map((s, i) =>
          at.values[i] === null ? null : (
            <strong key={s.label}>
              <i style={{ background: COLORS[i] }} /> {Math.round(at.values[i]! * 100) / 100}
              {unitLabel ? ` ${unitLabel}` : ''}
            </strong>
          ),
        )}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="slider"
        tabIndex={0}
        aria-label="Progress chart, one point per day"
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={points.indexOf(at) + 1}
        aria-valuetext={`${formatDate(at.date)}: ${read(at)}`}
        onPointerDown={pick}
        onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons > 0) && pick(e)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          byKey(e.key === 'ArrowLeft' ? -1 : 1);
        }}
      >
        <line x1={x(at.date)} x2={x(at.date)} y1={pad.t} y2={H - pad.b} className="chart-cursor" />
        {[lo, (lo + hi) / 2, hi].map((v, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="chart-label">
              {Math.round(v)}
            </text>
          </g>
        ))}
        {series.map((s, si) => (
          <g key={si}>
            {s.style !== 'dots' &&
              runs(si)
                .filter((r) => r.length > 1)
                .map((r, ri) => (
                  <polyline key={ri} fill="none" stroke={COLORS[si]} strokeWidth={2} points={r.map((p) => `${x(p.date)},${y(p.values[si]!)}`).join(' ')} />
                ))}
            {s.style !== 'line' &&
              points
                .filter((p) => p.values[si] !== null)
                .map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.values[si]!)} r={p === at ? 5 : 3} fill={COLORS[si]} />)}
          </g>
        ))}
        {[...new Set(labelIdx)].map((i) => (
          <text key={i} x={x(points[i].date)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="chart-label">
            {shortDate(points[i].date)}
          </text>
        ))}
      </svg>
      <figcaption className="chart-legend">
        {series.map((s, i) => (
          <span key={s.label}>
            <i style={{ background: COLORS[i] }} /> {s.label}
            {unitLabel ? ` (${unitLabel})` : ''}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
