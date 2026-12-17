/**
 * Charts (Chart.js). Colors come only from theme tokens: they are read with getComputedStyle
 * when a chart is drawn, and every chart is redrawn when light/dark changes.
 * SPEC.md → Visual design → Stage 2 → Charts.
 */
import { useEffect, useRef } from 'react';
import {
  BarController, BarElement, CategoryScale, Chart, LinearScale, LineController, LineElement, PointElement, Tooltip,
  type ChartConfiguration, type Plugin, type Scale,
} from 'chart.js';
import type { Day, SessionType } from '../data/types.ts';
import { addDays, daysBetween, fromISO, MONTHS_SHORT, toISO, WEEKDAYS_SHORT, weekdayIndex } from '../lib/dates.ts';
import { formatKg, formatNumber } from '../lib/format.ts';
import { groupTotal, rolling7, type BarGroup } from '../lib/stats.ts';

Chart.register(LineController, LineElement, PointElement, BarController, BarElement, LinearScale, CategoryScale, Tooltip);
// Same stack as body in app.css (read directly: the stylesheet may not be applied yet when this runs).
Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI Variable Text", "Segoe UI", sans-serif';
Chart.defaults.font.size = 10;
Chart.defaults.animation = false;

/** Reads a color token, e.g. tok('chart-line') → "#4D6DD1". Falls back to a second token. */
function tok(name: string, fallback?: string): string {
  const s = getComputedStyle(document.documentElement);
  return s.getPropertyValue(`--${name}`).trim() || (fallback ? s.getPropertyValue(`--${fallback}`).trim() : '') || '#888';
}

