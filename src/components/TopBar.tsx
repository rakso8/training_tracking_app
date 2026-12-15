import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { useDevice } from '../data/hooks.ts';
import { formatDateTime } from '../lib/dates.ts';
import { useEditMode } from '../lib/edit.tsx';
import { exportBackupFile } from '../lib/files.ts';
import { requestImport } from '../lib/importBus.ts';
import { FADE, SPRING } from '../lib/motion.ts';
import { toast } from '../lib/toast.ts';

const DAY = 864e5;

/**
 * Computers only: how fresh the data is, Uppdatera (read in a newer backup), and the Redigera lock.
 * After edits here: "N ändringar finns inte på telefonen än" with Exportera.
 */
export function TopBar({ narrow, onSettings }: { narrow?: boolean; onSettings?: () => void }) {
  const device = useDevice();
  const { unlocked, setUnlocked } = useEditMode();
  const [prompt, setPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();
  const lockRef = useRef<HTMLDivElement>(null);

  const last = device?.lastImport;
  const ageDays = last ? Math.floor((Date.now() - Date.parse(last.exportedAt)) / DAY) : 0;
  const pending = device?.pending.length ?? 0;

  useEffect(() => {
    if (!prompt) return;
    const away = (e: PointerEvent) => { if (!lockRef.current?.contains(e.target as Node)) setPrompt(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPrompt(false); };
    document.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [prompt]);

  const toggle = () => {
    if (unlocked) { setUnlocked(false); setPrompt(false); return; }
    if (last && ageDays >= 1) setPrompt(!prompt);
    else setUnlocked(true);
  };

  const onExport = async () => {
    setBusy(true);
    try {
      if (await exportBackupFile()) toast('Backupen är sparad i Hämtade filer');
    } catch {
      toast('Det gick inte att skapa backupen.');
    } finally {
      setBusy(false);
    }
  };

  const source = last?.device === 'computer' ? 'Data från en backup' : 'Data från telefonen';
  return (
    <div className={`topbar${narrow ? ' narrow' : ''}`}>
      {pending > 0 ? (
        <>
          <span className="tb-changes" role="status">
            <i className="dot" />
            {narrow ? `${pending} ändring${pending === 1 ? '' : 'ar'} ej på telefonen` : `${pending} ändring${pending === 1 ? '' : 'ar'} finns inte på telefonen än`}
          </span>
          <button className="tb-btn pri press" disabled={busy} onClick={onExport}><Icon name="share" size={15} />Exportera</button>
        </>
      ) : (
        <span className="tb-src">
          <Icon name="phone" size={16} stroke={1.8} />
          {last ? <>{narrow ? '' : `${source} · `}{formatDateTime(last.exportedAt)}</> : 'Ingen backup inläst än'}
        </span>
      )}
      <span className="grow" />
      <button className="tb-btn press" onClick={() => requestImport()}><Icon name="download" size={15} />Uppdatera</button>
      <div className="tb-lock-wrap" ref={lockRef}>
        <label className={`tb-lock${unlocked ? ' on' : ''}`}>
          <Icon name={unlocked ? 'unlock' : 'lock'} size={16} stroke={1.9} />
          {!narrow && 'Redigera'}
          <button
            role="switch"
            aria-checked={unlocked}
            aria-label="Redigera"
            aria-expanded={prompt}
            className={`switch sm${prompt ? ' focus' : ''}`}
            onClick={toggle}
          />
        </label>
        <AnimatePresence>
          {prompt && (
            <motion.div
              className="pop"
              role="dialog"
              aria-label="Datan är gammal"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
              transition={reduce ? FADE : { ...SPRING, duration: 0.25 }}
            >
              <h4>Datan är {ageDays} {ageDays === 1 ? 'dag' : 'dagar'} gammal</h4>
              <p>Läs in den senaste backupen från telefonen först? Du kan också hoppa över. Ändringarna slås ihop nästa gång du läser in.</p>
              <div className="acts">
                <button className="btn press" onClick={() => { setPrompt(false); setUnlocked(true); }}>Hoppa över</button>
                <button className="btn pri press" onClick={() => { setPrompt(false); requestImport({ onDone: () => setUnlocked(true) }); }}>Läs in backup</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {narrow && onSettings && (
        <button className="tb-icon press" aria-label="Inställningar" onClick={onSettings}><Icon name="sliders" size={18} stroke={1.8} /></button>
      )}
    </div>
  );
}
