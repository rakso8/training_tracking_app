import { useCallback, useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { AutoSaveNote, Segmented } from '../components/Controls.tsx';
import { typeVars } from '../components/DayTile.tsx';
import { useDay, useExercises, useSessionTypes } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import { PICK_ON_DAY_TYPES } from '../data/seed.ts';
import type { Day, DayStatus, Exercise, ExerciseEntry, SessionType } from '../data/types.ts';
import { setLabel } from '../lib/stats.ts';
import { ExerciseSheet } from './ExerciseSheet.tsx';

const STATUS_OPTIONS: { value: DayStatus; label: string }[] = [
  { value: 'training', label: 'Träning' },
  { value: 'rest', label: 'Vila' },
  { value: 'away', label: 'Borta' },
];

type SheetState = { entry?: ExerciseEntry; typeId?: string; exerciseId?: string };

/**
 * The day's cards: Dagen (status + session types), one card per selected session type, Anteckning.
 * Used on Idag and in the day sheet.
 * - Styrketräning on: Övningar, with "Lägg till".
 * - Kondition on: Kondition, with Cykel / Löpning / Simning / Hopprep to pick from.
 * Turning a type off hides its card; the day's exercises for it stay saved.
 */
export function DayCards({ date }: { date: string }) {
  const day = useDay(date);
  const types = useSessionTypes();
  const exercises = useExercises();
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const saveNote = useCallback(
    (text: string) => repo.updateDay(date, (d) => ({ ...d, note: text.trim() ? text : undefined })),
    [date],
  );

  if (day === undefined) return null; // first load

  const selected = types.filter((t) => day?.sessionTypes.includes(t.id));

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

      {selected.map((t) => (
        <TypeCard
          key={t.id}
          type={t}
          day={day}
          exercises={exercises.filter((e) => e.defaultSessionType === t.id)}
          onOpen={setSheet}
        />
      ))}

      <section className="card" aria-label="Anteckning">
        <div className="card-h">Anteckning</div>
        <AutoSaveNote key={date} label="Anteckning" placeholder="Hur kändes det?" value={day?.note ?? ''} onSave={saveNote} />
      </section>

      <ExerciseSheet
        open={sheet != null}
        date={date}
        entry={sheet?.entry}
        typeId={sheet?.typeId}
        exerciseId={sheet?.exerciseId}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

function TypeCard({ type, day, exercises, onOpen }: {
  type: SessionType;
  day: Day | null;
  exercises: Exercise[];
  onOpen: (s: SheetState) => void;
}) {
  const pickOnDay = PICK_ON_DAY_TYPES.includes(type.id);
  const ids = new Set(exercises.map((e) => e.id));
  const entries = (day?.exercises ?? []).filter((e) => ids.has(e.exerciseId));

  return (
    <section className="card" aria-label={pickOnDay ? type.name : 'Övningar'}>
      <div className="card-h">
        {pickOnDay ? type.name : 'Övningar'}
        {!pickOnDay && (
          <button className="card-btn press" onClick={() => onOpen({ typeId: type.id })}>
            <Icon name="plus" size={14} />Lägg till
          </button>
        )}
      </div>

      {pickOnDay && (
        <div className="picker in-card add-row" role="group" aria-label={`Lägg till ${type.name.toLowerCase()}`}>
          {exercises.map((e) => (
            <button key={e.id} className="press" onClick={() => onOpen({ exerciseId: e.id })}>
              <Icon name="plus" size={13} stroke={2.2} />{e.shortName ?? e.name}
            </button>
          ))}
        </div>
      )}

      {entries.length > 0 ? (
        <div className="entries">
          {entries.map((e) => {
            const ex = exercises.find((x) => x.id === e.exerciseId);
            const opt = ex?.option && e.options?.[ex.option.key];
            const optText = ex?.option?.kind === 'toggle' ? (opt === true ? ex.option.label : '') : typeof opt === 'string' ? opt : '';
            return (
              <button key={e.id} className="ex-row press" onClick={() => onOpen({ entry: e })}>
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
        !pickOnDay && <p className="empty">Inga övningar loggade.</p>
      )}
    </section>
  );
}
