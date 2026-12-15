import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../components/Sheet.tsx';
import { Icon } from '../components/Icon.tsx';
import * as repo from '../data/repo.ts';
import type { Backup } from '../data/types.ts';
import { formatDateTime } from '../lib/dates.ts';
import { onImportRequest } from '../lib/importBus.ts';
import { useWide } from '../lib/layout.ts';
import { toast } from '../lib/toast.ts';

interface Pending {
  backup: Backup;
  plan: repo.MergePlan;
  fileName: string;
  onDone?: () => void;
}

const MAX_ROWS = 60;

/**
 * "Läs in backup": pick a file, see what a merge would do, then Slå ihop (or Ersätt all data).
 * Mounted once; started with requestImport() from anywhere.
 */
export function ImportFlow() {
  const input = useRef<HTMLInputElement>(null);
  const onDone = useRef<(() => void) | undefined>(undefined);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const wide = useWide();

  useEffect(() => onImportRequest((r) => {
    onDone.current = r.onDone;
    input.current?.click(); // still inside the click that asked for it, so the file picker may open
  }), []);

  const onFile = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    try {
      let raw: unknown;
      try { raw = JSON.parse(await file.text()); } catch { throw new repo.BackupError('Filen kunde inte läsas. Välj en backupfil (.json) från appen.'); }
      const backup = repo.parseBackup(raw);
      setPending({ backup, plan: await repo.previewMerge(backup), fileName: file.name, onDone: onDone.current });
    } catch (e) {
      toast(e instanceof repo.BackupError ? e.message : 'Det gick inte att läsa backupen.');
    }
  };

  const close = () => { if (!busy) setPending(null); };

  const finish = (msg: string) => {
    toast(msg);
    pending?.onDone?.();
    setPending(null);
    setBusy(false);
  };

  const merge = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await repo.mergeBackup(pending.backup);
      finish(repo.isNoop(pending.plan) ? 'Allt var redan här' : 'Backupen är inläst');
    } catch {
      toast('Det gick inte att läsa in backupen. Inget har ändrats.');
      setBusy(false);
    }
  };

  const replace = async () => {
    if (!pending) return;
    if (!confirm('Ersätta all data på den här enheten med backupen? Det som bara finns här försvinner. Det går inte att ångra.')) return;
    setBusy(true);
    try {
      await repo.replaceWithBackup(pending.backup);
      finish('All data är ersatt med backupen');
    } catch {
      toast('Det gick inte att läsa in backupen. Inget har ändrats.');
      setBusy(false);
    }
  };

  const footer = (
    <>
      <button className="btn dtext press" disabled={busy} onClick={replace}>Ersätt all data…</button>
      <span className="grow" />
      <button className="btn press" disabled={busy} onClick={close}>Avbryt</button>
      <button className="btn pri press" disabled={busy} onClick={merge}>Slå ihop</button>
    </>
  );

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <Sheet open={pending != null} onClose={close} title="Läs in backup" width={31} footer={wide ? footer : undefined}>
        {pending && <Preview p={pending} />}
        {pending && !wide && (
          <>
            <button className="primary press" disabled={busy} onClick={merge}>Slå ihop</button>
            <button className="secondary press" disabled={busy} onClick={close}>Avbryt</button>
            <button className="danger-link press" disabled={busy} onClick={replace}>Ersätt all data…</button>
          </>
        )}
      </Sheet>
    </>
  );
}

function Preview({ p }: { p: Pending }) {
  const { backup, plan } = p;
  const from = backup.device === 'phone' ? ' från telefonen' : backup.device === 'computer' ? ' från datorn' : '';
  const rows = plan.rows.slice(0, MAX_ROWS);
  return (
    <>
      <section className="card">
        <div className="file-row">
          <span className="fi"><Icon name="file" size={20} stroke={1.8} /></span>
          <div className="grow">
            <div className="fn">{p.fileName}</div>
            <div className="meta">Exporterad{from} {formatDateTime(backup.exportedAt)}</div>
          </div>
        </div>
      </section>
      <section className="card" aria-label="Det här händer">
        <div className="card-h">Det här händer</div>
        <div className="imp-sum">{repo.summaryText(plan.counts)}</div>
        {rows.map((r) => (
          <div className="imp-r" key={`${r.label}-${r.sort}`}>
            <span className={`tag ${r.kind}`}>{r.kind === 'new' ? (r.label.startsWith('Vecka') ? 'Ny' : 'Ny dag') : r.kind === 'removed' ? 'Tas bort' : 'Uppdateras'}</span>
            <span className="d">{r.label}</span>
            <span className="grow muted">{r.detail}</span>
          </div>
        ))}
        {plan.rows.length > MAX_ROWS && <div className="imp-r muted">och {plan.rows.length - MAX_ROWS} till</div>}
      </section>
      <p className="sheet-meta">
        Dagarna jämförs en och en, och den senast ändrade versionen behålls. Det du har ändrat här finns kvar om det är nyare.
      </p>
    </>
  );
}
