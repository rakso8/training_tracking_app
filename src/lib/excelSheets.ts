/** What goes into the Excel export (SPEC.md → Data storage → Excel export). Pure, testable in Node. */
import type { Day, Exercise, SessionType, WeekNote } from '../data/types.ts';
import { addDays, isoWeek, weekKey, WEEKDAYS } from './dates.ts';
import type { Cell, SheetData } from './xlsx.ts';
import { activeEntries, entrySummary } from './stats.ts';

export interface ExcelInput {
  from: string;
  to: string;
  days: Day[];
  weekNotes: WeekNote[];
  sessionTypes: SessionType[];
  exercises: Exercise[];
}

const STATUS: Record<Day['status'], string> = { training: 'Träning', rest: 'Vila', away: 'Borta', unlogged: '' };

/** One row per day, one row per set, and the week notes for the weeks in the period. */
export function buildTrainingSheets({ from, to, days, weekNotes, sessionTypes, exercises }: ExcelInput): SheetData[] {
  const byDate = new Map(days.filter((d) => !d.deleted).map((d) => [d.date, d]));
  const typeName = (id: string) => sessionTypes.find((t) => t.id === id)?.name ?? id;
  const exById = new Map(exercises.map((e) => [e.id, e]));

  const dayRows: Cell[][] = [];
  const setRows: Cell[][] = [];
  const weeks = new Set<string>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    weeks.add(weekKey(date));
    const d = byDate.get(date);
    const wd = WEEKDAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7];
    dayRows.push([
      { date },
      wd,
      isoWeek(date).week,
      d ? STATUS[d.status] : '',
      d && d.status !== 'away' ? d.sessionTypes.length || null : null,
      d ? d.sessionTypes.map(typeName).join(', ') : '',
      d?.weight != null ? { kg: d.weight } : null,
      d ? activeEntries(d, exercises).map((e) => entrySummary(exById.get(e.exerciseId), e)).join(' · ') : '',
      d?.note ?? '',
    ]);
    for (const e of d ? activeEntries(d, exercises) : []) {
      const ex = exById.get(e.exerciseId);
      const opt = ex?.option && e.options?.[ex.option.key];
      const optText = ex?.option?.kind === 'toggle' ? (opt === true ? ex.option.label : '') : typeof opt === 'string' ? opt : '';
      e.sets.forEach((s, i) => setRows.push([
        { date }, ex?.name ?? e.exerciseId, optText, i + 1,
        s.reps ?? null, s.seconds ?? null, s.weight ?? null, s.minutes ?? null, s.watts ?? null,
        s.km ?? null, s.meters ?? null,
      ]));
    }
  }

  const noteRows: Cell[][] = weekNotes
    .filter((w) => !w.deleted && w.text.trim() && weeks.has(w.week))
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((w) => [w.week.replace('-W', ' v'), w.text]);

  return [
    {
      name: 'Dagar',
      widths: [12, 10, 7, 9, 6, 26, 7, 60, 40],
      header: ['Datum', 'Veckodag', 'Vecka', 'Status', 'Pass', 'Passtyp', 'Vikt', 'Övningar', 'Anteckning'],
      rows: dayRows,
    },
    {
      name: 'Pass',
      widths: [12, 24, 16, 5, 6, 9, 6, 8, 6, 6, 7],
      // Löpning: total time in Sekunder, distance in Km. Simning: Meter.
      header: ['Datum', 'Övning', 'Alternativ', 'Set', 'Reps', 'Sekunder', 'Kg', 'Minuter', 'Watt', 'Km', 'Meter'],
      rows: setRows,
    },
    { name: 'Veckoanteckningar', widths: [10, 80], header: ['Vecka', 'Anteckning'], rows: noteRows },
  ];
}
