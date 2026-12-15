import { useState } from 'react';
import { BackgroundCurve } from '../components/Charts.tsx';
import { Icon } from '../components/Icon.tsx';
import { useDays } from '../data/hooks.ts';
import { addDays, formatLongDate } from '../lib/dates.ts';
import { rolling7 } from '../lib/stats.ts';
import { useToday } from '../lib/useToday.ts';
import { SettingsSheet } from './SettingsSheet.tsx';
import { DayCards } from './DayCards.tsx';
import { WeightControl } from './Weight.tsx';
import { BackupBanner } from '../components/BackupBanner.tsx';
import { useEditMode } from '../lib/edit.tsx';
import { useWide } from '../lib/layout.ts';

export function IdagScreen() {
  const today = useToday();
  const [backupOpen, setBackupOpen] = useState(false);
  const { computer } = useEditMode();
  const wide = useWide();

  return (
    <div className={wide ? 'screen idag-col' : 'screen'}>
      <header className="header">
        <MonthCurve today={today} />
        <div className="h-in">
          <div className="h-top">
            <div>
              <h1 className="h-title">Idag</h1>
              <div className="h-sub">{formatLongDate(today)}</div>
            </div>
            <button className="h-btn sm press" aria-label="Inställningar" onClick={() => setBackupOpen(true)}>
              <Icon name="more" size={18} />
            </button>
          </div>
          <div className="h-label">Vikt</div>
          <WeightControl date={today} />
        </div>
      </header>
      <div className="body">
        {!computer && <BackupBanner />}
        <DayCards date={today} />
      </div>
      <SettingsSheet open={backupOpen} onClose={() => setBackupOpen(false)} />
    </div>
  );
}

/** This month's weight curve (7-day average), faded behind the weight. Uses the last 30 days early in the month. */
function MonthCurve({ today }: { today: string }) {
  const monthStart = today.slice(0, 8) + '01';
  const last30 = addDays(today, -29);
  const from = addDays(monthStart < last30 ? monthStart : last30, -6); // 6 extra days feed the first averages
  const days = useDays(from, today) ?? [];
  const byDate = new Map(days.map((d) => [d.date, d.weight]));
  const dates: string[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) dates.push(d);
  const avg = rolling7(dates.map((d) => byDate.get(d)));
  const monthWeights = days.filter((d) => d.date >= monthStart && d.weight != null).length;
  const windowStart = monthWeights >= 4 ? monthStart : last30;
  return (
    <div className="h-bgchart">
      <BackgroundCurve values={avg.slice(dates.indexOf(windowStart))} />
    </div>
  );
}
