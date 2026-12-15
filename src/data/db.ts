import Dexie, { type EntityTable } from 'dexie';
import type { Day, Exercise, SessionType, WeekNote } from './types.ts';
import { SEED_EXERCISES, SEED_SESSION_TYPES } from './seed.ts';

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

db.version(1).stores({
  days: 'date',
  weekNotes: 'week',
  sessionTypes: 'id, order',
  exercises: 'id, order',
  meta: 'key',
});

db.on('populate', async (tx) => {
  await tx.table('sessionTypes').bulkAdd(SEED_SESSION_TYPES);
  await tx.table('exercises').bulkAdd(SEED_EXERCISES);
});
