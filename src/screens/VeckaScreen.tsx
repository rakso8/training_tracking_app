import { useCallback, useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { AutoSaveNote } from '../components/Controls.tsx';
import { WeightChart } from '../components/Chart.tsx';
import { WeekSpark } from '../components/Charts.tsx';
import { DayTile, dayStateLabel } from '../components/DayTile.tsx';
import { Chevrons, ScreenHeader } from '../components/Header.tsx';
import { Pager } from '../components/Pager.tsx';
import { useDays, useExercises, useLive, useSessionTypes, useSettings } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import type { Day } from '../data/types.ts';
import {
  addDays, formatLongDate, formatWeekRange, fromISO, isoWeek, mondayOf, weekDates, weekKey,
  WEEKDAY_LETTERS, WEEKDAYS_SHORT,
} from '../lib/dates.ts';
import { useEditMode } from '../lib/edit.tsx';
import { formatKg, formatKgDiff } from '../lib/format.ts';
import { useWide } from '../lib/layout.ts';
import { activeEntries, average, entrySummary, sessionCount, setLabel } from '../lib/stats.ts';
import { useToday } from '../lib/useToday.ts';
import { DaySheet } from './DaySheet.tsx';

export function VeckaScreen() {
  const today = useToday();
  const wide = useWide();
  const thisMonday = mondayOf(today);
  const [[monday, direction], setWeek] = useState<[string, number]>([thisMonday, 0]);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const { canEdit } = useEditMode();

  const settings = useSettings();
  const days = useDays(monday, addDays(monday, 6)) ?? [];
  const canNext = monday < thisMonday;

  const go = useCallback((d: 1 | -1) => {
    setWeek(([m]) => {
      const next = addDays(m, 7 * d);
      return d > 0 && next > thisMonday ? [m, 0] : [next, d];
    });
  }, [thisMonday]);

  const count = sessionCount(days);
  const target = settings?.weeklyTarget ?? 3;
  const { week } = isoWeek(monday);

  const goal = (
    <>
      <div className="h-goal" aria-label={`${count} av ${target} pass`}>
        <span className="h-big">{count}</span>
        <span className="u grow">av {target} pass</span>
        {count >= target && <span className="ok"><Icon name="check" size={22} stroke={2.4} /></span>}
      </div>
      <div className="h-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={count}>
        <i style={{ width: `${Math.min(1, count / Math.max(1, target)) * 100}%` }} />
      </div>
    </>
  );

  return (
    <div className="screen">
      <ScreenHeader
        title={`Vecka ${week}`}
        sub={formatWeekRange(monday)}
        chev={<Chevrons what="vecka" onPrev={() => go(-1)} onNext={() => go(1)} canNext={canNext} />}
        phone={goal}
        wide={<div className="d-goal">{goal}</div>}
      />
      <Pager pageKey={monday} direction={direction} canPrev canNext={canNext} onGo={go}>
        {(dragged) => {
          const props = {
            monday, today, days,
            onOpenDay: canEdit ? (d: string) => { if (!dragged()) setOpenDay(d); } : undefined,
          };
          return wide ? <WeekBodyWide {...props} /> : <WeekBody {...props} />;
        }}
      </Pager>
      <DaySheet date={openDay} onClose={() => setOpenDay(null)} />
    </div>
  );
}

interface BodyProps {
  monday: string;
  today: string;
  days: Day[];
  /** Missing while the computer is locked: nothing can be opened for editing. */
  onOpenDay?: (date: string) => void;
}

function useWeekData(monday: string, days: Day[]) {
  const prevWeek = useDays(addDays(monday, -7), addDays(monday, -1)) ?? [];
  const dates = weekDates(monday);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const weights = dates.map((d) => byDate.get(d)?.weight);
  const avg = average(weights.filter((w): w is number => w != null));
  const prevAvg = average(prevWeek.map((d) => d.weight).filter((w): w is number => w != null));
  const trainingDays = dates.map((d) => byDate.get(d)).filter((d): d is Day => d?.status === 'training');
  return { dates, byDate, weights, avg, prevAvg, trainingDays };
}

function WeightHeading({ avg, prevAvg }: { avg: number; prevAvg?: number }) {
  return (
    <div className="card-h">
      Vikt
      <span className="r">
        Snitt {formatKg(avg)} kg
        {prevAvg != null && (
          <> · <span className={avg - prevAvg < -0.05 ? 'diff-down' : undefined}>{formatKgDiff(avg - prevAvg)}</span></>
        )}
      </span>
    </div>
  );
}

function WeekNoteCard({ monday }: { monday: string }) {
  const { canEdit } = useEditMode();
  const key = weekKey(monday);
  const note = useLive(() => repo.getWeekNote(key), [key]);
  const saveNote = useCallback((text: string) => repo.saveWeekNote(key, text), [key]);
  return (
    <section className="card" aria-label="Veckoanteckning">
      <div className="card-h">Veckoanteckning</div>
      {note !== undefined && (canEdit
        ? <AutoSaveNote key={key} label="Veckoanteckning" placeholder="Hur gick veckan?" value={note} onSave={saveNote} />
        : <p className={`note-ro${note ? '' : ' muted'}`}>{note || 'Ingen anteckning.'}</p>)}
    </section>
  );
}

function Tiles({ dates, byDate, today, onOpenDay, lg }: {
  dates: string[]; byDate: Map<string, Day>; today: string; onOpenDay?: (d: string) => void; lg?: boolean;
}) {
  const types = useSessionTypes();
  return (
    <div className={lg ? 'dweek' : 'week'}>
      {dates.map((date, i) => {
        const day = byDate.get(date);
        const future = date > today;
        const w = day?.weight;
        const label = `${formatLongDate(date)}, ${dayStateLabel(day, types, future)}${w != null ? `, ${formatKg(w)} kg` : ''}`;
        const inner = (
          <>
            <span className="l" aria-hidden="true">{lg ? `${WEEKDAYS_SHORT[i]} ${fromISO(date).getDate()}` : WEEKDAY_LETTERS[i]}</span>
            <DayTile day={day} types={types} today={date === today} future={future} lg={lg} />
            <span className="w" aria-hidden="true">{w != null ? formatKg(w) : ' '}</span>
          </>
        );
        const cls = `${lg ? 'dwd' : 'wd'}${date === today ? ' today' : ''}`;
        return onOpenDay ? (
          <button key={date} className={`${cls} press`} aria-label={label} disabled={future} style={future ? { opacity: 1 } : undefined} onClick={() => onOpenDay(date)}>
            {inner}
          </button>
        ) : (
          <div key={date} className={cls} aria-label={label} role="img">{inner}</div>
        );
      })}
    </div>
  );
}

function WeekBody({ monday, today, days, onOpenDay }: BodyProps) {
  const types = useSessionTypes();
  const exercises = useExercises();
  const { dates, byDate, weights, avg, prevAvg, trainingDays } = useWeekData(monday, days);

  return (
    <div className="body">
      <section className="card" aria-label="Veckans dagar">
        <Tiles dates={dates} byDate={byDate} today={today} onOpenDay={onOpenDay} />
      </section>

      {trainingDays.length > 0 && (
        <section className="card tight" aria-label="Träningsdagar">
          {trainingDays.map((d) => {
            const parts = activeEntries(d, exercises).map((e) => entrySummary(exercises.find((x) => x.id === e.exerciseId), e));
            const typeNames = d.sessionTypes.map((id) => types.find((t) => t.id === id)?.name).filter(Boolean).join(' + ');
            const inner = (
              <>
                <span className="d">{WEEKDAYS_SHORT[dates.indexOf(d.date)]}</span>
                {parts.length > 0
                  ? <span className="grow">{parts.join(' · ')}</span>
                  : <span className="grow muted">{typeNames || 'Träning'}</span>}
              </>
            );
            return onOpenDay
              ? <button key={d.date} className="dl press" onClick={() => onOpenDay(d.date)}>{inner}</button>
              : <div key={d.date} className="dl">{inner}</div>;
          })}
        </section>
      )}

      {avg != null && (
        <section className="card" aria-label="Vikt">
          <WeightHeading avg={avg} prevAvg={prevAvg} />
          <WeekSpark values={weights} />
        </section>
      )}

      <WeekNoteCard monday={monday} />
    </div>
  );
}

/** PC: big tiles across the top; each training day in full beside the week's weight and note. */
function WeekBodyWide({ monday, today, days, onOpenDay }: BodyProps) {
  const exercises = useExercises();
  const types = useSessionTypes();
  const { dates, byDate, avg, prevAvg, trainingDays } = useWeekData(monday, days);

  return (
    <div className="d-body" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>
      <section className="card span" aria-label="Veckans dagar">
        <Tiles dates={dates} byDate={byDate} today={today} onOpenDay={onOpenDay} lg />
      </section>
      <section className="card tight" aria-label="Träningsdagar">
        {trainingDays.length === 0 && <p className="empty pad">Inga träningspass den här veckan.</p>}
        {trainingDays.map((d) => {
          const i = dates.indexOf(d.date);
          const typeNames = d.sessionTypes.map((id) => types.find((t) => t.id === id)?.name).filter(Boolean).join(' + ');
          const inner = (
            <>
              <div className="d">{WEEKDAYS_SHORT[i]} {fromISO(d.date).getDate()}</div>
              <div>
                {activeEntries(d, exercises).length === 0 && <div className="exl"><span className="n muted">{typeNames || 'Träning'}</span></div>}
                {activeEntries(d, exercises).map((e) => {
                  const ex = exercises.find((x) => x.id === e.exerciseId);
                  return (
                    <div className="exl" key={e.id}>
                      <span className="n">{ex?.name ?? 'Övning'}</span>
                      <span className="sets">{ex && e.sets.flatMap((s, k) => setLabel(ex.kind, s).map((l, j) => <span key={`${k}-${j}`}>{l}</span>))}</span>
                    </div>
                  );
                })}
                {d.note && <div className="dn">{d.note}</div>}
              </div>
            </>
          );
          return onOpenDay
            ? <button key={d.date} className="dday press" onClick={() => onOpenDay(d.date)}>{inner}</button>
            : <div key={d.date} className="dday">{inner}</div>;
        })}
      </section>
      <div className="dcol">
        {avg != null && (
          <section className="card" aria-label="Vikt">
            <WeightHeading avg={avg} prevAvg={prevAvg} />
            <div className="chart-wrap">
              <WeightChart days={days} from={monday} to={addDays(monday, 6)} end={today} height={150} week />
            </div>
          </section>
        )}
        <WeekNoteCard monday={monday} />
      </div>
    </div>
  );
}
