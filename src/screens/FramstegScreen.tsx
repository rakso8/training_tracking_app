import { useState } from 'react';
import { ExerciseChart, SessionBars, WeightChart } from '../components/Chart.tsx';
import { typeShort } from '../components/Calendar.tsx';
import { Segmented } from '../components/Controls.tsx';
import { ScreenHeader, Stats } from '../components/Header.tsx';
import { useAllDays, useExercises, useSessionTypes, useSettings } from '../data/hooks.ts';
import type { Day, Exercise, SessionType } from '../data/types.ts';
import { addDays, formatShortDate, fromISO, MONTHS, MONTHS_SHORT, WEEKDAYS_SHORT, weekdayIndex } from '../lib/dates.ts';
import { formatKg, formatKgDiff, formatNumber } from '../lib/format.ts';
import { useWide, useWide3 } from '../lib/layout.ts';
import {
  bestIndex, chartUnit, exerciseSeries, formatValue, lowerIsBetter, groupAverage, monthGroups, recordLabel, setLabel, weekGroups,
} from '../lib/stats.ts';
import { useToday } from '../lib/useToday.ts';

type Period = '1' | '3' | '6' | 'all';
const PERIODS: { value: Period; label: string }[] = [
  { value: '1', label: '1 mån' }, { value: '3', label: '3 mån' }, { value: '6', label: '6 mån' }, { value: 'all', label: 'Allt' },
];

/** "16 april" (with the year when it is not this year). */
function sinceLabel(date: string, today: string): string {
  const d = fromISO(date);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${d.getFullYear()}`}`;
}

export function FramstegScreen() {
  const today = useToday();
  const wide = useWide();
  const wide3 = useWide3();
  const days = useAllDays();
  const settings = useSettings();
  const types = useSessionTypes();
  const exercises = useExercises();
  if (!days || !settings) return <div className="screen" />;

  const start = settings.startDate;
  const goal = settings.goalWeight;
  const weights = days.filter((d) => d.weight != null && d.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const firstW = weights.find((d) => d.date >= start) ?? weights[0];
  const latest = weights[weights.length - 1];
  const lost = latest && firstW ? latest.weight! - firstW.weight! : undefined;
  const left = latest && goal != null ? latest.weight! - goal : undefined;
  const leftText = left == null ? null : left > 0.05 ? `${formatKg(left)} kg kvar till målet` : 'målet är nått';

  const sinceText = `Sedan ${sinceLabel(start, today)}`;
  const phoneHead = (
    <>
      <div className="h-label">Vikt</div>
      <div className="h-row"><span className="h-big">{latest ? formatKg(latest.weight!) : '–'}<small>kg</small></span></div>
      {lost != null && (
        <div className="h-meta">
          <b className={lost < -0.05 ? 'pos' : undefined}>{formatKgDiff(lost)} kg</b> sedan start{leftText && ` · ${leftText}`}
        </div>
      )}
    </>
  );
  const wideHead = (
    <Stats items={[
      { v: <>{latest ? formatKg(latest.weight!) : '–'}<small>kg</small></>, s: 'senaste vikt' },
      { v: lost != null ? <span className={lost < -0.05 ? 'pos' : undefined}>{formatKgDiff(lost)}</span> : '–', s: 'kg sedan start' },
      ...(goal != null ? [{ v: left != null ? (left > 0.05 ? formatKg(left) : '0') : '–', s: 'kg kvar till målet' }] : []),
    ]} />
  );

  const cols = wide3 ? 3 : 2;
  const weightCard = <WeightCard days={days} start={start} firstWeight={weights[0]?.date} today={today} goal={goal} wide={wide} />;
  const sessions = <SessionsCard days={days} types={types} today={today} target={settings.weeklyTarget} n={wide ? 16 : 12} />;
  const records = <RecordCard days={days} exercises={exercises} today={today} wide={wide} span={wide ? cols - 1 : 0} />;

  return (
    <div className="screen">
      <ScreenHeader title="Framsteg" sub={wide ? `Sedan ${sinceLabel(start, '')}` : sinceText} phone={phoneHead} wide={wideHead} />
      {wide ? (
        <div className="d-body" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, alignItems: 'stretch' }}>
          {weightCard}{sessions}{records}
        </div>
      ) : (
        <div className="body">{weightCard}{sessions}{records}</div>
      )}
    </div>
  );
}

