/** Small SVG charts. Colors are tokens, so they follow light/dark mode without redrawing. */

interface Pt { x: number; y: number }

function scale(values: (number | undefined)[], w: number, h: number, pad: number): (Pt | null)[] {
  const vs = values.filter((v): v is number => v != null);
  if (vs.length === 0) return values.map(() => null);
  let min = Math.min(...vs), max = Math.max(...vs);
  if (max - min < 0.6) { const mid = (max + min) / 2; min = mid - 0.3; max = mid + 0.3; }
  const n = values.length;
  return values.map((v, i) =>
    v == null ? null : { x: n === 1 ? w / 2 : (i * w) / (n - 1), y: pad + ((max - v) / (max - min)) * (h - pad * 2) },
  );
}

const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

/** Idag header decoration: the month's 7-day average, gradient fill, no axes. */
export function BackgroundCurve({ values }: { values: (number | undefined)[] }) {
  const W = 390, H = 150;
  const pts = scale(values, W, H, 18).filter((p): p is Pt => p != null);
  if (pts.length < 2) return null;
  const line = path(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="bgcurve-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--chart-line)', stopOpacity: 0.35 }} />
          <stop offset="1" style={{ stopColor: 'var(--chart-line)', stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <path d={`${line} L${pts[pts.length - 1].x},${H} L${pts[0].x},${H} Z`} fill="url(#bgcurve-fill)" />
      <path d={line} fill="none" style={{ stroke: 'var(--chart-line)' }} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Vecka: a thin line through the week's weights (7 slots), dot on the latest. */
export function WeekSpark({ values }: { values: (number | undefined)[] }) {
  const W = 320, H = 48;
  const pts = scale(values, W, H, 4).filter((p): p is Pt => p != null);
  if (pts.length === 0) return null;
  const last = pts[pts.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {pts.length > 1 && (
        <path d={path(pts)} fill="none" style={{ stroke: 'var(--chart-line)' }} strokeWidth={1.8} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {pts.map((p, i) => (
        // Zero-length round-capped strokes stay round when the SVG is stretched.
        <path key={i} d={`M${p.x},${p.y}h0`} style={{ stroke: p === last ? 'var(--chart-line)' : 'var(--text3)' }}
          strokeWidth={p === last ? 7 : 4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
