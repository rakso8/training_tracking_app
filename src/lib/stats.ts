import type { Day, Exercise, ExerciseEntry, SetValue } from '../data/types.ts';
import { formatNumber } from './format.ts';
import { addDays, isoWeek, mondayOf, MONTHS, MONTHS_SHORT, weekDates } from './dates.ts';

/** A session counts once per session type per day; away days never count. */
export function sessionCount(days: Day[]): number {
  return days.reduce((n, d) => n + (d.status === 'away' ? 0 : d.sessionTypes.length), 0);
}

export function average(xs: number[]): number | undefined {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined;
}

/** 7-day trailing average of daily weights. `values[i]` is the weight on day i (or undefined). */
export function rolling7(values: (number | undefined)[]): (number | undefined)[] {
  return values.map((_, i) => average(values.slice(Math.max(0, i - 6), i + 1).filter((v): v is number => v != null)));
}

/** Short value for one set, as shown in the set boxes. */
export function setLabel(kind: Exercise['kind'], s: SetValue): string[] {
  switch (kind) {
    case 'reps': return [String(s.reps ?? 0)];
    case 'time': return [`${s.seconds ?? 0} s`];
    case 'weightReps': return [`${formatNumber(s.weight ?? 0)}×${s.reps ?? 0}`];
    case 'cardio': return [`${s.minutes ?? 0} min`, `${s.watts ?? 0} W`];
  }
}

function optionLabel(ex: Exercise | undefined, e: ExerciseEntry): string {
  const o = ex?.option;
  if (!o || !e.options) return '';
  const v = e.options[o.key];
  if (o.kind === 'toggle') return v === true ? ` (${o.short})` : '';
  return typeof v === 'string' ? ` ${v}` : '';
}

/** "Pull-ups 6·5·5", "Cykling 30 min, 132 W", "Split squats 10 kg × 8·8" */
export function entrySummary(ex: Exercise | undefined, e: ExerciseEntry): string {
  const name = (ex?.shortName ?? ex?.name ?? 'Övning') + optionLabel(ex, e);
  const sets = e.sets;
  if (!ex || sets.length === 0) return name;
  switch (ex.kind) {
    case 'reps': return `${name} ${sets.map((s) => s.reps ?? 0).join('·')}`;
    case 'time': return `${name} ${sets.map((s) => s.seconds ?? 0).join('·')} s`;
    case 'weightReps': {
      const w = sets[0].weight ?? 0;
      if (sets.every((s) => (s.weight ?? 0) === w)) return `${name} ${formatNumber(w)} kg × ${sets.map((s) => s.reps ?? 0).join('·')}`;
      return `${name} ${sets.map((s) => `${formatNumber(s.weight ?? 0)}×${s.reps ?? 0}`).join(' · ')}`;
    }
    case 'cardio': return `${name} ${sets[0].minutes ?? 0} min, ${sets[0].watts ?? 0} W`;
  }
}

/** "6 · 5 · 5" for the sheet's "Förra gången" line. */
export function lastTimeLabel(ex: Exercise, e: ExerciseEntry): string {
  return e.sets.map((s) => setLabel(ex.kind, s).join(', ')).join(' · ');
}

/* ---------- Stage 2: Månad, Framsteg, År ---------- */

/** Sessions per session type id (away days never count). */
export function countByType(days: Day[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of days) if (d.status !== 'away') for (const t of d.sessionTypes) out[t] = (out[t] ?? 0) + 1;
  return out;
}

export interface BarGroup {
  label: string;
  counts: Record<string, number>;
  /** The current week/month: label in bold accent. */
  mark?: boolean;
  /** Away days in the group (weeks mostly away are left out of the average). */
  away: number;
  /** Tooltip / table title, e.g. "Vecka 50" or "December". */
  title: string;
}

export const groupTotal = (g: BarGroup) => Object.values(g.counts).reduce((a, b) => a + b, 0);

/** The last n ISO weeks up to and including the week of `end`. */
export function weekGroups(days: Day[], end: string, n: number): BarGroup[] {
  const lastMon = mondayOf(end);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const out: BarGroup[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const mon = addDays(lastMon, -7 * i);
    const ds = weekDates(mon).map((d) => byDate.get(d)).filter((d): d is Day => !!d);
    const week = isoWeek(mon).week;
    out.push({ label: String(week), title: `Vecka ${week}`, counts: countByType(ds), away: ds.filter((d) => d.status === 'away').length, mark: i === 0 });
  }
  return out;
}

/** The last n months up to and including the month of `end`. */
export function monthGroups(days: Day[], end: string, n: number): BarGroup[] {
  const y = Number(end.slice(0, 4)), m = Number(end.slice(5, 7)) - 1;
  const out: BarGroup[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = y * 12 + m - i, yy = Math.floor(t / 12), mm = t % 12;
    const prefix = `${yy}-${String(mm + 1).padStart(2, '0')}`;
    const ds = days.filter((d) => d.date.startsWith(prefix));
    out.push({ label: MONTHS_SHORT[mm], title: `${MONTHS[mm]} ${yy}`, counts: countByType(ds), away: ds.filter((d) => d.status === 'away').length, mark: i === 0 });
  }
  return out;
}

