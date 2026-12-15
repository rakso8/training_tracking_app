import type { Day, Exercise, ExerciseEntry, SetValue } from '../data/types.ts';
import { formatNumber } from './format.ts';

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
