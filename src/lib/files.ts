import * as repo from '../data/repo.ts';
import { IS_COMPUTER } from './install.ts';
import { todayISO } from './dates.ts';
import { buildXlsx } from './xlsx.ts';
import { buildTrainingSheets } from './excelSheets.ts';

/** Phones get the share sheet (save to iCloud Drive / Filer); computers get a normal download (to Downloads). */
export const usesShareSheet = () =>
  !IS_COMPUTER && matchMedia('(pointer: coarse)').matches && typeof navigator.canShare === 'function';

/** Shares or downloads a file. Returns false if the share sheet was closed without saving. */
export async function saveFile(file: File, title: string): Promise<boolean> {
  if (usesShareSheet() && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      throw e;
    }
    return true;
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

/** Exports a backup file and remembers that everything is now saved. */
export async function exportBackupFile(): Promise<boolean> {
  const backup = await repo.exportBackup(IS_COMPUTER ? 'computer' : 'phone');
  const name = `traning-backup-${todayISO()}.backup.json`;
  const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });
  if (!(await saveFile(file, 'Träning – backup'))) return false;
  await repo.markExported();
  return true;
}

/** Excel archive of a month or a year (up to today). Saved to Downloads on a computer, share sheet on a phone. */
export async function exportExcel(from: string, to: string, label: string): Promise<boolean> {
  const today = todayISO();
  const end = to > today ? today : to;
  const [days, weekNotes, sessionTypes, exercises] = await Promise.all([
    repo.getDays(from, end), repo.listWeekNotes(), repo.listSessionTypes(), repo.listExercises(),
  ]);
  const bytes = buildXlsx(buildTrainingSheets({ from, to: end, days, weekNotes, sessionTypes, exercises }));
  const file = new File([bytes as BlobPart], `traning-${label}.xlsx`, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  return saveFile(file, `Träning ${label}`);
}
