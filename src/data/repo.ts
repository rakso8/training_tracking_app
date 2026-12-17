/**
 * The repository: the only place the UI goes through to read and write data.
 * Storage is Dexie (IndexedDB) today; keeping every access here means cloud sync
 * can be added later without touching the screens.
 *
 * Every write stamps updatedAt, and clearing leaves a deleted marker instead of removing
 * the record, so backups from two devices can be merged (see src/data/backup.ts).
 * Deleted markers are invisible to the screens: getDay/getDays skip them.
 */
import { db, refreshSeedLists } from './db.ts';
import { DEFAULT_SETTINGS } from './seed.ts';
import {
  LEGACY_TIME, SETTINGS_KEY, dayKey, deletedDay, isEmptyDay, planMerge, sameContent, weekKeyOf,
  type LocalData, type MergePlan,
} from './backup.ts';
import {
  BACKUP_APP, BACKUP_FORMAT,
  type Backup, type BackupDevice, type Day, type DayStatus, type DeviceState, type Exercise, type ExerciseEntry,
  type SessionType, type Settings, type WeekNote,
} from './types.ts';

export { BackupError, parseBackup, summaryText, isNoop, type MergePlan, type ChangeRow } from './backup.ts';

const now = () => new Date().toISOString();

export function blankDay(date: string): Day {
  return { date, status: 'unlogged', sessionTypes: [], exercises: [] };
}

const live = (d: Day | undefined): Day | undefined => (d && !d.deleted ? d : undefined);

/* ---------- this device's bookkeeping ---------- */

export async function getDevice(): Promise<DeviceState> {
  const row = await db.meta.get('device');
  return { pending: [], ...(row?.value as Partial<DeviceState> | undefined) };
}

async function updateDevice(change: (d: DeviceState) => DeviceState): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    await db.meta.put({ key: 'device', value: change(await getDevice()) });
  });
}

/** Remembers that a record changed here and is not in an exported backup yet. */
function markPending(key: string): Promise<void> {
  return updateDevice((d) => (d.pending.includes(key) ? d : { ...d, pending: [...d.pending, key] }));
}

/* ---------- days ---------- */

export async function getDay(date: string): Promise<Day | undefined> {
  return live(await db.days.get(date));
}

export async function getDays(from: string, to: string): Promise<Day[]> {
  return (await db.days.where('date').between(from, to, true, true).toArray()).filter((d) => !d.deleted);
}

/** All logged days (for charts over long periods). */
export async function getAllDays(): Promise<Day[]> {
  return (await db.days.toArray()).filter((d) => !d.deleted);
}

/** The first logged date (for how far back ‹ can go). */
export async function firstDate(): Promise<string | undefined> {
  return (await db.days.orderBy('date').filter((d) => !d.deleted).first())?.date;
}

/** Is there anything logged at all? (A computer with no data shows the welcome screen.) */
export async function hasData(): Promise<boolean> {
  return !!(await db.days.filter((d) => !d.deleted).first());
}

/**
 * Change a day with a function of its current value, inside one transaction,
 * so quick repeated taps never work from a stale copy. A day left with nothing
 * in it becomes a deleted marker (no visible record = not logged).
 */
export function updateDay(date: string, change: (d: Day) => Day): Promise<void> {
  return db.transaction('rw', db.days, db.meta, async () => {
    const stored = await db.days.get(date);
    const current = live(stored) ?? blankDay(date);
    const next = change(structuredClone(current));
    if (isEmptyDay(next)) {
      if (!live(stored)) return; // nothing was there, nothing to remember
      await db.days.put(deletedDay(date, now()));
    } else {
      if (live(stored) && sameContent(current, next)) return; // nothing changed
      const { deleted: _d, ...rest } = next;
      await db.days.put({ ...rest, date, updatedAt: now() });
    }
    await markPending(dayKey(date));
  });
}

export function clearDay(date: string): Promise<void> {
  return db.transaction('rw', db.days, db.meta, async () => {
    if (!live(await db.days.get(date))) return;
    await db.days.put(deletedDay(date, now()));
    await markPending(dayKey(date));
  });
}

/** Most recent weight strictly before the given date. */
export async function lastWeightBefore(date: string): Promise<{ date: string; weight: number } | undefined> {
  const d = await db.days.where('date').below(date).reverse().filter((x) => x.weight != null && !x.deleted).first();
  return d ? { date: d.date, weight: d.weight! } : undefined;
}

/** The most recent entry for an exercise before the given date (for "Förra gången"). */
export async function lastEntryBefore(exerciseId: string, date: string): Promise<ExerciseEntry | undefined> {
  const d = await db.days
    .where('date').below(date).reverse()
    .filter((x) => !x.deleted && x.exercises.some((e) => e.exerciseId === exerciseId))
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
  // Logging an exercise marks its session type on the day (a Vila/Borta day is left as it is).
  const type = exercise.defaultSessionType;
  if (type && !sessionTypes.includes(type) && (status === 'unlogged' || status === 'training')) {
    sessionTypes = [...sessionTypes, type];
    status = 'training';
  }
  return { ...d, exercises, status, sessionTypes };
}

