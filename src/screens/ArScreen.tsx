import { useState } from 'react';
import { SessionBars } from '../components/Chart.tsx';
import { typeShort } from '../components/Calendar.tsx';
import { Chevrons, ScreenHeader, Stats } from '../components/Header.tsx';
import { useAllDays, useSessionTypes, useSettings } from '../data/hooks.ts';
import { capitalize, daysBetween, fromISO, MONTHS, MONTHS_SHORT } from '../lib/dates.ts';
import { formatKg, formatKgDiff } from '../lib/format.ts';
import { useWide } from '../lib/layout.ts';
import { average, weightChange, yearMonths, type BarGroup } from '../lib/stats.ts';
import { useToday } from '../lib/useToday.ts';

/** Replaces the old sheet's "tot" tab: the year at a glance. */
export function ArScreen() {
  const today = useToday();
  const wide = useWide();
  const days = useAllDays();
  const settings = useSettings();
  const types = useSessionTypes();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  if (!days || !settings) return <div className="screen" />;

  const ordered = [...types].sort((a, b) => a.order - b.order);
  const hasYear = (y: number) => days.some((d) => d.date.startsWith(`${y}-`)) || y === Number(settings.startDate.slice(0, 4));
  const canPrev = hasYear(year - 1);
  const canNext = year < thisYear;

  const prevDec = average(days.filter((d) => d.date.startsWith(`${year - 1}-12`) && d.weight != null).map((d) => d.weight!));
  const months = yearMonths(days, year, prevDec);
  const total = months.reduce((a, m) => a + m.total, 0);
  const change = weightChange(days, `${year}-01-01`, `${year}-12-31`);
  const sinceStart = Math.max(0, daysBetween(settings.startDate, today));
  const isCur = year === thisYear;
  const curM = Number(today.slice(5, 7)) - 1;
  const start = fromISO(settings.startDate);

  const stats = [
    { v: total, s: 'pass' },
    { v: change != null ? formatKgDiff(change) : '–', s: 'kg i år' },
    { v: sinceStart, s: 'dagar sedan start' },
  ];

  const groups: BarGroup[] = months.map((m) => ({
    label: wide ? MONTHS_SHORT[m.month] : MONTHS_SHORT[m.month][0].toUpperCase(),
    title: capitalize(MONTHS[m.month]),
    counts: m.counts,
    away: m.away,
    mark: isCur && m.month === curM,
  }));
  const yearCounts = (id: string) => months.reduce((a, m) => a + (m.counts[id] ?? 0), 0);
  const active = months.filter((m) => m.any);

  const bars = (
    <section className={`card${wide ? ' span' : ''}`} aria-label="Pass per månad">
      <div className="card-h">Pass per månad</div>
      <div className="chart-wrap">
        <SessionBars groups={groups} types={types} values maxBar={wide ? 46 : 18} height={wide ? 240 : 170} />
      </div>
      <div className="legend">
        {ordered.map((t) => <span key={t.id}><i style={{ background: `var(--${t.color})` }} />{typeShort(t)} {yearCounts(t.id)}</span>)}
      </div>
    </section>
  );

  const monthName = (m: number) => capitalize(MONTHS[m]);
  const list = wide ? (
    <section className="card span" aria-label="Månader">
      <div className="card-h">Månader</div>
      {active.length ? (
        <table className="tbl">
          <thead>
            <tr>
              <th>Månad</th><th>Pass</th>
              {ordered.map((t) => <th key={t.id}><i className="mk" style={{ background: `var(--${t.color})` }} />{typeShort(t)}</th>)}
              <th>Vila</th><th>Borta</th><th>Snittvikt</th><th>Mot månaden innan</th>
            </tr>
          </thead>
          <tbody>
            {active.map((m) => (
              <tr key={m.month} className={isCur && m.month === curM ? 'cur' : undefined}>
                <td>{monthName(m.month)}{isCur && m.month === curM && <span className="mut hittills"> hittills</span>}</td>
                <td><b>{m.total}</b></td>
                {ordered.map((t) => <td key={t.id}>{m.counts[t.id] ?? 0}</td>)}
                <td className="mut">{m.rest}</td>
                <td className="mut">{m.away}</td>
                <td>{m.avgWeight != null ? `${formatKg(m.avgWeight)} kg` : '–'}</td>
                <td className={m.change != null && m.change < -0.04 ? 'pos' : 'mut'}>{m.change != null ? `${formatKgDiff(m.change)} kg` : '–'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Totalt</td><td>{total}</td>
              {ordered.map((t) => <td key={t.id}>{yearCounts(t.id)}</td>)}
              <td>{active.reduce((a, m) => a + m.rest, 0)}</td>
              <td>{active.reduce((a, m) => a + m.away, 0)}</td>
              <td>{(() => { const a = average(days.filter((d) => d.date.startsWith(`${year}-`) && d.weight != null).map((d) => d.weight!)); return a != null ? `${formatKg(a)} kg` : '–'; })()}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      ) : <p className="empty">Inget loggat det här året.</p>}
    </section>
  ) : (
    <section className="card" aria-label="Månader">
      <div className="card-h">Månader</div>
      {active.length ? (
        <>
          <div className="mrow mh"><span className="grow">Månad</span><span className="c">Pass</span><span className="c2">Snittvikt</span></div>
          {active.map((m) => (
            <div className="mrow" key={m.month}>
              <span className={`grow${isCur && m.month === curM ? ' cur' : ''}`}>
                {monthName(m.month)}{isCur && m.month === curM && <small>hittills</small>}
              </span>
              <span className="c">{m.total}</span>
              <span className="c2">{m.avgWeight != null ? `${formatKg(m.avgWeight)} kg` : '–'}</span>
            </div>
          ))}
        </>
      ) : <p className="empty">Inget loggat det här året.</p>}
    </section>
  );

  return (
    <div className="screen">
      <ScreenHeader
        title={String(year)}
        sub={`Sedan start ${start.getDate()} ${MONTHS[start.getMonth()]}${year === start.getFullYear() ? '' : ` ${start.getFullYear()}`}`}
        chev={<Chevrons what="år" onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} canPrev={canPrev} canNext={canNext} />}
        phone={<Stats items={stats} />}
        wide={<Stats items={stats} />}
      />
      {wide ? <div className="d-body">{bars}{list}</div> : <div className="body">{bars}{list}</div>}
    </div>
  );
}
