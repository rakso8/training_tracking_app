import { useState } from 'react';
import { Calendar } from '../components/Calendar.tsx';
import { WeightChart } from '../components/Chart.tsx';
import { Chevrons, ScreenHeader, Stats } from '../components/Header.tsx';
import { Pager } from '../components/Pager.tsx';
import { useDays, useExercises, useFirstDate, useLive, useSessionTypes, useSettings } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import type { Day } from '../data/types.ts';
import { addDays, capitalize, daysInMonth, monthName, monthRange, MONTHS_SHORT } from '../lib/dates.ts';
import { useEditMode } from '../lib/edit.tsx';
import { formatKg, formatKgDiff } from '../lib/format.ts';
import { useWide } from '../lib/layout.ts';
import { average, countsOnDay, sessionCount } from '../lib/stats.ts';
import { useToday } from '../lib/useToday.ts';
import { DaySheet } from './DaySheet.tsx';

const idx = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

export function ManadScreen() {
  const today = useToday();
  const wide = useWide();
  const { canEdit } = useEditMode();
  const settings = useSettings();
  const first = useFirstDate();
  const thisMonth = idx(today);
  const [[t, direction], setMonth] = useState<[number, number]>([thisMonth, 0]);
  const [openDay, setOpenDay] = useState<string | null>(null);

  const year = Math.floor(t / 12), month = t % 12;
  const [mFrom, mTo] = monthRange(year, month);
  const [pFrom] = monthRange(Math.floor((t - 1) / 12), (t - 1) % 12);
  const all = useDays(addDays(pFrom < addDays(mFrom, -6) ? pFrom : addDays(mFrom, -6), 0), mTo) ?? [];
  const lastBefore = useLive(() => repo.lastWeightBefore(mFrom), [mFrom]);

  const startIdx = Math.min(idx(settings?.startDate ?? today), first ? idx(first) : thisMonth);
  const canPrev = t > startIdx;
  const canNext = t < thisMonth;
  const go = (d: 1 | -1) => setMonth(([m]) => {
    const n = m + d;
    return n > thisMonth || n < startIdx ? [m, 0] : [n, d];
  });

  const monthDays = all.filter((d) => d.date >= mFrom && d.date <= mTo);
  const count = sessionCount(monthDays);
  // Compare with the month before: up to the same day while this month is still going.
  const isCurrent = t === thisMonth;
  const pDays = daysInMonth(Math.floor((t - 1) / 12), (t - 1) % 12);
  const prevEnd = addDays(pFrom, Math.min(pDays, isCurrent ? Number(today.slice(8)) : pDays) - 1);
  const prevDays = all.filter((d) => d.date >= pFrom && d.date <= prevEnd);
  const prevCount = sessionCount(prevDays);
  const weights = monthDays.filter((d) => d.weight != null).sort((a, b) => a.date.localeCompare(b.date));
  const avg = average(weights.map((d) => d.weight!));
  const base = lastBefore?.weight ?? weights[0]?.weight;
  const change = weights.length && base != null ? weights[weights.length - 1].weight! - base : undefined;
  const pm = MONTHS_SHORT[(t - 1) % 12];
  const diff = count - prevCount;

  const stats = [
    { v: count, s: t - 1 >= startIdx ? `pass, ${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff)} mot ${pm}` : 'pass', label: `${count} pass` },
    { v: avg != null ? formatKg(avg) : '–', s: 'snittvikt, kg' },
    { v: change != null ? formatKgDiff(change) : '–', s: `kg i ${monthName(month)}` },
  ];

  const onOpen = canEdit ? (d: string) => setOpenDay(d) : undefined;

  return (
    <div className="screen">
      <ScreenHeader
        title={capitalize(monthName(month))}
        sub={String(year)}
        chev={<Chevrons what="månad" onPrev={() => go(-1)} onNext={() => go(1)} canPrev={canPrev} canNext={canNext} />}
        phone={<Stats items={stats} />}
        wide={<Stats items={stats} />}
      />
      <Pager pageKey={String(t)} direction={direction} canPrev={canPrev} canNext={canNext} onGo={go}>
        {(dragged) => (
          <MonthBody
            year={year} month={month} from={mFrom} to={mTo} today={today} days={all} monthDays={monthDays} wide={wide}
            onOpen={onOpen && ((d) => { if (!dragged()) onOpen(d); })}
          />
        )}
      </Pager>
      <DaySheet date={openDay} onClose={() => setOpenDay(null)} />
    </div>
  );
}

function MonthBody({ year, month, from, to, today, days, monthDays, wide, onOpen }: {
  year: number; month: number; from: string; to: string; today: string;
  days: Day[]; monthDays: Day[]; wide: boolean; onOpen?: (d: string) => void;
}) {
  const types = useSessionTypes();
  const exercises = useExercises();
  const counts = exercises
    .map((e) => ({ e, n: monthDays.filter((d) => countsOnDay(d, e) && d.exercises.some((x) => x.exerciseId === e.id)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);

  const calendar = (
    <section className="card" aria-label="Kalender">
      <Calendar year={year} month={month} days={monthDays} types={types} today={today} large={wide} onOpen={onOpen} />
    </section>
  );
  const weight = (
    <section className="card" aria-label="Vikt">
      <div className="card-h">Vikt<span className="r">7-dagarssnitt</span></div>
      <div className="chart-wrap">
        <WeightChart days={days} from={from} to={to} end={today} height={wide ? 220 : 150} />
      </div>
    </section>
  );
  const ex = (
    <section className="card" aria-label="Övningar">
      <div className="card-h">Övningar</div>
      {counts.length
        ? counts.map(({ e, n }) => <div className="fex" key={e.id}><span className="grow">{e.name}</span><b>{n}</b></div>)
        : <p className="empty">Inga övningar loggade.</p>}
    </section>
  );

  if (wide) {
    return (
      <div className="d-body" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)' }}>
        {calendar}
        <div className="dcol">{weight}{ex}</div>
      </div>
    );
  }
  return <div className="body">{calendar}{weight}{ex}</div>;
}