export function removeEntry(d: Day, entryId: string): Day {
  return { ...d, exercises: d.exercises.filter((e) => e.id !== entryId) };
}

/* ---------- week notes ---------- */

export async function getWeekNote(week: string): Promise<string> {
  const w = await db.weekNotes.get(week);
  return w && !w.deleted ? w.text : '';
}

export function saveWeekNote(week: string, text: string): Promise<void> {
  return db.transaction('rw', db.weekNotes, db.meta, async () => {
    const stored = await db.weekNotes.get(week);
    const current = stored && !stored.deleted ? stored.text : '';
    if (text === current) return;
    if (!text.trim()) {
      if (!current) return;
      await db.weekNotes.put({ week, text: '', deleted: true, updatedAt: now() });
    } else {
      await db.weekNotes.put({ week, text, updatedAt: now() });
    }
    await markPending(weekKeyOf(week));
  });
}

/** All week notes (deleted markers left out). */
export async function listWeekNotes(): Promise<WeekNote[]> {
  return (await db.weekNotes.toArray()).filter((w) => !w.deleted);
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

/** Weekly target, goal weight, start date. Shared with the other device through backups. */
export async function updateSettings(patch: Partial<Omit<Settings, 'updatedAt'>>): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const current = await getSettings();
    const next = { ...current, ...patch };
    if (sameContent(current, next)) return;
    await db.meta.put({ key: 'settings', value: { ...next, updatedAt: now() } });
    await markPending(SETTINGS_KEY);
  });
}

/* ---------- backup ---------- */

const ALL_TABLES = () => [db.days, db.weekNotes, db.sessionTypes, db.exercises, db.meta];

/** Everything, in the current backup format. Deleted markers are included so the other device learns about them. */
export async function exportBackup(device: BackupDevice): Promise<Backup> {
  return db.transaction('r', ALL_TABLES(), async () => {
    const row = await db.meta.get('settings');
    return {
      app: BACKUP_APP,
      format: BACKUP_FORMAT,
      exportedAt: now(),
      device,
      settings: { ...DEFAULT_SETTINGS, updatedAt: LEGACY_TIME, ...(row?.value as Partial<Settings> | undefined) },
      sessionTypes: await listSessionTypes(),
      exercises: await listExercises(),
      days: await db.days.orderBy('date').toArray(),
      weekNotes: await db.weekNotes.orderBy('week').toArray(),
    };
  });
}

/** After a backup file has been saved: remember when, and nothing is waiting any more. */
export function markExported(): Promise<void> {
  return updateDevice((d) => ({ ...d, lastBackupAt: now(), pending: [] }));
}

async function readLocal(): Promise<LocalData> {
  const row = await db.meta.get('settings');
  return {
    days: await db.days.toArray(),
    weekNotes: await db.weekNotes.toArray(),
    sessionTypes: await db.sessionTypes.toArray(),
    exercises: await db.exercises.toArray(),
    settings: (row?.value as Settings | undefined) ?? null,
  };
}

/** What a merge with this (parsed) backup would do. Changes nothing. */
export async function previewMerge(b: Backup): Promise<MergePlan> {
  return db.transaction('r', ALL_TABLES(), async () => planMerge(await readLocal(), b));
}

const importedFrom = (b: Backup): DeviceState['lastImport'] => ({ exportedAt: b.exportedAt, device: b.device, importedAt: now() });

/** Merges the backup into this device's data, day by day, newest wins. */
export async function mergeBackup(b: Backup): Promise<MergePlan> {
  return db.transaction('rw', ALL_TABLES(), async () => {
    // Planned again inside the transaction, so it works on the data as it is right now.
    const plan = planMerge(await readLocal(), b);
    await db.days.bulkPut(plan.put.days);
    await db.weekNotes.bulkPut(plan.put.weekNotes);
    await db.sessionTypes.bulkPut(plan.put.sessionTypes);
    await db.exercises.bulkPut(plan.put.exercises);
    if (plan.put.settings) await db.meta.put({ key: 'settings', value: plan.put.settings });
    const synced = new Set(plan.inSync);
    await updateDevice((d) => ({ ...d, pending: d.pending.filter((k) => !synced.has(k)), lastImport: importedFrom(b) }));
    return plan;
  });
}

/** Replaces all data in the app with the backup's (for restoring from scratch). */
export async function replaceWithBackup(b: Backup): Promise<void> {
  await db.transaction('rw', ALL_TABLES(), async () => {
    await Promise.all([db.days.clear(), db.weekNotes.clear(), db.sessionTypes.clear(), db.exercises.clear()]);
    await db.sessionTypes.bulkPut(b.sessionTypes);
    await db.exercises.bulkPut(b.exercises);
    await db.days.bulkPut(b.days);
    await db.weekNotes.bulkPut(b.weekNotes as WeekNote[]);
    await db.meta.put({ key: 'settings', value: b.settings });
    // A backup from an older version lacks the current built-in types and exercises.
    await refreshSeedLists(db.sessionTypes, db.exercises);
    // Keep this device's own "last backup" time.
    await updateDevice((d) => ({ ...d, pending: [], lastImport: importedFrom(b) }));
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
