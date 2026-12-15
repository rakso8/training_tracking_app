import { Sheet } from '../components/Sheet.tsx';
import * as repo from '../data/repo.ts';
import { formatLongDate } from '../lib/dates.ts';
import { useWide } from '../lib/layout.ts';
import { DayCards } from './DayCards.tsx';
import { WeightControl } from './Weight.tsx';

/** Edit any day (opened from Vecka or Månad). A centered panel on wide windows. */
export function DaySheet({ date, onClose }: { date: string | null; onClose: () => void }) {
  const wide = useWide();
  const footer = wide ? (
    <>
      <span className="meta grow">Ändringar sparas direkt</span>
      <button className="btn pri press" onClick={onClose}>Klar</button>
    </>
  ) : undefined;
  return (
    <Sheet open={date != null} onClose={onClose} title={date ? formatLongDate(date) : ''} full footer={footer}>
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
