import { useState } from 'react';
import type { Point } from '../lib/metrics';

const ACCENT = 'var(--accent)';

/** Tiny trend line for the overview cards. */
export function Sparkline({ pts, w = 140, h = 36 }: { pts: Point[]; w?: number; h?: number }) {
  if (pts.length < 2) return <svg width="100%" height={h} />;
  const { xs, ys } = scale(pts, w, h, 3);
  const d = pts.map((_, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${ys[i].toFixed(1)}`).join('');
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <path d={d} fill="none" stroke={ACCENT} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function scale(pts: Point[], w: number, h: number, pad: number, padL = pad, padB = pad) {
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t || t0 + 1;
  const vs = pts.map((p) => p.v);
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  if (hi === lo) {
    hi += 1;
    lo = Math.max(0, lo - 1);
  }
  const span = hi - lo;
  lo = Math.max(0, lo - span * 0.15);
  hi = hi + span * 0.15;
  const xs = pts.map((p) => padL + ((p.t - t0) / Math.max(1, t1 - t0)) * (w - padL - pad));
  const ys = pts.map((p) => pad + (1 - (p.v - lo) / (hi - lo)) * (h - pad - padB));
  return { xs, ys, lo, hi };
}

const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Full chart for one exercise: line, dots, PR markers, tap for values. */
export function LineChart({ pts, unit }: { pts: Point[]; unit: string }) {
  const [sel, setSel] = useState<number | null>(pts.length - 1);
  const W = 340;
  const H = 200;
  const padL = 34;
  const padB = 22;
  const { xs, ys, lo, hi } = scale(pts, W, H, 12, padL, padB);
  const d = pts.map((_, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${ys[i].toFixed(1)}`).join('');
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => Math.round(v));
  const yOf = (v: number) => 12 + (1 - (v - lo) / (hi - lo)) * (H - 12 - padB);

  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    let best = 0;
    xs.forEach((xx, i) => Math.abs(xx - x) < Math.abs(xs[best] - x) && (best = i));
    setSel(best);
  };

  return (
    <div className="chart-wrap">
      {sel != null && pts[sel] && (
        <div className="tip" style={{ left: `${Math.min(80, Math.max(20, (xs[sel] / W) * 100))}%` }}>
          <b>
            {pts[sel].v}
            {unit === 'kg' ? 'kg' : unit === 's' ? 's' : ''}
          </b>{' '}
          {pts[sel].pr && '★ PR '}
          <span className="muted">{fmtDate(pts[sel].t)}</span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ touchAction: 'pan-y', display: 'block' }}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerMove={(e) => e.buttons && pick(e.clientX, e.currentTarget)}
        role="img"
        aria-label={`Trend from ${pts[0].v} to ${pts[pts.length - 1].v} ${unit}`}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - 12} y1={yOf(v)} y2={yOf(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={padL - 6} y={yOf(v) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">
              {v}
            </text>
          </g>
        ))}
        <text x={padL} y={H - 4} fontSize={11} fill="var(--muted)">
          {fmtDate(pts[0].t)}
        </text>
        <text x={W - 12} y={H - 4} fontSize={11} fill="var(--muted)" textAnchor="end">
          {fmtDate(pts[pts.length - 1].t)}
        </text>
        {sel != null && <line x1={xs[sel]} x2={xs[sel]} y1={12} y2={H - padB} stroke="var(--muted)" strokeDasharray="3 3" />}
        <path d={d} fill="none" stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={xs[i]}
            cy={ys[i]}
            r={p.pr ? 5.5 : i === sel ? 5 : 4}
            fill={p.pr ? 'var(--warn)' : ACCENT}
            stroke="var(--card)"
            strokeWidth={2}
          />
        ))}
      </svg>
    </div>
  );
}

/** Workouts per week, last 12 weeks. */
export function WeekBars({ weeks }: { weeks: { weekStart: number; count: number }[] }) {
  const max = Math.max(3, ...weeks.map((w) => w.count));
  const W = 340;
  const H = 70;
  const bw = W / weeks.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 14}`} width="100%" role="img" aria-label="Workouts per week, last 12 weeks">
      {weeks.map((w, i) => {
        const bh = (w.count / max) * H;
        return (
          <g key={w.weekStart}>
            <title>{`Week of ${fmtDate(w.weekStart)}: ${w.count} workout${w.count === 1 ? '' : 's'}`}</title>
            <rect x={i * bw + 3} y={0} width={bw - 6} height={H} rx={4} fill="var(--card2)" />
            {w.count > 0 && <rect x={i * bw + 3} y={H - bh} width={bw - 6} height={bh} rx={4} fill={i === weeks.length - 1 ? 'var(--good)' : ACCENT} />}
            {w.count > 0 && (
              <text x={i * bw + bw / 2} y={H - bh - 4 < 10 ? 12 : H - bh - 4} textAnchor="middle" fontSize={10} fill="var(--text)" fontWeight={700}>
                {w.count}
              </text>
            )}
          </g>
        );
      })}
      <text x={0} y={H + 12} fontSize={10} fill="var(--muted)">
        {fmtDate(weeks[0].weekStart)}
      </text>
      <text x={W} y={H + 12} fontSize={10} fill="var(--muted)" textAnchor="end">
        This week
      </text>
    </svg>
  );
}
