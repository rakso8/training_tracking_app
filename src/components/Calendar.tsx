import type { CSSProperties } from 'react';
import type { Day, SessionType } from '../data/types.ts';
import { addDays, daysInMonth, formatLongDate, toISO, WEEKDAY_LETTERS, WEEKDAYS_SHORT, weekdayIndex } from '../lib/dates.ts';
import { formatKg } from '../lib/format.ts';
import { dayStateLabel } from './DayTile.tsx';

/** How strongly each session type tints a calendar cell (light colors need more). */
const TINT: Record<string, number> = { hantel: 17, kondition: 30 };
const tint = (t: SessionType) => `color-mix(in srgb, var(--${t.color}) ${TINT[t.color] ?? 24}%, transparent)`;

/** Short name for legends: "Styrka", "Kondition" (falls back to the name without "träning"). */
export const typeShort = (t: SessionType) => t.short || t.name.replace(/träning$/i, '') || t.name;

interface Props {
  year: number;
  month: number; // 0–11
  days: Day[];
  types: SessionType[];
  today: string;
  /** PC: 84 px cells with the weight in the corner. */
  large?: boolean;
  /** Tapping a past day opens it for editing. */
  onOpen?: (date: string) => void;
}

/** The month calendar, each day colored by its state, and the legend that carries the counts. */
export function Calendar({ year, month, days, types, today, large, onOpen }: Props) {
  const first = toISO(new Date(year, month, 1, 12));
  const byDate = new Map(days.map((d) => [d.date, d]));
  const n = daysInMonth(year, month);
  const ordered = [...types].sort((a, b) => a.order - b.order);
  const inMonth: Day[] = [];

  const cells = [];
  for (let i = 0; i < weekdayIndex(first); i++) cells.push(<div key={`b${i}`} />);
  for (let i = 0; i < n; i++) {
    const date = addDays(first, i);
    const d = byDate.get(date);
    if (d) inMonth.push(d);
    const future = date > today;
    const dayTypes = d?.status === 'training'
      ? d.sessionTypes.map((id) => ordered.find((t) => t.id === id)).filter((t): t is SessionType => !!t).sort((a, b) => a.order - b.order)
      : [];
    const cls = ['cel'];
    const style: CSSProperties = {};
    let bar: string | null = null;
    if (dayTypes.length === 1) {
      cls.push('tr'); style.background = tint(dayTypes[0]); bar = `var(--${dayTypes[0].color})`;
    } else if (dayTypes.length >= 2) {
      const [a, b] = dayTypes;
      cls.push('tr');
      style.background = `linear-gradient(135deg, ${tint(a)} 50%, ${tint(b)} 50%)`;
      bar = `linear-gradient(90deg, var(--${a.color}) 50%, var(--${b.color}) 50%)`;
    } else if (d?.status === 'rest') cls.push('r');
    else if (d?.status === 'away') cls.push('a');
    else if (future) cls.push('f');
    else cls.push('u');
    if (date === today) cls.push('today');

    const label = `${formatLongDate(date)}, ${dayStateLabel(d, types, future)}${d?.weight != null ? `, ${formatKg(d.weight)} kg` : ''}`;
    const inner = large ? (
      <>
        <span className="dn">{i + 1}</span>
        <span className="cw">{d?.weight != null ? formatKg(d.weight) : ''}</span>
      </>
    ) : i + 1;
    const content = <>{inner}{bar && <i className="bar" style={{ background: bar }} />}</>;
    cells.push(onOpen && !future
      ? <button key={date} className={`${cls.join(' ')} press`} style={style} aria-label={label} onClick={() => onOpen(date)}>{content}</button>
      : <div key={date} className={cls.join(' ')} style={style} aria-label={label} role="img">{content}</div>);
  }

  const counts = new Map<string, number>();
  for (const d of inMonth) if (d.status === 'training') for (const t of d.sessionTypes) counts.set(t, (counts.get(t) ?? 0) + 1);
  const rest = inMonth.filter((d) => d.status === 'rest').length;
  const away = inMonth.filter((d) => d.status === 'away').length;

  return (
    <>
      <div className={`${large ? 'cal-lg' : 'cal'}${onOpen ? ' editable' : ''}`}>
        <div className="calh" aria-hidden="true">{(large ? WEEKDAYS_SHORT : WEEKDAY_LETTERS).map((x, i) => <span key={i}>{x}</span>)}</div>
        <div className="calg">{cells}</div>
      </div>
      <div className="legend">
        {ordered.map((t) => (
          <span key={t.id}><i style={{ background: `var(--${t.color})` }} />{typeShort(t)} {counts.get(t.id) ?? 0}</span>
        ))}
        <span><i className="lg-rest" />Vila {rest}</span>
        <span><i className="lg-away" />Borta {away}</span>
      </div>
    </>
  );
}
