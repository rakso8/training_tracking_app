import { useRef, useState } from 'react';
import { Sheet } from '../components/Sheet.tsx';
import { Icon } from '../components/Icon.tsx';
import { Segmented } from '../components/Controls.tsx';
import { useSettings } from '../data/hooks.ts';
import * as repo from '../data/repo.ts';
import type { Backup } from '../data/types.ts';
import { formatShortDate, todayISO, toISO } from '../lib/dates.ts';
import { useThemePref, type ThemePref } from '../lib/theme.ts';
import { toast } from '../lib/toast.ts';

/** Phones get the share sheet (save to iCloud Drive / Filer); computers get a normal download. */
const useShareSheet = () => matchMedia('(pointer: coarse)').matches && typeof navigator.canShare === 'function';

async function exportToFile(): Promise<boolean> {
  const backup = await repo.exportBackup();
  const name = `traning-backup-${todayISO()}.backup.json`;
  const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });
  if (useShareSheet() && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Träning – backup' });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false; // closed the share sheet
      throw e;
    }
  } else {
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  await repo.updateSettings({ lastBackupAt: new Date().toISOString() });
  return true;
}

export function BackupSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Inställningar">
      <BackupBody onDone={onClose} />
    </Sheet>
  );
}

function BackupBody({ onDone }: { onDone: () => void }) {
  const settings = useSettings();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ backup: Backup; summary: repo.BackupSummary; fileName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const last = settings?.lastBackupAt;

  const onExport = async () => {
    setBusy(true);
    setError(null);
    try {
      if (await exportToFile()) toast('Backupen är sparad');
    } catch {
      setError('Det gick inte att skapa backupen.');
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const backup = repo.parseBackup(JSON.parse(await file.text()));
      setPending({ backup, summary: repo.summarize(backup), fileName: file.name });
    } catch (e) {
      setError(e instanceof repo.BackupError ? e.message : 'Filen kunde inte läsas. Välj en backupfil (.json) från appen.');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const onImport = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await repo.importBackup(pending.backup);
      toast('Backupen är inläst');
      onDone();
    } catch {
      setError('Det gick inte att läsa in backupen. Inget har ändrats.');
      setBusy(false);
    }
  };

  if (pending) {
    const { summary } = pending;
    return (
      <>
        <section className="card" aria-label="Läs in backup">
          <div className="card-h">Läs in backup</div>
          <p className="text-block">
            <strong>{pending.fileName}</strong> innehåller {summary.days} dagar
            {summary.from && summary.to ? ` (${formatShortDate(summary.from)} – ${formatShortDate(summary.to)})` : ''} och{' '}
            {summary.weekNotes} veckoanteckningar.
          </p>
          <p className="text-block">Den ersätter all data som finns i appen nu.</p>
        </section>
        {error && <p className="sheet-meta" role="alert">{error}</p>}
        <button className="primary danger press" disabled={busy} onClick={onImport}>Ersätt all data</button>
        <button className="secondary press" disabled={busy} onClick={() => setPending(null)}>Avbryt</button>
      </>
    );
  }

  return (
    <>
      <AppearanceCard />
      <section className="card" aria-label="Backup">
        <div className="card-h">
          Backup
          <span className="r">{last ? `Senast ${formatShortDate(toISO(new Date(last)))}` : 'Aldrig'}</span>
        </div>
        <p className="text-block">
          All data finns bara på den här enheten. Tar du bort appen från hemskärmen försvinner datan, så spara en backup
          i iCloud Drive då och då.
        </p>
      </section>
      {error && <p className="sheet-meta" role="alert">{error}</p>}
      <button className="primary press" disabled={busy} onClick={onExport}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
          <Icon name={useShareSheet() ? 'share' : 'download'} size={18} />Exportera backup
        </span>
      </button>
      <button className="secondary press" disabled={busy} onClick={() => fileInput.current?.click()}>
        Läs in backup…
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </>
  );
}

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Ljust' },
  { value: 'dark', label: 'Mörkt' },
];

/** Light / dark mode: Auto follows the phone's setting. Saved on this device only. */
function AppearanceCard() {
  const [pref, setPref] = useThemePref();
  return (
    <section className="card" aria-label="Utseende">
      <div className="card-h">
        Utseende
        {pref === 'auto' && <span className="r">Följer telefonen</span>}
      </div>
      <Segmented options={THEME_OPTIONS} value={pref} onChange={setPref} />
    </section>
  );
}
