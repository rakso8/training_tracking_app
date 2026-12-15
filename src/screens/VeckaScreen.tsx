import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../components/Icon.tsx';
import { AutoSaveNote } from '../components/Controls.tsx';
import { WeekSpark } from '../components/Charts.tsx';
import { DayTile, dayStateLabel } from '../components/DayTile.tsx';
import { useDays, useExercises, useLive, useSessionTypes, useSettings } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import type { Day } from '../data/types.ts';
import {
  addDays, formatLongDate, formatWeekRange, isoWeek, mondayOf, weekDates, weekKey,
  WEEKDAY_LETTERS, WEEKDAYS_SHORT,
} from '../lib/dates.ts';
import { formatKg, formatKgDiff } from '../lib/format.ts';
import { FADE, SPRING_MOMENTUM, project } from '../lib/motion.ts';
import { average, entrySummary, sessionCount } from '../lib/stats.ts';
import { useToday } from '../lib/useToday.ts';
import { DaySheet } from './DaySheet.tsx';

export function VeckaScreen() {
  const today = useToday();
  const thisMonday = mondayOf(today);
  const [[monday, direction], setWeek] = useState<[string, number]>([thisMonday, 0]);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const dragged = useRef(false);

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

  return (
    <div className="screen">
      <header className="header">
        <div className="h-in">
          <div className="h-top">
            <div>
              <h1 className="h-title">Vecka {week}</h1>
              <div className="h-sub">{formatWeekRange(monday)}</div>
            </div>
            <div className="h-chev">
              <button className="h-btn sm press" aria-label="Föregående vecka" onClick={() => go(-1)}>
                <Icon name="chevL" size={16} stroke={1.9} />
              </button>
              <button className="h-btn sm press" aria-label="Nästa vecka" disabled={!canNext} onClick={() => go(1)}>
                <Icon name="chevR" size={16} stroke={1.9} />
              </button>
            </div>
          </div>
          <div className="h-goal" aria-label={`${count} av ${target} pass`}>
            <span className="h-big">{count}</span>
            <span className="u grow">av {target} pass</span>
            {count >= target && <span className="ok"><Icon name="check" size={22} stroke={2.4} /></span>}
          </div>
          <div className="h-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={count}>
            <i style={{ width: `${Math.min(1, count / Math.max(1, target)) * 100}%` }} />
          </div>
        </div>
      </header>

      <div className="body swipe-area">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={monday}
            custom={direction}
            variants={{
              enter: (d: number) => (reduce || d === 0 ? { opacity: 0 } : { x: `${d * 100}%` }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => (reduce || d === 0 ? { opacity: 0 } : { x: `${-d * 100}%` }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={reduce ? FADE : SPRING_MOMENTUM}
            drag={reduce ? false : 'x'}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: canNext ? 0.7 : 0.15, right: 0.7 }}
            onDragStart={() => { dragged.current = true; }}
            onDragEnd={(_, info) => {
              setTimeout(() => { dragged.current = false; }, 0);
              const width = window.innerWidth;
              const landing = info.offset.x + project(info.velocity.x, 0.99);
              if (landing < -width * 0.3 && canNext) go(1);
              else if (landing > width * 0.3) go(-1);
            }}
          >
            <WeekBody
              monday={monday}
              today={today}
              days={days}
              onOpenDay={(d) => { if (!dragged.current) setOpenDay(d); }}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <DaySheet date={openDay} onClose={() => setOpenDay(null)} />
    </div>
  );
}

function WeekBody({ monday, today, days, onOpenDay }: {
  monday: string;
  today: string;
  days: Day[];
  onOpenDay: (date: string) => void;
}) {
  const types = useSessionTypes();
  const exercises = useExercises();
  const prevWeek = useDays(addDays(monday, -7), addDays(monday, -1)) ?? [];
  const key = weekKey(monday);
  const note = useLive(() => repo.getWeekNote(key), [key]);
  const saveNote = useCallback((text: string) => repo.saveWeekNote(key, text), [key]);

  const dates = weekDates(monday);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const weights = dates.map((d) => byDate.get(d)?.weight);
  const avg = average(weights.filter((w): w is number => w != null));
  const prevAvg = average(prevWeek.map((d) => d.weight).filter((w): w is number => w != null));
  const trainingDays = dates.map((d) => byDate.get(d)).filter((d): d is Day => d?.status === 'training');

  return (
    <>
      <section className="card" aria-label="Veckans dagar">
        <div className="week">
          {dates.map((date, i) => {
            const day = byDate.get(date);
            const future = date > today;
            const w = day?.weight;
            const label = `${formatLongDate(date)}, ${dayStateLabel(day, types, future)}${w != null ? `, ${formatKg(w)} kg` : ''}`;
            return (
              <button
                key={date}
                className={`wd press${date === today ? ' today' : ''}`}
                aria-label={label}
                disabled={future}
                style={future ? { opacity: 1 } : undefined}
                onClick={() => onOpenDay(date)}
              >
                <span className="l" aria-hidden="true">{WEEKDAY_LETTERS[i]}</span>
                <DayTile day={day} types={types} today={date === today} future={future} />
                <span className="w" aria-hidden="true">{w != null ? formatKg(w) : ' '}</span>
              </button>
            );
          })}
        </div>
      </section>

      {trainingDays.length > 0 && (
        <section className="card tight" aria-label="Träningsdagar">
          {trainingDays.map((d) => {
            const parts = d.exercises.map((e) => entrySummary(exercises.find((x) => x.id === e.exerciseId), e));
            const typeNames = d.sessionTypes.map((id) => types.find((t) => t.id === id)?.name).filter(Boolean).join(' + ');
            return (
              <button key={d.date} className="dl press" onClick={() => onOpenDay(d.date)}>
                <span className="d">{WEEKDAYS_SHORT[dates.indexOf(d.date)]}</span>
                {parts.length > 0
                  ? <span className="grow">{parts.join(' · ')}</span>
                  : <span className="grow muted">{typeNames || 'Träning'}</span>}
              </button>
            );
          })}
        </section>
      )}

      {avg != null && (
        <section className="card" aria-label="Vikt">
          <div className="card-h">
            Vikt
            <span className="r">
              Snitt {formatKg(avg)} kg
              {prevAvg != null && (
                <> · <span className={avg - prevAvg < -0.05 ? 'diff-down' : undefined}>{formatKgDiff(avg - prevAvg)}</span></>
              )}
            </span>
          </div>
          <WeekSpark values={weights} />
        </section>
      )}

      <section className="card" aria-label="Veckoanteckning">
        <div className="card-h">Veckoanteckning</div>
        {note !== undefined && (
          <AutoSaveNote key={key} label="Veckoanteckning" placeholder="Hur gick veckan?" value={note} onSave={saveNote} />
        )}
      </section>
    </>
  );
}
