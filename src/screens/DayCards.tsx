import { useCallback, useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { AutoSaveNote, Segmented } from '../components/Controls.tsx';
import { typeVars } from '../components/DayTile.tsx';
import { useDay, useExercises, useSessionTypes } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import type { DayStatus, ExerciseEntry } from '../data/types.ts';
import { setLabel } from '../lib/stats.ts';
import { ExerciseSheet } from './ExerciseSheet.tsx';

const STATUS_OPTIONS: { value: DayStatus; label: string }[] = [
  { value: 'training', label: 'Träning' },
  { value: 'rest', label: 'Vila' },
  { value: 'away', label: 'Borta' },
];

/** The day's cards: Dagen (status + session types), Övningar, Anteckning. Used on Idag and in the day sheet. */
export function DayCards({ date }: { date: string }) {
  const day = useDay(date);
  const types = useSessionTypes();
  const exercises = useExercises();
  const [sheet, setSheet] = useState<{ entry?: ExerciseEntry } | null>(null);
  const saveNote = useCallback(
    (text: string) => repo.updateDay(date, (d) => ({ ...d, note: text.trim() ? text : undefined })),
    [date],
  );

  if (day === undefined) return null; // first load

  return (
    <>
      <section className="card" aria-label="Dagen">
        <div className="card-h">Dagen</div>
        <Segmented
          options={STATUS_OPTIONS}
          value={day?.status}
          onChange={(s) => repo.updateDay(date, (d) => repo.setStatus(d, s))}
        />
        <div className="toggles">
          {types.map((t) => {
            const on = !!day?.sessionTypes.includes(t.id);
            return (
              <button
                key={t.id}
                className="toggle press"
                style={typeVars(t)}
                aria-pressed={on}
                onClick={() => repo.updateDay(date, (d) => repo.toggleSessionType(d, t.id))}
              >
                <Icon name={t.icon} size={17} stroke={t.icon === 'bike' ? 1.7 : 1.9} />
                <span className="grow">{t.name}</span>
                {on && <span className="ck"><Icon name="check" size={15} stroke={2.2} /></span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card" aria-label="Övningar">
        <div className="card-h">
          Övningar
          <button className="card-btn press" onClick={() => setSheet({})}>
            <Icon name="plus" size={14} />Lägg till
          </button>
        </div>
        {day && day.exercises.length > 0 ? (
          <div style={{ marginTop: '.2rem' }}>
            {day.exercises.map((e) => {
              const ex = exercises.find((x) => x.id === e.exerciseId);
              const opt = ex?.option && e.options?.[ex.option.key];
              const optText = ex?.option?.kind === 'toggle' ? (opt === true ? ex.option.label : '') : typeof opt === 'string' ? opt : '';
              return (
                <button key={e.id} className="ex-row press" onClick={() => setSheet({ entry: e })}>
                  <span className="grow n">
                    {ex?.shortName ?? ex?.name ?? 'Övning'}
                    {optText && <small>{optText[0].toUpperCase() + optText.slice(1)}</small>}
                  </span>
                  <span className="sets">
                    {ex && e.sets.flatMap((s, i) => setLabel(ex.kind, s).map((l, j) => <span key={`${i}-${j}`}>{l}</span>))}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="empty">Inga övningar loggade.</p>
        )}
      </section>

      <section className="card" aria-label="Anteckning">
        <div className="card-h">Anteckning</div>
        <AutoSaveNote key={date} label="Anteckning" placeholder="Hur kändes det?" value={day?.note ?? ''} onSave={saveNote} />
      </section>

      <ExerciseSheet open={sheet != null} date={date} entry={sheet?.entry} onClose={() => setSheet(null)} />
    </>
  );
}
