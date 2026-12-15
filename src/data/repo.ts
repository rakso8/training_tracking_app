/**
 * The repository: the only place the UI goes through to read and write data.
 * Storage is Dexie (IndexedDB) today; keeping every access here means cloud sync
 * can be added later without touching the screens.
 */
import { db } from './db.ts';
import { fromISO, toISO } from '../lib/dates.ts';
import { DEFAULT_SETTINGS } from './seed.ts';
import {
  BACKUP_APP, BACKUP_FORMAT,
  type Backup, type Day, type DayStatus, type Exercise, type ExerciseEntry,
  type SessionType, type Settings, type WeekNote,
} from './types.ts';

const now = () => new Date().toISOString();

export function blankDay(date: string): Day {
  return { date, status: 'unlogged', sessionTypes: [], exercises: [] };
}

function isEmpty(d: Day): boolean {
  return (
    d.weight == null &&
    d.status === 'unlogged' &&
    d.sessionTypes.length === 0 &&
    !d.note?.trim() &&
    d.exercises.length === 0
  );
}

/* ---------- days ---------- */

export function getDay(date: string): Promise<Day | undefined> {
  return db.days.get(date);
}

export function getDays(from: string, to: string): Promise<Day[]> {
  return db.days.where('date').between(from, to, true, true).toArray();
}

/**
 * Change a day with a function of its current value, inside one transaction,
 * so quick repeated taps never work from a stale copy. A day left with nothing
 * in it is removed (no record = not logged).
 */
export function updateDay(date: string, change: (d: Day) => Day): Promise<void> {
  return db.transaction('rw', db.days, async () => {
    const current = (await db.days.get(date)) ?? blankDay(date);
    const next = change(structuredClone(current));
    if (isEmpty(next)) await db.days.delete(date);
    else await db.days.put({ ...next, date, updatedAt: now() });
  });
}

export function clearDay(date: string): Promise<void> {
  return db.days.delete(date);
}

/** Most recent weight strictly before the given date. */
export async function lastWeightBefore(date: string): Promise<{ date: string; weight: number } | undefined> {
  const d = await db.days.where('date').below(date).reverse().filter((x) => x.weight != null).first();
  return d ? { date: d.date, weight: d.weight! } : undefined;
}

/** The most recent entry for an exercise before the given date (for "Förra gången"). */
export async function lastEntryBefore(exerciseId: string, date: string): Promise<ExerciseEntry | undefined> {
  const d = await db.days
    .where('date').below(date).reverse()
    .filter((x) => x.exercises.some((e) => e.exerciseId === exerciseId))
    .first();
  if (!d) return undefined;
  const entries = d.exercises.filter((e) => e.exerciseId === exerciseId);
  return entries[entries.length - 1];
}

/* ---------- day helpers (pure; used with updateDay) ---------- */

export function setWeight(d: Day, weight: number | undefined): Day {
  return { ...d, weight: weight == null ? undefined : Math.round(weight * 10) / 10 };
}

/** Selecting Vila or Borta clears session types. Tapping the active status clears it. */
export function setStatus(d: Day, status: DayStatus): Day {
  if (d.status === status) return { ...d, status: 'unlogged', sessionTypes: [] };
  return { ...d, status, sessionTypes: status === 'training' ? d.sessionTypes : [] };
}

export function toggleSessionType(d: Day, typeId: string): Day {
  const has = d.sessionTypes.includes(typeId);
  const sessionTypes = has ? d.sessionTypes.filter((t) => t !== typeId) : [...d.sessionTypes, typeId];
  const status: DayStatus = sessionTypes.length > 0 ? 'training' : d.status === 'training' ? 'unlogged' : d.status;
  return { ...d, sessionTypes, status };
}

export function saveEntry(d: Day, entry: ExerciseEntry, exercise: Exercise): Day {
  const i = d.exercises.findIndex((e) => e.id === entry.id);
  const exercises = i >= 0 ? d.exercises.map((e, j) => (j === i ? entry : e)) : [...d.exercises, entry];
  let { status, sessionTypes } = d;
  // Logging an exercise on a day without a session type marks the exercise's usual type.
  if (sessionTypes.length === 0 && (status === 'unlogged' || status === 'training') && exercise.defaultSessionType) {
    sessionTypes = [exercise.defaultSessionType];
    status = 'training';
  }
  return { ...d, exercises, status, sessionTypes };
}