function WeightCard({ days, start, firstWeight, today, goal, wide }: {
  days: Day[]; start: string; firstWeight?: string; today: string; goal?: number; wide: boolean;
}) {
  const [period, setPeriod] = useState<Period>('all');
  const allFrom = firstWeight && firstWeight < start ? firstWeight : start;
  const from = period === 'all' ? allFrom : addDays(today, -Math.round(Number(period) * 30.4));
  const seg = <Segmented className={wide ? 'mini-seg' : 'seg'} options={PERIODS} value={period} onChange={setPeriod} />;
  return (
    <section className={`card${wide ? ' span' : ''}`} aria-label="Vikt">
      <div className="card-h">Vikt{wide && <span className="r">{seg}</span>}</div>
      {!wide && seg}
      <div className="chart-wrap">
        <WeightChart days={days} from={from} to={today} end={today} goal={goal} height={wide ? 300 : 190} />
      </div>
      <div className="legend">
        <span><i className="dot" />Dagsvikt</span>
        <span><i className="ln" />Snitt 7 dagar</span>
        {goal != null && <span><i className="dash" />Mål</span>}
      </div>
    </section>
  );
}

function SessionsCard({ days, types, today, target, n }: {
  days: Day[]; types: SessionType[]; today: string; target: number; n: number;
}) {
  const [by, setBy] = useState<'week' | 'month'>('week');
  const weekly = by === 'week';
  const groups = weekly ? weekGroups(days, today, n) : monthGroups(days, today, 12);
  const avg = groupAverage(groups, weekly);
  const used = [...types].sort((a, b) => a.order - b.order);
  return (
    <section className="card" aria-label="Pass per vecka">
      <div className="card-h">
        {weekly ? 'Pass per vecka' : 'Pass per månad'}
        <span className="r">
          <Segmented className="mini-seg" options={[{ value: 'week', label: 'Vecka' }, { value: 'month', label: 'Månad' }]} value={by} onChange={setBy} />
        </span>
      </div>
      <div className="chart-wrap">
        <SessionBars groups={groups} types={types} target={weekly ? target : undefined} maxBar={26} every={weekly ? (n > 12 ? 3 : 2) : 2} height={150} />
      </div>
      <div className="legend">
        {used.map((t) => <span key={t.id}><i style={{ background: `var(--${t.color})` }} />{typeShort(t)}</span>)}
        {weekly && <span><i className="dash" />Mål {target}</span>}
        {avg != null && <span className="r">Snitt {formatNumber(Math.round(avg * 10) / 10)} per {weekly ? 'vecka' : 'månad'}</span>}
      </div>
    </section>
  );
}

const shortDate = (date: string) => {
  const d = fromISO(date);
  return `${WEEKDAYS_SHORT[weekdayIndex(date)]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};

function RecordCard({ days, exercises, today, wide, span }: {
  days: Day[]; exercises: Exercise[]; today: string; wide: boolean; span: number;
}) {
  const [id, setId] = useState<string | undefined>();
  const ex = exercises.find((e) => e.id === id) ?? exercises[0];
  if (!ex) return null;
  const pts = exerciseSeries(days, ex);
  const b = pts.length ? bestIndex(pts, ex.kind) : -1;
  const [value, unit] = b >= 0 ? recordLabel(ex.kind, pts[b]) : ['', ''];
  const color = ex.defaultSessionType === 'kondition' ? 'kondition' : 'hantel';
  return (
    <section className="card rec-card" style={span > 1 ? { gridColumn: `span ${span}` } : undefined} aria-label="Rekord">
      <div className="picker in-card" role="group" aria-label="Övning">
        {exercises.map((e) => (
          <button key={e.id} className="press" aria-pressed={e.id === ex.id} onClick={() => setId(e.id)}>{e.shortName ?? e.name}</button>
        ))}
      </div>
      {b < 0 ? (
        <p className="empty">Inga pass med {ex.name.toLowerCase()} loggade än.</p>
      ) : (
        <>
          <div className="card-h">Rekord<span className="r">{formatShortDate(pts[b].date, today)}</span></div>
          <div className="pb-row"><span className="pb-v">{value}<small>{unit}</small></span></div>
          <div className="chart-wrap">
            <ExerciseChart points={pts} best={b} color={color} end={today} height={wide ? 160 : 140} unit={chartUnit(ex.kind)} format={(v) => formatValue(ex.kind, v)} reverse={lowerIsBetter(ex.kind)} />
          </div>
          <div className="card-h" style={{ marginTop: '.875rem' }}>Senaste passen</div>
          <div className="lastrows">
            {pts.slice(-4).reverse().map((p) => (
              <div className="ex-row" key={p.date}>
                <span className="grow n">{shortDate(p.date)}</span>
                <span className="sets">{p.entry.sets.flatMap((s, i) => setLabel(ex.kind, s).map((l, j) => <span key={`${i}-${j}`}>{l}</span>))}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
