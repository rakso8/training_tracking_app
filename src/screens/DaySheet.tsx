import { Sheet } from '../components/Sheet.tsx';
import * as repo from '../data/repo.ts';
import { formatLongDate } from '../lib/dates.ts';
import { DayCards } from './DayCards.tsx';
import { WeightControl } from './Weight.tsx';

/** Edit any day (opened from Vecka). */
export function DaySheet({ date, onClose }: { date: string | null; onClose: () => void }) {
  return (
    <Sheet open={date != null} onClose={onClose} title={date ? formatLongDate(date) : ''} full>
      {date && (
        <>
          <section className="card" aria-label="Vikt">
            <div className="card-h">Vikt</div>
            <div className="day-weight"><WeightControl date={date} /></div>
          </section>
          <DayCards date={date} />
          <button
            className="danger-link press"
            onClick={async () => {
              if (confirm(`Rensa allt som är loggat ${formatLongDate(date).toLowerCase()}? Det går inte att ångra.`)) {
                await repo.clearDay(date);
                onClose();
              }
            }}
          >
            Rensa dagen
          </button>
        </>
      )}
    </Sheet>
  );
}