export function removeEntry(d: Day, entryId: string): Day {
  return { ...d, exercises: d.exercises.filter((e) => e.id !== entryId) };
}

/* ---------- week notes ---------- */

export async function getWeekNote(week: string): Promise<string> {
  return (await db.weekNotes.get(week))?.text ?? '';
}

export async function saveWeekNote(week: string, text: string): Promise<void> {
  if (!text.trim()) await db.weekNotes.delete(week);
  else await db.weekNotes.put({ week, text, updatedAt: now() });
}

/* ---------- lists ---------- */

export function listSessionTypes(): Promise<SessionType[]> {
  return db.sessionTypes.orderBy('order').toArray();
}

export function listExercises(): Promise<Exercise[]> {
  return db.exercises.orderBy('order').toArray();
}

/* ---------- settings ---------- */

export async function getSettings(): Promise<Settings> {
  const row = await db.meta.get('settings');
  return { ...DEFAULT_SETTINGS, ...(row?.value as Partial<Settings> | undefined) };
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const current = await getSettings();
    await db.meta.put({ key: 'settings', value: { ...current, ...patch } });
  });
}

/* ---------- backup ---------- */

export async function exportBackup(): Promise<Backup> {
  return db.transaction('r', [db.days, db.weekNotes, db.sessionTypes, db.exercises, db.meta], async () => ({
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: now(),
    settings: await getSettings(),
    sessionTypes: await listSessionTypes(),
    exercises: await listExercises(),
    days: await db.days.orderBy('date').toArray(),
    weekNotes: await db.weekNotes.orderBy('week').toArray(),
  }));
}

export class BackupError extends Error {}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEK_RE = /^\d{4}-W\d{2}$/;
const isRealDate = (s: string) => DATE_RE.test(s) && toISO(fromISO(s)) === s;
const STATUSES: DayStatus[] = ['training', 'rest', 'away', 'unlogged'];

/** Checks a parsed backup file and returns it typed, or throws a BackupError with a Swedish message. */
export function parseBackup(raw: unknown): Backup {
  if (!isObj(raw) || raw.app !== BACKUP_APP) throw new BackupError('Filen är inte en backup från den här appen.');
  if (raw.format !== BACKUP_FORMAT) throw new BackupError('Backupen har ett format som den här versionen inte kan läsa.');
  const arrays = ['days', 'weekNotes', 'sessionTypes', 'exercises'] as const;
  for (const k of arrays) if (!Array.isArray(raw[k])) throw new BackupError('Backupen är ofullständig.');
  if (!isObj(raw.settings)) throw new BackupError('Backupen är ofullständig.');

  const days = raw.days as unknown[];
  for (const d of days) {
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
  return raw as unknown as Backup;
}

export interface BackupSummary {
  days: number;
  weekNotes: number;
  from?: string;
  to?: string;
}

export function summarize(b: Backup): BackupSummary {
  const dates = b.days.map((d) => d.date).sort();
  return { days: dates.length, weekNotes: b.weekNotes.length, from: dates[0], to: dates[dates.length - 1] };
}

/** Replaces all data in the app with the backup's. */
export async function importBackup(b: Backup): Promise<void> {
  await db.transaction('rw', [db.days, db.weekNotes, db.sessionTypes, db.exercises, db.meta], async () => {
    await Promise.all([db.days.clear(), db.weekNotes.clear(), db.sessionTypes.clear(), db.exercises.clear()]);
    await db.sessionTypes.bulkPut(b.sessionTypes);
    await db.exercises.bulkPut(b.exercises);
    await db.days.bulkPut(b.days);
    await db.weekNotes.bulkPut(b.weekNotes as WeekNote[]);
    const current = await getSettings();
    // Keep this device's own "last backup" time; take everything else from the file.
    await db.meta.put({ key: 'settings', value: { ...DEFAULT_SETTINGS, ...b.settings, lastBackupAt: current.lastBackupAt } });
  });
}

/** Ask the browser not to evict our storage under pressure. */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not supported: fine */
  }
}
