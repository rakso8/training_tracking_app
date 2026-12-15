/**
 * Backup files: checking them, reading old formats, and planning a merge.
 * Pure functions only (no database), so the merge rules can be tested on their own
 * (tests/merge.test.ts). src/data/repo.ts applies the result.
 *
 * Merge rules (SPEC.md → Desktop version → Moving data between phone and PC):
 * - Days are compared one by one; the version with the newer updatedAt is kept.
 *   A day that exists on only one side always survives.
 * - Cleared days are deleted markers with an updatedAt, so a merge does not bring them back.
 * - Week notes, settings, session types and exercises follow the same newest-wins rule.
 * - A record without updatedAt (Stage 1 data) counts as older than anything stamped.
 *   On an exact tie, this device's copy is kept.
 */
import { fromISO, isoWeek, mondayOfIsoWeek, toISO, WEEKDAYS_SHORT, weekdayIndex, MONTHS_SHORT } from '../lib/dates.ts';
import { formatKg } from '../lib/format.ts';
import { DEFAULT_SETTINGS } from './seed.ts';
import {
  BACKUP_APP,
  type Backup, type Day, type DayStatus, type Exercise, type SessionType, type Settings, type WeekNote,
} from './types.ts';

/** Stand-in time for records from before Stage 2, which have no updatedAt. Older than any real change. */
export const LEGACY_TIME = '1970-01-01T00:00:00.000Z';

export class BackupError extends Error {}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEK_RE = /^\d{4}-W\d{2}$/;
const isRealDate = (s: string) => DATE_RE.test(s) && toISO(fromISO(s)) === s;
const STATUSES: DayStatus[] = ['training', 'rest', 'away', 'unlogged'];

/**
 * Checks a parsed backup file (format 1 or 2) and returns it in the current shape:
 * every record has an updatedAt, and the old per-device "last backup" time is dropped.
 * Throws a BackupError with a Swedish message.
 */
export function parseBackup(raw: unknown): Backup {
  if (!isObj(raw) || raw.app !== BACKUP_APP) throw new BackupError('Filen är inte en backup från den här appen.');
  if (raw.format !== 1 && raw.format !== 2) {
    throw new BackupError('Backupen kommer från en nyare version av appen. Öppna appen med internet så att den uppdateras, och försök igen.');
  }
  const arrays = ['days', 'weekNotes', 'sessionTypes', 'exercises'] as const;
  for (const k of arrays) if (!Array.isArray(raw[k])) throw new BackupError('Backupen är ofullständig.');
  if (!isObj(raw.settings)) throw new BackupError('Backupen är ofullständig.');

  for (const d of raw.days as unknown[]) {
    if (!isObj(d) || typeof d.date !== 'string' || !isRealDate(d.date) ||
        !STATUSES.includes(d.status as DayStatus) || !Array.isArray(d.sessionTypes) || !Array.isArray(d.exercises) ||
        (d.weight != null && typeof d.weight !== 'number')) {
      throw new BackupError(`Backupen innehåller en dag som inte kan läsas (${isObj(d) ? String(d.date) : '?'}).`);
    }
  }
  for (const w of raw.weekNotes as unknown[]) {
    if (!isObj(w) || typeof w.week !== 'string' || !WEEK_RE.test(w.week) || typeof w.text !== 'string') {
      throw new BackupError('Backupen innehåller en veckoanteckning som inte kan läsas.');
    }
  }
  for (const t of raw.sessionTypes as unknown[]) {
    if (!isObj(t) || typeof t.id !== 'string' || typeof t.name !== 'string') throw new BackupError('Backupen har en passtyp som inte kan läsas.');
  }
  for (const e of raw.exercises as unknown[]) {
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.name !== 'string') throw new BackupError('Backupen har en övning som inte kan läsas.');
  }

  const b = raw as unknown as Backup;
  const stamp = <T extends { updatedAt?: string }>(x: T): T => ({ ...x, updatedAt: x.updatedAt || LEGACY_TIME });
  // Format 1 kept this device-only value inside settings.
  const { lastBackupAt: _drop, ...settings } = b.settings as Settings & { lastBackupAt?: string };
  return {
    app: BACKUP_APP,
    format: b.format,
    exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : LEGACY_TIME,
    ...(b.device === 'phone' || b.device === 'computer' ? { device: b.device } : {}),
    settings: stamp({ ...DEFAULT_SETTINGS, ...settings }),
    sessionTypes: b.sessionTypes.map(stamp),
    exercises: b.exercises.map(stamp),
    days: b.days.map(stamp),
    weekNotes: b.weekNotes.map(stamp),
  };
}

