import { useState } from 'react';
import { Sheet } from '../components/Sheet.tsx';
import { Icon } from '../components/Icon.tsx';
import { Segmented, Stepper } from '../components/Controls.tsx';
import { useDevice, useSettings } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import { capitalize, formatShortDate, monthName, monthRange, todayISO, toISO } from '../lib/dates.ts';
import { useEditMode } from '../lib/edit.tsx';
import { exportBackupFile, exportExcel, usesShareSheet } from '../lib/files.ts';
import { formatKg } from '../lib/format.ts';
import { requestImport } from '../lib/importBus.ts';
import { useThemePref, type ThemePref } from '../lib/theme.ts';
import { toast } from '../lib/toast.ts';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Inställningar" width={30}>
      <AppearanceCard />
      <GoalsCard />
      <BackupCard onImport={onClose} />
      <ExcelCard />
    </Sheet>
  );
}

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Ljust' },
  { value: 'dark', label: 'Mörkt' },
];

/** Light / dark mode: Auto follows the device's setting. Saved on this device only. */
function AppearanceCard() {
  const [pref, setPref] = useThemePref();
  const { computer } = useEditMode();
  return (
    <section className="card" aria-label="Utseende">
      <div className="card-h">
        Utseende
        {pref === 'auto' && <span className="r">{computer ? 'Följer datorn' : 'Följer telefonen'}</span>}
      </div>
      <Segmented options={THEME_OPTIONS} value={pref} onChange={setPref} />
    </section>
  );
}

/** Weekly session target and goal weight (shared with the other device through backups). */
function GoalsCard() {
  const settings = useSettings();
  const { canEdit } = useEditMode();
  if (!settings) return null;
  const goal = settings.goalWeight;
  return (
    <section className="card" aria-label="Mål">
      <div className="card-h">Mål{!canEdit && <span className="r">Slå på Redigera för att ändra</span>}</div>
      <div className="set-row">
        <span className="l">Pass per vecka</span>
        {canEdit
          ? <Stepper label="pass per vecka" value={settings.weeklyTarget} step={1} min={1} max={14} onChange={(v) => repo.updateSettings({ weeklyTarget: v })} />
          : <b className="ro">{settings.weeklyTarget}</b>}
      </div>
      <div className="set-row">
        <span className="l">Målvikt</span>
        {!canEdit ? (
          <b className="ro">{goal != null ? `${formatKg(goal)} kg` : 'Ingen'}</b>
        ) : goal != null ? (
          <>
            <Stepper decimals label="målvikt" unit="kg" value={goal} step={0.1} min={20} max={400} onChange={(v) => repo.updateSettings({ goalWeight: v })} />
            <button className="set-del press" aria-label="Ta bort målvikten" onClick={() => repo.updateSettings({ goalWeight: undefined })}>
              <Icon name="x" size={14} />
            </button>
          </>
        ) : (
          <button className="card-btn press" onClick={async () => {
            const last = await repo.lastWeightBefore('9999-12-31');
            repo.updateSettings({ goalWeight: last ? Math.round(last.weight - 3) : 80 });
          }}>
            <Icon name="plus" size={14} />Lägg till
          </button>
        )}
      </div>
    </section>
  );
}

function BackupCard({ onImport }: { onImport: () => void }) {
  const device = useDevice();
  const { computer } = useEditMode();
  const [busy, setBusy] = useState(false);
  const last = device?.lastBackupAt;

  const onExport = async () => {
    setBusy(true);
    try {
      if (await exportBackupFile()) toast(computer ? 'Backupen är sparad i Hämtade filer' : 'Backupen är sparad');
    } catch {
      toast('Det gick inte att skapa backupen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="card" aria-label="Backup">
        <div className="card-h">
          Backup
          <span className="r">{last ? `Senast ${formatShortDate(toISO(new Date(last)))}` : 'Aldrig'}</span>
        </div>
        <p className="text-block">
          {computer
            ? 'Datorn har en kopia av datan från telefonen. Exportera en backup härifrån om telefonen skulle försvinna, eller för att få med ändringar gjorda på datorn till telefonen.'
            : 'Datan finns på telefonen. Tar du bort appen från hemskärmen försvinner datan, så spara en backup i iCloud Drive då och då.'}
        </p>
        <p className="text-block muted">Inläsning slår ihop backupen med datan här, dag för dag.</p>
      </section>
      <div className="btn-pair">
        <button className="primary press" disabled={busy} onClick={onExport}>
          <span className="btn-in"><Icon name={usesShareSheet() ? 'share' : 'download'} size={18} />Exportera backup</span>
        </button>
        <button className="secondary press" disabled={busy} onClick={() => { requestImport(); onImport(); }}>
          Läs in backup…
        </button>
      </div>
    </>
  );
}

/** Monthly or yearly .xlsx archive. */
function ExcelCard() {
  const today = todayISO();
  const [kind, setKind] = useState<'month' | 'year'>('month');
  const [y, setY] = useState(Number(today.slice(0, 4)));
  const [m, setM] = useState(Number(today.slice(5, 7)) - 1);
  const [busy, setBusy] = useState(false);
  const curY = Number(today.slice(0, 4)), curM = Number(today.slice(5, 7)) - 1;
  const atEnd = kind === 'year' ? y >= curY : y > curY || (y === curY && m >= curM);

  const step = (d: 1 | -1) => {
    if (kind === 'year') { setY(y + d); return; }
    const t = y * 12 + m + d;
    setY(Math.floor(t / 12)); setM(t % 12);
  };
  const label = kind === 'year' ? String(y) : `${capitalize(monthName(m))} ${y}`;

  const onExport = async () => {
    setBusy(true);
    try {
      const [from, to] = kind === 'year' ? [`${y}-01-01`, `${y}-12-31`] : monthRange(y, m);
      const name = kind === 'year' ? String(y) : `${y}-${String(m + 1).padStart(2, '0')}`;
      if (await exportExcel(from, to, name)) toast('Excel-filen är sparad');
    } catch {
      toast('Det gick inte att skapa Excel-filen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" aria-label="Excel">
      <div className="card-h">Excel</div>
      <Segmented options={[{ value: 'month', label: 'Månad' }, { value: 'year', label: 'År' }]} value={kind} onChange={setKind} />
      <div className="period">
        <button className="h-btn sm press" aria-label="Föregående" onClick={() => step(-1)}><Icon name="chevL" size={16} stroke={1.9} /></button>
        <span className="grow">{label}</span>
        <button className="h-btn sm press" aria-label="Nästa" disabled={atEnd} onClick={() => step(1)}><Icon name="chevR" size={16} stroke={1.9} /></button>
      </div>
      <p className="text-block muted">En rad per dag, ett blad med alla set och ett med veckoanteckningarna. Öppnas utan appen.</p>
      <button className="secondary press excel-btn" disabled={busy} onClick={onExport}>
        <Icon name="table" size={18} />Exportera till Excel
      </button>
    </section>
  );
}
