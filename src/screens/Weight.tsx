import { useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { useDay, useLive } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import { addDays, formatShortDate } from '../lib/dates.ts';
import { formatKg, parseDecimal } from '../lib/format.ts';

const MIN = 20, MAX = 400;

/**
 * The day's weight: big number with − / + (0,1 kg steps). Without a value for the day it shows
 * the previous weight faded, and − / + start from there. Tapping the number opens the decimal keypad.
 */
export function WeightControl({ date }: { date: string }) {
  const day = useDay(date);
  const prev = useLive(() => repo.lastWeightBefore(date), [date]);
  const [editing, setEditing] = useState<string | null>(null);

  const weight = day?.weight;
  const shown = weight ?? prev?.weight;

  const step = (delta: number) =>
    repo.updateDay(date, (d) => {
      const base = d.weight ?? prev?.weight;
      if (base == null) return d;
      return repo.setWeight(d, Math.min(MAX, Math.max(MIN, base + delta)));
    });

  const commit = () => {
    if (editing == null) return;
    const n = parseDecimal(editing);
    setEditing(null);
    if (editing.trim() === '') repo.updateDay(date, (d) => repo.setWeight(d, undefined));
    else if (n != null && n >= MIN && n <= MAX) repo.updateDay(date, (d) => repo.setWeight(d, n));
  };

  const prevLabel = prev
    ? `${prev.date === addDays(date, -1) ? 'Igår' : `Senast ${formatShortDate(prev.date)}`} ${formatKg(prev.weight)}`
    : weight == null ? 'Tryck på siffran för att skriva in vikten' : '';

  return (
    <>
      <div className="h-row">
        <span className="grow">
          {editing != null ? (
            <input
              className="h-big-input"
              aria-label="Vikt i kg"
              inputMode="decimal"
              autoFocus
              value={editing}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setEditing(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') setEditing(null);
              }}
            />
          ) : (
            <button
              className={`h-big h-big-btn${weight == null ? ' placeholder' : ''}`}
              aria-label={weight != null ? `Vikt ${formatKg(weight)} kg, tryck för att ändra` : 'Ingen vikt idag, tryck för att skriva in'}
              onClick={() => setEditing(shown != null ? formatKg(shown) : '')}
            >
              {shown != null ? formatKg(shown) : '–'}
              <small>kg</small>
            </button>
          )}
        </span>
        <button className="h-btn press" aria-label="Minska vikten 0,1 kg" disabled={shown == null} onClick={() => step(-0.1)}>
          <Icon name="minus" size={20} />
        </button>
        <button className="h-btn press" aria-label="Öka vikten 0,1 kg" disabled={shown == null} onClick={() => step(0.1)}>
          <Icon name="plus" size={20} />
        </button>
      </div>
      {prevLabel && <div className="h-sub" style={{ marginTop: '.4rem' }}>{prevLabel}</div>}
    </>
  );
}
