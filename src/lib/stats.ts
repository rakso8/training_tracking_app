import type { Day, Exercise, ExerciseEntry, SetValue } from '../data/types.ts';
import { formatNumber } from './format.ts';
import { addDays, isoWeek, mondayOf, MONTHS, MONTHS_SHORT, weekDates } from './dates.ts';

/**
 * An exercise entry counts only while its session type is on for the day: turning a type off
 * hides its entries (they stay saved and come back when the type is turned on again).
 */
export function countsOnDay(d: Day, ex: Exercise | undefined): boolean {
  return !ex?.defaultSessionType || d.sessionTypes.includes(ex.defaultSessionType);
}

/** The day's entries that count (see countsOnDay). */
export function activeEntries(d: Day, exercises: Exercise[]): ExerciseEntry[] {
  return d.exercises.filter((e) => countsOnDay(d, exercises.find((x) => x.id === e.exerciseId)));
}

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

/** 1710 → "28:30", 3725 → "1:02:05" */
export function formatDuration(totalSeconds: number): string {
  const t = Math.round(totalSeconds);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Seconds per km, or undefined without a distance. */
export function paceOf(s: SetValue): number | undefined {
  return s.km && s.seconds ? s.seconds / s.km : undefined;
}

/** 329 → "5:29" */
export const formatPace = (secondsPerKm: number) => formatDuration(secondsPerKm);

/** 1000 → "1 000" */
const formatMeters = (m: number) => m.toLocaleString('sv-SE');

/** Short value for one set, as shown in the set boxes. */
export function setLabel(kind: Exercise['kind'], s: SetValue): string[] {
  switch (kind) {
    case 'reps': return [String(s.reps ?? 0)];
    case 'time': return [`${s.seconds ?? 0} s`];
    case 'weightReps': return [`${formatNumber(s.weight ?? 0)}×${s.reps ?? 0}`];
    case 'cardio': return [`${s.minutes ?? 0} min`, `${s.watts ?? 0} W`];
    case 'run': {
      const pace = paceOf(s);
      return [`${formatNumber(s.km ?? 0)} km`, formatDuration(s.seconds ?? 0), ...(pace ? [`${formatPace(pace)}/km`] : [])];
    }
    case 'swim': return [`${formatMeters(s.meters ?? 0)} m`];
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
    case 'run': {
      const pace = paceOf(sets[0]);
      return `${name} ${formatNumber(sets[0].km ?? 0)} km${pace ? `, ${formatPace(pace)} min/km` : ''}`;
    }
    case 'swim': return `${name} ${formatMeters(sets[0].meters ?? 0)} m`;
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
  /** The value charted: most reps, longest hold, heaviest kg, highest watts, fastest pace (s/km), longest swim (m). */
  v: number;
  /** Tie-break: reps at the heaviest weight (weight × reps); minutes (cardio); km (run). */
  v2: number;
  entry: ExerciseEntry;
}

/** Running: a lower pace is better. Everything else: higher is better. */
export const lowerIsBetter = (kind: Exercise['kind']) => kind === 'run';

/** Is point p better than q? */
function beats(kind: Exercise['kind'], p: { v: number; v2: number }, q: { v: number; v2: number }): boolean {
  if (p.v !== q.v) return lowerIsBetter(kind) ? p.v < q.v : p.v > q.v;
  return p.v2 > q.v2;
}

/** The best value of each session, oldest first. */
export function exerciseSeries(days: Day[], ex: Exercise): ExercisePoint[] {
  const pts: ExercisePoint[] = [];
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!countsOnDay(d, ex)) continue;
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
        case 'run': {
          const pace = paceOf(e.sets[0]);
          if (pace == null) continue; // no distance or time: nothing to compare
          v = pace; v2 = e.sets[0].km ?? 0; break;
        }
        case 'swim': v = Math.max(...e.sets.map((s) => s.meters ?? 0)); break;
      }
      const p = { v, v2 };
      if (!best || beats(ex.kind, p, best)) best = { date: d.date, v, v2, entry: e };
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
    if (p.v !== q.v ? beats(kind, p, q) : kind === 'weightReps' && p.v2 > q.v2) b = i;
  });
  return b;
}

/** How a charted value reads: "5:29" for pace, "1 000" for meters, "12,5" otherwise. */
export function formatValue(kind: Exercise['kind'], v: number): string {
  if (kind === 'run') return formatPace(v);
  if (kind === 'swim') return formatMeters(v);
  return formatNumber(v);
}

/** Unit for the exercise chart. */
export function chartUnit(kind: Exercise['kind']): string {
  switch (kind) {
    case 'weightReps': return 'kg';
    case 'cardio': return 'W';
    case 'time': return 's';
    case 'run': return 'min/km';
    case 'swim': return 'm';
    case 'reps': return 'reps';
  }
}

/** "7" + "reps", "90" + "s", "14" + "kg × 10", "136" + "W · 30 min" */
export function recordLabel(kind: Exercise['kind'], p: ExercisePoint): [string, string] {
  switch (kind) {
    case 'reps': return [String(p.v), 'reps'];
    case 'time': return [String(p.v), 's'];
    case 'weightReps': return [formatNumber(p.v), `kg × ${p.v2}`];
    case 'cardio': return [String(p.v), `W · ${p.v2} min`];
    case 'run': return [formatPace(p.v), `min/km · ${formatNumber(p.v2)} km`];
    case 'swim': return [formatMeters(p.v), 'm'];
  }
}
