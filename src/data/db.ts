import Dexie, { type EntityTable } from 'dexie';
import type { Day, DeviceState, Exercise, SessionType, Settings, WeekNote } from './types.ts';
import { SEED_EXERCISES, SEED_SESSION_TYPES } from './seed.ts';
import { LEGACY_TIME } from './backup.ts';

export interface MetaRow {
  key: string;
  value: unknown;
}

/** IndexedDB via Dexie. Only src/data/repo.ts should import this. */
export const db = new Dexie('traning') as Dexie & {
  days: EntityTable<Day, 'date'>;
  weekNotes: EntityTable<WeekNote, 'week'>;
  sessionTypes: EntityTable<SessionType, 'id'>;
  exercises: EntityTable<Exercise, 'id'>;
  meta: EntityTable<MetaRow, 'key'>;
};

/** Stage 1. Never change a released version: add a new one below instead. */
db.version(1).stores({
  days: 'date',
  weekNotes: 'week',
  sessionTypes: 'id, order',
  exercises: 'id, order',
  meta: 'key',
});

/**
 * Stage 2: same tables and indexes. The upgrade keeps every record and only adds fields:
 * - updatedAt on every day, week note, session type and exercise that lacks one
 *   (LEGACY_TIME: "older than any real change", so a merge prefers stamped edits);
 * - the settings' "last backup" time moves to this device's own record (it is not shared in backups).
 */
db.version(2).stores({}).upgrade(async (tx) => {
  const stamp = (x: { updatedAt?: string }) => { if (!x.updatedAt) x.updatedAt = LEGACY_TIME; };
  await tx.table('days').toCollection().modify(stamp);
  await tx.table('weekNotes').toCollection().modify(stamp);
  await tx.table('sessionTypes').toCollection().modify(stamp);
  await tx.table('exercises').toCollection().modify(stamp);

  const meta = tx.table<MetaRow, string>('meta');
  const row = await meta.get('settings');
  let lastBackupAt: string | undefined;
  if (row) {
    const { lastBackupAt: last, ...settings } = row.value as Settings & { lastBackupAt?: string };
    lastBackupAt = last;
    await meta.put({ key: 'settings', value: { ...settings, updatedAt: settings.updatedAt || LEGACY_TIME } });
  }
  if (!(await meta.get('device'))) {
    const device: DeviceState = { pending: [], ...(lastBackupAt ? { lastBackupAt } : {}) };
    await meta.put({ key: 'device', value: device });
  }
});

/** The two calls refreshSeedLists needs from a table (works for both Dexie table typings). */
interface Store<T> { get(id: string): PromiseLike<T | undefined>; put(x: T): PromiseLike<unknown> }

/**
 * Brings the built-in session types and exercises up to the current seed: adds missing ones and
 * replaces ones nobody has changed since they were seeded (stamped LEGACY_TIME). The new versions
 * get a fresh updatedAt, so a merge with an older device's backup keeps them.
 * Used by the version 3 upgrade and after restoring an older backup.
 */
export async function refreshSeedLists(sessionTypes: Store<SessionType>, exercises: Store<Exercise>) {
  const stamp = new Date().toISOString();
  const untouched = (x: { updatedAt?: string } | undefined) => !x || !x.updatedAt || x.updatedAt <= LEGACY_TIME;
  for (const t of SEED_SESSION_TYPES) if (untouched(await sessionTypes.get(t.id))) await sessionTypes.put({ ...t, updatedAt: stamp });
  for (const e of SEED_EXERCISES) if (untouched(await exercises.get(e.id))) await exercises.put({ ...e, updatedAt: stamp });
}

/**
 * Version 3: Hantelträning is renamed Styrketräning; Kondition gets its own exercises
 * (Cykling → Cykel, plus Löpning, Simning, Hopprep). Days are not touched.
 */
db.version(3).stores({}).upgrade(async (tx) => {
  await refreshSeedLists(tx.table('sessionTypes'), tx.table('exercises'));
});

db.on('populate', async (tx) => {
  await tx.table('sessionTypes').bulkAdd(SEED_SESSION_TYPES.map((t) => ({ ...t, updatedAt: LEGACY_TIME })));
  await tx.table('exercises').bulkAdd(SEED_EXERCISES.map((e) => ({ ...e, updatedAt: LEGACY_TIME })));
});
