import { useState } from 'react';
import { Icon } from './Icon.tsx';
import { useDevice, useHasData } from '../data/hooks.ts';
import { exportBackupFile } from '../lib/files.ts';
import { toast } from '../lib/toast.ts';

const SNOOZE_KEY = 'traning.backupSnooze';
const OLD_DAYS = 30;
const DAY = 864e5;

/** On the phone: a reminder when the last exported backup is more than 30 days old (or there is none). */
export function BackupBanner() {
  const device = useDevice();
  const hasData = useHasData();
  const [snoozed, setSnoozed] = useState(() => Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now());
  const [busy, setBusy] = useState(false);
  if (!device || !hasData || snoozed) return null;
  const last = device.lastBackupAt ? Date.parse(device.lastBackupAt) : undefined;
  const age = last != null ? Math.floor((Date.now() - last) / DAY) : undefined;
  if (age != null && age <= OLD_DAYS) return null;

  const onExport = async () => {
    setBusy(true);
    try { if (await exportBackupFile()) toast('Backupen är sparad'); } catch { toast('Det gick inte att skapa backupen.'); } finally { setBusy(false); }
  };
  const snooze = () => { localStorage.setItem(SNOOZE_KEY, String(Date.now() + 7 * DAY)); setSnoozed(true); };

  return (
    <section className="card banner" role="status" aria-label="Påminnelse om backup">
      <div className="banner-top">
        <span className="banner-ic"><Icon name="share" size={18} stroke={1.9} /></span>
        <div className="grow">
          <div className="banner-t">{age == null ? 'Ingen backup sparad än' : `Ingen backup på ${age} dagar`}</div>
          <div className="meta">Spara en i iCloud Drive, så finns datan kvar om appen tas bort.</div>
        </div>
      </div>
      <div className="banner-acts">
        <button className="btn press" onClick={snooze}>Inte nu</button>
        <button className="btn pri press" disabled={busy} onClick={onExport}>Exportera backup</button>
      </div>
    </section>
  );
}