/* ---------- comparing records ---------- */

const time = (x: { updatedAt?: string } | null | undefined) => {
  const t = Date.parse(x?.updatedAt || LEGACY_TIME);
  return Number.isNaN(t) ? 0 : t;
};

/** Stable JSON (sorted keys), leaving out the timestamp, so content can be compared. */
function canon(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`;
  if (isObj(x)) {
    return `{${Object.keys(x).filter((k) => k !== 'updatedAt' && x[k] !== undefined).sort()
      .map((k) => `${JSON.stringify(k)}:${canon(x[k])}`).join(',')}}`;
  }
  return JSON.stringify(x);
}
export const sameContent = (a: unknown, b: unknown) => canon(a) === canon(b);

/** A day with nothing in it (no record = not logged). */
export function isEmptyDay(d: Day): boolean {
  return d.weight == null && d.status === 'unlogged' && d.sessionTypes.length === 0 && !d.note?.trim() && d.exercises.length === 0;
}

/** A cleared day as it is stored: empty, with the deleted marker. */
export function deletedDay(date: string, updatedAt: string): Day {
  return { date, status: 'unlogged', sessionTypes: [], exercises: [], deleted: true, updatedAt };
}

/* ---------- the merge plan ---------- */

export interface LocalData {
  days: Day[];
  weekNotes: WeekNote[];
  sessionTypes: SessionType[];
  exercises: Exercise[];
  /** null when this device has never stored settings (a fresh install). */
  settings: Settings | null;
}

export type ChangeKind = 'new' | 'updated' | 'removed';

export interface ChangeRow {
  kind: ChangeKind;
  /** Sort key: the date, or the week's Monday for week notes. */
  sort: string;
  /** "Tor 17 dec", "Vecka 50", "Inställningar" */
  label: string;
  /** "Hantelträning · 86,4 kg", "Övningar ändrade" */
  detail: string;
}

export interface MergePlan {
  /** Records to write. Everything else stays as it is. */
  put: {
    days: Day[];
    weekNotes: WeekNote[];
    sessionTypes: SessionType[];
    exercises: Exercise[];
    settings: Settings | null;
  };
  counts: { newDays: number; updatedDays: number; removedDays: number; other: number };
  /** What the user sees, newest first: days, week notes, settings. */
  rows: ChangeRow[];
  /**
   * Keys of this device's records whose content now matches the backup
   * (so they no longer count as "changes not on the phone yet").
   */
  inSync: string[];
}

export const dayKey = (date: string) => `day:${date}`;
export const weekKeyOf = (week: string) => `week:${week}`;
export const SETTINGS_KEY = 'settings';

function dayLabel(date: string): string {
  const d = fromISO(date);
  return `${WEEKDAYS_SHORT[weekdayIndex(date)]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

const STATUS_LABEL: Record<DayStatus, string> = { training: 'Träning', rest: 'Vila', away: 'Borta', unlogged: 'Ej loggad' };

function describeDay(d: Day, types: Map<string, string>): string {
  const what = d.status === 'training' && d.sessionTypes.length
    ? d.sessionTypes.map((id) => types.get(id) ?? 'Pass').join(' + ')
    : d.status === 'unlogged' && d.note?.trim() && d.weight == null ? 'Anteckning' : STATUS_LABEL[d.status];
  return d.weight != null ? `${what} · ${formatKg(d.weight)} kg` : what;
}

function changed(label: string, a: unknown, b: unknown, plural = false): string | null {
  const has = (x: unknown) => x != null && x !== '' && !(Array.isArray(x) && x.length === 0);
  if (sameContent(a ?? null, b ?? null)) return null;
  const end = plural ? 'e' : '';
  if (!has(a)) return `${label} tillagd${plural ? 'a' : ''}`;
  if (!has(b)) return `${label} borttagen${plural ? 'a' : ''}`;
  return `${label} ändrad${end}`;
}

/** "Vikt ändrad, övningar tillagda" */
function describeDayChange(local: Day, remote: Day): string {
  const parts = [
    changed('Vikt', local.weight, remote.weight),
    local.status !== remote.status || !sameContent(local.sessionTypes, remote.sessionTypes)
      ? (local.status === remote.status ? 'Pass ändrade' : `${STATUS_LABEL[local.status]} → ${STATUS_LABEL[remote.status].toLowerCase()}`)
      : null,
    changed('Övningar', local.exercises, remote.exercises, true),
    changed('Anteckning', local.note?.trim() || null, remote.note?.trim() || null),
  ].filter((p): p is string => !!p);
  if (!parts.length) return 'Ändrad';
  return parts.map((p, i) => (i === 0 ? p : p[0].toLowerCase() + p.slice(1))).join(', ');
}

function describeSettings(local: Settings, remote: Settings): string | null {
  const parts: string[] = [];
  if (local.weeklyTarget !== remote.weeklyTarget) parts.push(`Veckomål ${local.weeklyTarget} → ${remote.weeklyTarget}`);
  const g = changed('Målvikt', local.goalWeight, remote.goalWeight);
  if (g) parts.push(remote.goalWeight != null && local.goalWeight != null ? `Målvikt ${formatKg(local.goalWeight)} → ${formatKg(remote.goalWeight)} kg` : g);
  if (local.startDate !== remote.startDate) parts.push('Startdatum ändrat');
  return parts.length ? parts.map((p, i) => (i === 0 ? p : p[0].toLowerCase() + p.slice(1))).join(', ') : null;
}

/** Newest-wins for lists keyed by id. Returns the records to write. */
function mergeById<T extends { updatedAt?: string }>(local: T[], remote: T[], id: (x: T) => string): T[] {
  const byId = new Map(local.map((x) => [id(x), x]));
  return remote.filter((r) => {
    const l = byId.get(id(r));
    return !l || time(r) > time(l);
  });
}

/**
 * Works out what a merge would do, without changing anything.
 * `remote` must come from parseBackup.
 */
export function planMerge(local: LocalData, remote: Backup): MergePlan {
  const put: MergePlan['put'] = { days: [], weekNotes: [], sessionTypes: [], exercises: [], settings: null };
  const counts = { newDays: 0, updatedDays: 0, removedDays: 0, other: 0 };
  const rows: ChangeRow[] = [];
  const inSync: string[] = [];

  const typeNames = new Map([...local.sessionTypes, ...remote.sessionTypes].map((t) => [t.id, t.name]));

  // Days
  const localDays = new Map(local.days.map((d) => [d.date, d]));
  for (const r of remote.days) {
    const l = localDays.get(r.date);
    const rLive = !r.deleted && !isEmptyDay(r);
    if (!l) {
      put.days.push(r);
      if (rLive) {
        counts.newDays++;
        rows.push({ kind: 'new', sort: r.date, label: dayLabel(r.date), detail: describeDay(r, typeNames) });
      }
      continue;
    }
    const lLive = !l.deleted && !isEmptyDay(l);
    const same = lLive === rLive && (!lLive || sameContent({ ...l, deleted: undefined }, { ...r, deleted: undefined }));
    if (same) {
      inSync.push(dayKey(r.date));
      if (time(r) > time(l)) put.days.push(r); // only the timestamp moves forward
      continue;
    }
    if (time(r) <= time(l)) continue; // this device's version is newer (or a tie): keep it
    put.days.push(r);
    inSync.push(dayKey(r.date));
    if (!rLive) {
      counts.removedDays++;
      rows.push({ kind: 'removed', sort: r.date, label: dayLabel(r.date), detail: 'Rensad på den andra enheten' });
    } else if (!lLive) {
      counts.newDays++;
      rows.push({ kind: 'new', sort: r.date, label: dayLabel(r.date), detail: describeDay(r, typeNames) });
    } else {
      counts.updatedDays++;
      rows.push({ kind: 'updated', sort: r.date, label: dayLabel(r.date), detail: describeDayChange(l, r) });
    }
  }

  // Week notes
  const localNotes = new Map(local.weekNotes.map((w) => [w.week, w]));
  for (const r of remote.weekNotes) {
    const l = localNotes.get(r.week);
    const rText = r.deleted ? '' : r.text.trim();
    const lText = !l || l.deleted ? '' : l.text.trim();
    const [y, w] = r.week.split('-W').map(Number);
    const sort = mondayOfIsoWeek(y, w);
    const label = `Vecka ${isoWeek(sort).week}`;
    if (!l) {
      put.weekNotes.push(r);
      if (rText) { counts.other++; rows.push({ kind: 'new', sort, label, detail: 'Veckoanteckning' }); }
      continue;
    }
    if (rText === lText) {
      inSync.push(weekKeyOf(r.week));
      if (time(r) > time(l)) put.weekNotes.push(r);
      continue;
    }
    if (time(r) <= time(l)) continue;
    put.weekNotes.push(r);
    inSync.push(weekKeyOf(r.week));
    counts.other++;
    rows.push({ kind: rText ? (lText ? 'updated' : 'new') : 'removed', sort, label, detail: changed('Veckoanteckning', lText || null, rText || null)! });
  }

  // Settings: one record, newest wins. A fresh install takes the file's settings.
  const effLocal: Settings = { ...DEFAULT_SETTINGS, ...(local.settings ?? {}) };
  const settingsDiff = describeSettings(effLocal, remote.settings);
  if (!settingsDiff) {
    inSync.push(SETTINGS_KEY);
    if (!local.settings || time(remote.settings) > time(local.settings)) put.settings = remote.settings;
  } else if (!local.settings || time(remote.settings) > time(local.settings)) {
    put.settings = remote.settings;
    inSync.push(SETTINGS_KEY);
    counts.other++;
    rows.push({ kind: 'updated', sort: '0000', label: 'Inställningar', detail: settingsDiff });
  }

  // Lists (no editing UI yet): newest wins per id, silently.
  put.sessionTypes = mergeById(local.sessionTypes, remote.sessionTypes, (t) => t.id);
  put.exercises = mergeById(local.exercises, remote.exercises, (e) => e.id);

  rows.sort((a, b) => b.sort.localeCompare(a.sort));
  return { put, counts, rows, inSync };
}

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

/** "3 nya dagar, 5 uppdateras, inget tas bort" */
export function summaryText(c: MergePlan['counts']): string {
  const { newDays, updatedDays, removedDays, other } = c;
  if (newDays + updatedDays + removedDays === 0) {
    return other ? `Inga dagar ändras, ${other === 1 ? '1 annan ändring' : `${other} andra ändringar`}` : 'Inget nytt. Allt i backupen finns redan här.';
  }
  const parts: string[] = [];
  if (newDays) parts.push(n(newDays, 'ny dag', 'nya dagar'));
  if (updatedDays) parts.push(`${updatedDays} uppdateras`);
  parts.push(removedDays ? `${removedDays} tas bort` : 'inget tas bort');
  return parts.join(', ');
}

/** True when a merge would change nothing the user can see. */
export const isNoop = (p: MergePlan) => p.rows.length === 0;