/** Average per group, leaving out the current one and weeks spent mostly away (4+ days). */
export function groupAverage(groups: BarGroup[], weekly: boolean): number | undefined {
  return average(groups.filter((g) => !g.mark && (!weekly || g.away < 4)).map(groupTotal));
}

export interface MonthSummary {
  month: number; // 0–11
  counts: Record<string, number>;
  total: number;
  rest: number;
  away: number;
  avgWeight?: number;
  /** Change in average weight from the month before. */
  change?: number;
  any: boolean;
}

/** Twelve months of a year (År). */
export function yearMonths(days: Day[], year: number, prevDecemberAvg?: number): MonthSummary[] {
  const out: MonthSummary[] = [];
  for (let m = 0; m < 12; m++) {
    const prefix = `${year}-${String(m + 1).padStart(2, '0')}`;
    const ds = days.filter((d) => d.date.startsWith(prefix));
    const counts = countByType(ds);
    out.push({
      month: m, counts, total: Object.values(counts).reduce((a, b) => a + b, 0),
      rest: ds.filter((d) => d.status === 'rest').length,
      away: ds.filter((d) => d.status === 'away').length,
      avgWeight: average(ds.map((d) => d.weight).filter((w): w is number => w != null)),
      any: ds.length > 0,
    });
  }
  out.forEach((o, i) => {
    const prev = i === 0 ? prevDecemberAvg : out[i - 1].avgWeight;
    if (prev != null && o.avgWeight != null) o.change = o.avgWeight - prev;
  });
  return out;
}

/** Change in weight over a period: last weight in it minus the last weight before it (or its first). */
export function weightChange(days: Day[], from: string, to: string): number | undefined {
  const ws = days.filter((d) => d.weight != null).sort((a, b) => a.date.localeCompare(b.date));
  const inside = ws.filter((d) => d.date >= from && d.date <= to);
  if (!inside.length) return undefined;
  const before = ws.filter((d) => d.date < from).pop();
  const base = before ?? inside[0];
  return inside[inside.length - 1].weight! - base.weight!;
}

/* ---------- personal bests ---------- */

export interface ExercisePoint {
  date: string;
  /** The value charted: most reps, longest hold, heaviest kg, highest watts. */
  v: number;
  /** Tie-break: reps at the heaviest weight (weight × reps); minutes (cardio). */
  v2: number;
  entry: ExerciseEntry;
}

/** The best value of each session, oldest first. */
export function exerciseSeries(days: Day[], ex: Exercise): ExercisePoint[] {
  const pts: ExercisePoint[] = [];
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    let best: ExercisePoint | undefined;
    for (const e of d.exercises) {
      if (e.exerciseId !== ex.id || !e.sets.length) continue;
      let v = 0, v2 = 0;
      switch (ex.kind) {
        case 'reps': v = Math.max(...e.sets.map((s) => s.reps ?? 0)); break;
        case 'time': v = Math.max(...e.sets.map((s) => s.seconds ?? 0)); break;
        case 'weightReps':
          v = Math.max(...e.sets.map((s) => s.weight ?? 0));
          v2 = Math.max(...e.sets.filter((s) => (s.weight ?? 0) === v).map((s) => s.reps ?? 0));
          break;
        case 'cardio': {
          const s = e.sets.reduce((a, b) => ((b.watts ?? 0) > (a.watts ?? 0) ? b : a));
          v = s.watts ?? 0; v2 = s.minutes ?? 0; break;
        }
      }
      if (!best || v > best.v || (v === best.v && v2 > best.v2)) best = { date: d.date, v, v2, entry: e };
    }
    if (best) pts.push(best);
  }
  return pts;
}

/** Index of the personal best (the first time it was reached). */
export function bestIndex(pts: ExercisePoint[], kind: Exercise['kind']): number {
  let b = 0;
  pts.forEach((p, i) => {
    const q = pts[b];
    if (p.v > q.v || (kind === 'weightReps' && p.v === q.v && p.v2 > q.v2)) b = i;
  });
  return b;
}

/** "7" + "reps", "90" + "s", "14" + "kg × 10", "136" + "W · 30 min" */
export function recordLabel(kind: Exercise['kind'], p: ExercisePoint): [string, string] {
  switch (kind) {
    case 'reps': return [String(p.v), 'reps'];
    case 'time': return [String(p.v), 's'];
    case 'weightReps': return [formatNumber(p.v), `kg × ${p.v2}`];
    case 'cardio': return [String(p.v), `W · ${p.v2} min`];
  }
}
