import { useEffect, useState } from 'react';
import { Sheet } from '../components/Sheet.tsx';
import { Icon } from '../components/Icon.tsx';
import { Segmented, Stepper, Switch } from '../components/Controls.tsx';
import { useExercises } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import type { Exercise, ExerciseEntry, SetValue } from '../data/types.ts';
import { lastTimeLabel } from '../lib/stats.ts';

interface Props {
  open: boolean;
  date: string;
  /** Present when editing an existing entry. */
  entry?: ExerciseEntry;
  onClose: () => void;
}

export function ExerciseSheet({ open, date, entry, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={entry ? 'Ändra övning' : 'Lägg till övning'}>
      <ExerciseForm date={date} entry={entry} onDone={onClose} />
    </Sheet>
  );
}

function defaultSets(kind: Exercise['kind']): SetValue[] {
  switch (kind) {
    case 'reps': return [{ reps: 8 }, { reps: 8 }, { reps: 8 }];
    case 'time': return [{ seconds: 30 }, { seconds: 30 }, { seconds: 30 }];
    case 'weightReps': return [{ weight: 10, reps: 8 }, { weight: 10, reps: 8 }, { weight: 10, reps: 8 }];
    case 'cardio': return [{ minutes: 30, watts: 130 }];
  }
}

const HEADINGS: Record<Exercise['kind'], string> = {
  reps: 'Reps',
  time: 'Sekunder',
  weightReps: 'Kg × reps',
  cardio: 'Pass',
};

function ExerciseForm({ date, entry, onDone }: { date: string; entry?: ExerciseEntry; onDone: () => void }) {
  const exercises = useExercises();
  const [exerciseId, setExerciseId] = useState<string | undefined>(entry?.exerciseId);
  const [sets, setSets] = useState<SetValue[] | null>(entry ? entry.sets : null);
  const [options, setOptions] = useState<Record<string, boolean | string>>(entry?.options ?? {});
  const [last, setLast] = useState<ExerciseEntry | undefined>();

  const exId = exerciseId ?? exercises[0]?.id;
  const exercise = exercises.find((e) => e.id === exId);

  // Load "last time" for the chosen exercise; a new entry starts from it.
  useEffect(() => {
    if (!exercise) return;
    let live = true;
    repo.lastEntryBefore(exercise.id, date).then((prev) => {
      if (!live) return;
      setLast(prev);
      if (!entry) {
        setSets(prev ? prev.sets.map((s) => ({ ...s })) : defaultSets(exercise.kind));
        setOptions(prev?.options ?? (exercise.option?.kind === 'choice' ? { [exercise.option.key]: exercise.option.choices[0] } : {}));
      }
    });
    return () => { live = false; };
    // Keyed on the id: the list is re-read live and must not reset what the user has typed.
  }, [exercise?.id, date, entry]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!exercise || !sets) return <div style={{ height: '20rem' }} />;

  const update = (i: number, patch: SetValue) => setSets(sets.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const remove = (i: number) => setSets(sets.filter((_, j) => j !== i));

  const save = async () => {
    const e: ExerciseEntry = {
      id: entry?.id ?? crypto.randomUUID(),
      exerciseId: exercise.id,
      sets,
      ...(Object.keys(options).length ? { options } : {}),
    };
    await repo.updateDay(date, (d) => repo.saveEntry(d, e, exercise));
    onDone();
  };

  const del = async () => {
    if (!entry) return;
    await repo.updateDay(date, (d) => repo.removeEntry(d, entry.id));
    onDone();
  };

  return (
    <>
      {!entry && (
        <div className="picker" role="group" aria-label="Övning">
          {exercises.map((e) => (
            <button key={e.id} className="press" aria-pressed={e.id === exercise.id} onClick={() => setExerciseId(e.id)}>
              {e.shortName ?? e.name}
            </button>
          ))}
        </div>
      )}
      {entry && <div className="sheet-meta" style={{ paddingTop: 0, fontSize: '1rem', color: 'var(--text)' }}>{exercise.name}</div>}

      <div className="card" style={{ paddingTop: '.75rem', paddingBottom: exercise.kind === 'cardio' ? '.25rem' : 0 }}>
        <div className="card-h">{HEADINGS[exercise.kind]}</div>
        {exercise.kind === 'cardio' ? (
          <>
            <div className="set-row">
              <span className="l">Tid</span>
              <Stepper label="minuter" unit="min" value={sets[0].minutes ?? 0} step={1} max={600} onChange={(v) => update(0, { minutes: v })} />
            </div>
            <div className="set-row">
              <span className="l">Snitteffekt</span>
              <Stepper label="watt" unit="W" value={sets[0].watts ?? 0} step={1} max={2000} onChange={(v) => update(0, { watts: v })} />
            </div>
          </>
        ) : (
          <>
            {sets.map((s, i) => (
              <div className="set-row" key={i}>
                <span className="l">Set {i + 1}</span>
                {exercise.kind === 'reps' && (
                  <Stepper label={`reps set ${i + 1}`} value={s.reps ?? 0} step={1} max={999} onChange={(v) => update(i, { reps: v })} />
                )}
                {exercise.kind === 'time' && (
                  <Stepper label={`sekunder set ${i + 1}`} unit="s" value={s.seconds ?? 0} step={5} max={3600} onChange={(v) => update(i, { seconds: v })} />
                )}
                {exercise.kind === 'weightReps' && (
                  <>
                    <Stepper compact decimals label={`kg set ${i + 1}`} value={s.weight ?? 0} step={1} max={500} onChange={(v) => update(i, { weight: v })} />
                    <Stepper compact label={`reps set ${i + 1}`} value={s.reps ?? 0} step={1} max={999} onChange={(v) => update(i, { reps: v })} />
                  </>
                )}
                {sets.length > 1 && (
                  <button className="set-del press" onClick={() => remove(i)} aria-label={`Ta bort set ${i + 1}`}>
                    <Icon name="x" size={14} />
                  </button>
                )}
              </div>
            ))}
            <button className="add-set press" onClick={() => setSets([...sets, { ...sets[sets.length - 1] }])}>+ Set</button>
          </>
        )}
      </div>

      {exercise.option?.kind === 'toggle' && (
        <div className="card opt-row">
          <span className="grow">{exercise.option.label}</span>
          <Switch
            label={exercise.option.label}
            checked={options[exercise.option.key] === true}
            onChange={(v) => setOptions({ ...options, [exercise.option!.key]: v })}
          />
        </div>
      )}
      {exercise.option?.kind === 'choice' && (
        <div className="card opt-row">
          <span className="grow">{exercise.option.label}</span>
          <Segmented
            className="mini-seg"
            options={exercise.option.choices.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))}
            value={options[exercise.option.key] as string | undefined}
            onChange={(v) => setOptions({ ...options, [exercise.option!.key]: v })}
          />
        </div>
      )}

      <div className="sheet-meta">{last ? `Förra gången: ${lastTimeLabel(exercise, last)}` : 'Första gången'}</div>
      <button className="primary press" onClick={save}>Spara</button>
      {entry && <button className="danger-link press" onClick={del}>Ta bort övningen</button>}
    </>
  );
}