/** The canvas wrapper: builds the chart, rebuilds it when `deps` or the theme change. */
function ChartCanvas({ build, deps, height, label }: {
  build: () => ChartConfiguration<'line'> | ChartConfiguration<'bar'>;
  deps: unknown[];
  height: number;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const buildRef = useRef(build);
  buildRef.current = build;
  useEffect(() => {
    let chart: Chart | null = null;
    const draw = () => {
      chart?.destroy();
      if (canvas.current) chart = new Chart(canvas.current, buildRef.current() as ChartConfiguration);
    };
    draw();
    window.addEventListener('themechange', draw);
    return () => { window.removeEventListener('themechange', draw); chart?.destroy(); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="chart-box" style={{ height }}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  );
}

/* ---------- shared pieces ---------- */

const tooltip = () => ({
  enabled: matchMedia('(hover: hover)').matches,
  backgroundColor: tok('text'),
  titleColor: tok('bg'),
  bodyColor: tok('bg'),
  displayColors: false,
  padding: 8,
  cornerRadius: 6,
  titleFont: { weight: 600 as const, size: 12 },
  bodyFont: { size: 12 },
});

/** A dashed horizontal line with a label (goal weight on the right, weekly target on the left). */
function refLine(value: number, text: string, side: 'left' | 'right'): Plugin {
  return {
    id: `ref-${side}`,
    afterDatasetsDraw(chart) {
      const { ctx, chartArea: a, scales } = chart;
      const y = scales.y.getPixelForValue(value);
      if (y < a.top - 1 || y > a.bottom + 1) return;
      ctx.save();
      ctx.strokeStyle = tok('text3');
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(a.left, y); ctx.lineTo(a.right, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = tok('text2');
      ctx.font = `10px ${Chart.defaults.font.family}`;
      if (side === 'right') { ctx.textAlign = 'right'; ctx.fillText(text, a.right, y - 5); }
      else { ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(text, a.left - 5, y); }
      ctx.restore();
    },
  };
}

const grid = () => ({ color: tok('border'), lineWidth: 0.7, tickBorderDash: [2, 3], drawTicks: false });
const dashGrid = { borderDash: [2, 3] } as const;

/** Places ticks exactly where we want them on a linear scale. */
const placeTicks = (values: number[]) => (scale: Scale) => { scale.ticks = values.map((value) => ({ value })); };

/* ---------- weight chart ---------- */

interface WeightChartProps {
  days: Day[];
  from: string;
  to: string;
  /** Last day with data to draw (today). */
  end: string;
  goal?: number;
  height: number;
  /** Vecka: a thin line through the week's weights, day letters on the x axis, no average. */
  week?: boolean;
}

/**
 * Daily weights as small dots (joined by a thin line when about 40 days or fewer are shown),
 * the 7-day average as a 3 px line that breaks after 7 days without weights, and an optional goal line.
 */
export function WeightChart({ days, from, to, end, goal, height, week }: WeightChartProps) {
  const byDate = new Map(days.filter((d) => d.weight != null).map((d) => [d.date, d.weight!]));
  const N = Math.max(1, daysBetween(from, to));
  const last = end < to ? end : to;
  const daily: { x: number; y: number }[] = [];
  for (let i = 0, d = from; d <= last; i++, d = addDays(d, 1)) { const w = byDate.get(d); if (w != null) daily.push({ x: i, y: w }); }

  // 7-day average, fed by the 6 days before the window.
  const avg: ({ x: number; y: number | null })[] = [];
  if (!week) {
    const start = addDays(from, -6);
    const vals: (number | undefined)[] = [];
    for (let d = start; d <= last; d = addDays(d, 1)) vals.push(byDate.get(d));
    rolling7(vals).slice(6).forEach((v, i) => avg.push({ x: i, y: v ?? null }));
  }
  const lastAvg = avg.reduce((k, p, i) => (p.y != null && daily.some((q) => q.x === i) ? i : k), -1);

  const ys = daily.map((p) => p.y);
  const key = [from, to, end, goal, height, week, ys.join(','), daily.map((p) => p.x).join(',')];
  if (!daily.length) return <p className="empty chart-empty">Inga vikter loggade här.</p>;

  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (goal != null) lo = Math.min(lo, goal), hi = Math.max(hi, goal);
  const step = hi - lo > 2.2 ? 1 : 0.5;
  lo = Math.floor((lo - 0.15) / step) * step; hi = Math.ceil((hi + 0.15) / step) * step;

  // x labels: day letters (week), month names (long periods), or every 7th day.
  let xTicks: number[]; let xLabel: (v: number) => string;
  if (week) {
    xTicks = [0, 1, 2, 3, 4, 5, 6];
    xLabel = (v) => ['M', 'T', 'O', 'T', 'F', 'L', 'S'][v] ?? '';
  } else if (N > 45) {
    xTicks = []; const names = new Map<number, string>();
    let d = fromISO(from); d.setDate(1);
    while (toISO(d) <= to) {
      const a = toISO(d) < from ? from : toISO(d);
      const e = new Date(d); e.setMonth(e.getMonth() + 1); e.setDate(0);
      const b = toISO(e) > to ? to : toISO(e);
      const len = daysBetween(a, b);
      if (len >= 8 || N > 300) { const mid = daysBetween(from, a) + len / 2; xTicks.push(mid); names.set(mid, MONTHS_SHORT[d.getMonth()]); }
      d = new Date(d); d.setMonth(d.getMonth() + 1);
    }
    // Over many months, every other label.
    if (xTicks.length > 9) xTicks = xTicks.filter((_, i) => i % 2 === (xTicks.length - 1) % 2);
    xLabel = (v) => names.get(v) ?? '';
  } else {
    xTicks = []; for (let i = 0; i <= N; i += 7) xTicks.push(i);
    xLabel = (v) => { const d = fromISO(addDays(from, v)); return v === 0 ? `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}` : String(d.getDate()); };
  }
  const yTicks: number[] = []; for (let v = lo; v <= hi + 1e-6; v += step) yTicks.push(Math.round(v * 10) / 10);

  const r = N > 120 ? 1.5 : N > 40 ? 2 : 2.6;
  const dateOf = (x: number) => addDays(from, x);
  const fmtDate = (x: number) => { const d = dateOf(x); const f = fromISO(d); return `${WEEKDAYS_SHORT[weekdayIndex(d)]} ${f.getDate()} ${MONTHS_SHORT[f.getMonth()]}`; };

  return (
    <ChartCanvas
      height={height}
      label={`Viktkurva, ${daily.length} vägningar${goal != null ? `, mål ${formatKg(goal)} kg` : ''}`}
      deps={key}
      build={(): ChartConfiguration<'line'> => ({
        type: 'line',
        data: {
          datasets: [
            ...(!week ? [{
              label: 'Snitt 7 dagar', data: avg, parsing: false as const, spanGaps: false,
              borderColor: tok('chart-line'), borderWidth: 3, borderCapStyle: 'round' as const, borderJoinStyle: 'round' as const,
              pointRadius: (c: { dataIndex: number }) => (c.dataIndex === lastAvg ? 4 : 0),
              pointHoverRadius: 0, pointBackgroundColor: tok('chart-line'), pointBorderColor: tok('card'), pointBorderWidth: 2,
              order: 1,
            }] : []),
            {
              label: 'Vikt', data: daily, parsing: false as const,
              showLine: week || N <= 40, borderColor: week ? tok('chart-line') : tok('text3'), borderWidth: week ? 1.8 : 1,
              pointRadius: week ? 2.6 : r, pointBackgroundColor: tok('text3'), pointBorderWidth: 0,
              pointHoverRadius: 4, pointHoverBackgroundColor: tok('chart-line'),
              order: 2,
            },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          layout: { padding: { top: 6, right: 4 } },
          interaction: { mode: 'nearest', intersect: false, axis: 'x' },
          scales: {
            x: {
              type: 'linear', min: week ? -0.3 : 0, max: week ? 6.3 : N,
              afterBuildTicks: placeTicks(xTicks),
              ticks: { color: tok('text2'), callback: (v) => xLabel(Number(v)), maxRotation: 0, autoSkip: false, padding: 6 },
              grid: { display: false }, border: { display: false },
            },
            y: {
              min: lo, max: hi,
              afterBuildTicks: placeTicks(yTicks),
              ticks: { color: tok('text2'), callback: (v) => formatNumber(Number(v)), padding: 6 },
              grid: grid(), border: { display: false, ...dashGrid },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...tooltip(),
              filter: (item) => item.dataset.label === 'Vikt',
              callbacks: {
                title: (items) => fmtDate(items[0].parsed.x ?? 0),
                label: (item) => {
                  const a = avg[item.parsed.x ?? 0]?.y;
                  return `${formatKg(item.parsed.y ?? 0)} kg${a != null && !week ? ` · snitt ${formatKg(a)}` : ''}`;
                },
              },
            },
          },
        },
        plugins: goal != null ? [refLine(goal, `Mål ${formatNumber(goal)} kg`, 'right')] : [],
      })}
    />
  );
}

/* ---------- session bars ---------- */

interface BarsProps {
  groups: BarGroup[];
  types: SessionType[];
  target?: number;
  /** År: the count above each bar. */
  values?: boolean;
  maxBar: number;
  /** Show every n-th label (the current one always). */
  every?: number;
  height: number;
}

/** Bars stacked by session type (first type at the bottom), with an optional dashed target line. */
export function SessionBars({ groups, types, target, values, maxBar, every = 1, height }: BarsProps) {
  const totals = groups.map(groupTotal);
  const max = Math.max(target ?? 0, ...totals, 1);
  const ordered = [...types].sort((a, b) => a.order - b.order).filter((t) => groups.some((g) => g.counts[t.id]));
  const key = [JSON.stringify(groups), types.map((t) => t.id + t.color).join(), target, values, maxBar, every, height];

  const valuesPlugin: Plugin = {
    id: 'values',
    afterDatasetsDraw(chart) {
      const { ctx, scales } = chart;
      ctx.save();
      ctx.fillStyle = tok('text'); ctx.textAlign = 'center';
      ctx.font = `600 10.5px ${Chart.defaults.font.family}`;
      totals.forEach((t, i) => { if (t) ctx.fillText(String(t), scales.x.getPixelForValue(i), scales.y.getPixelForValue(t) - 5); });
      ctx.restore();
    },
  };
  const basePlugin: Plugin = {
    id: 'base',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea: a, scales } = chart;
      const y = Math.round(scales.y.getPixelForValue(0)) + 0.5;
      ctx.save(); ctx.strokeStyle = tok('border'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a.left, y); ctx.lineTo(a.right, y); ctx.stroke(); ctx.restore();
    },
  };

  return (
    <ChartCanvas
      height={height}
      label={`Pass: ${groups.map((g, i) => `${g.title} ${totals[i]}`).join(', ')}`}
      deps={key}
      build={(): ChartConfiguration<'bar'> => ({
        type: 'bar',
        data: {
          labels: groups.map((g) => g.label),
          datasets: ordered.map((t, i) => ({
            label: t.name,
            data: groups.map((g) => g.counts[t.id] ?? 0),
            backgroundColor: tok(t.color),
            borderRadius: 2,
            borderSkipped: false,
            // A 1.5 px gap between the stacked parts.
            borderWidth: i === 0 ? 0 : { top: 0, left: 0, right: 0, bottom: 1.5 },
            borderColor: tok('card'),
            stack: 's',
            maxBarThickness: maxBar,
            categoryPercentage: 0.62,
            barPercentage: 1,
          })),
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          layout: { padding: { left: target != null ? 14 : 0, top: values ? 16 : 6 } },
          scales: {
            x: {
              stacked: true, grid: { display: false }, border: { display: false },
              ticks: {
                autoSkip: false, maxRotation: 0, padding: 4,
                color: (c) => (groups[c.index]?.mark ? tok('accent') : tok('text2')),
                font: (c) => ({ weight: groups[c.index]?.mark ? 700 : 400 }),
                callback: (_, i) => (i % every === (groups.length - 1) % every || groups[i]?.mark ? groups[i].label : ''),
              },
            },
            y: { stacked: true, display: false, min: 0, max: max * (target != null ? 1.08 : 1) },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...tooltip(),
              mode: 'index', intersect: false,
              callbacks: {
                title: (items) => `${groups[items[0].dataIndex].title}: ${totals[items[0].dataIndex]} pass`,
                label: (item) => (item.parsed.y ? `${item.dataset.label} ${item.parsed.y}` : ''),
              },
            },
          },
        },
        plugins: [basePlugin, ...(values ? [valuesPlugin] : []), ...(target != null ? [refLine(target, String(target), 'left')] : [])],
      })}
    />
  );
}

/* ---------- exercise chart ---------- */

interface ExerciseChartProps {
  points: { date: string; v: number }[];
  best: number;
  /** A color token, e.g. "hantel" (the "-ink" version is used when it exists). */
  color: string;
  end: string;
  height: number;
  unit: string;
  /** How values read (default: "12,5"); running pace reads "5:29". */
  format?: (v: number) => string;
  /** Lower is better (running pace): the axis is flipped so better is still up. */
  reverse?: boolean;
}

/** The best value of each session over time; the personal best is an accent ring. */
export function ExerciseChart({ points, best, color, end, height, unit, format = formatNumber, reverse = false }: ExerciseChartProps) {
  const first = points[0].date;
  const N = Math.max(1, daysBetween(first, end));
  const data = points.map((p) => ({ x: daysBetween(first, p.date), y: p.v }));
  const vs = points.map((p) => p.v);
  const min = Math.min(...vs), max = Math.max(...vs);
  const pad = (max - min) * 0.18 || 1;
  const months: number[] = []; const names = new Map<number, string>();
  const d = fromISO(first); d.setDate(1); d.setMonth(d.getMonth() + 1);
  for (; toISO(d) <= end; d.setMonth(d.getMonth() + 1)) { const x = daysBetween(first, toISO(d)); months.push(x); names.set(x, MONTHS_SHORT[d.getMonth()]); }
  const shown = months.length > 8 ? months.filter((_, i) => i % 2 === (months.length - 1) % 2) : months;
  const key = [JSON.stringify(data), best, color, end, height];

  return (
    <ChartCanvas
      height={height}
      label={`Bästa per pass, ${points.length} pass, rekord ${format(points[best].v)} ${unit}`}
      deps={key}
      build={(): ChartConfiguration<'line'> => {
        const c = tok(`${color}-ink`, color);
        return {
          type: 'line',
          data: {
            datasets: [
              { label: 'Rekord', data: [data[best]], parsing: false, showLine: false, pointRadius: 4.5, pointHoverRadius: 4.5, pointBackgroundColor: tok('card'), pointBorderColor: tok('accent'), pointBorderWidth: 2, order: 0 },
              { label: 'Pass', data, parsing: false, borderColor: c, borderWidth: 1.5, pointRadius: 1.6, pointBackgroundColor: c, pointBorderWidth: 0, pointHoverRadius: 3.5, order: 1 },
            ],
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            layout: { padding: { top: 4, right: 6 } },
            interaction: { mode: 'nearest', intersect: false, axis: 'x' },
            scales: {
              x: {
                type: 'linear', min: 0, max: N, afterBuildTicks: placeTicks(shown),
                ticks: { color: tok('text2'), callback: (v) => names.get(Number(v)) ?? '', maxRotation: 0, autoSkip: false, padding: 6 },
                grid: { display: false }, border: { display: false },
              },
              y: {
                min: min - pad, max: max + pad, reverse, afterBuildTicks: placeTicks(min === max ? [min] : [min, max]),
                ticks: { color: tok('text2'), callback: (v) => format(Number(v)), padding: 6 },
                grid: grid(), border: { display: false, ...dashGrid },
              },
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                ...tooltip(),
                filter: (item) => item.dataset.label === 'Pass',
                callbacks: {
                  title: (items) => { const p = points[items[0].dataIndex]; const f = fromISO(p.date); return `${f.getDate()} ${MONTHS_SHORT[f.getMonth()]}`; },
                  label: (item) => `${format(item.parsed.y ?? 0)} ${unit}`,
                },
              },
            },
          },
        };
      }}
    />
  );
}
