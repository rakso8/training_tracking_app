/** Merge rules for backup import. Run: npm test */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGACY_TIME, deletedDay, parseBackup, planMerge, summaryText, type LocalData,
} from '../src/data/backup.ts';
import { DEFAULT_SETTINGS, SEED_EXERCISES, SEED_SESSION_TYPES } from '../src/data/seed.ts';
import type { Backup, Day, WeekNote } from '../src/data/types.ts';

const T1 = '2026-12-10T08:00:00.000Z';
const T2 = '2026-12-12T08:00:00.000Z';
const T3 = '2026-12-14T08:00:00.000Z';

const day = (date: string, extra: Partial<Day> = {}): Day => ({
  date, status: 'training', sessionTypes: ['hantel'], exercises: [], weight: 87, updatedAt: T1, ...extra,
});

function local(over: Partial<LocalData> = {}): LocalData {
  return {
    days: [], weekNotes: [],
    sessionTypes: SEED_SESSION_TYPES.map((t) => ({ ...t, updatedAt: LEGACY_TIME })),
    exercises: SEED_EXERCISES.map((e) => ({ ...e, updatedAt: LEGACY_TIME })),
    settings: { ...DEFAULT_SETTINGS, updatedAt: LEGACY_TIME },
    ...over,
  };
}

function backup(over: Partial<Backup> = {}): Backup {
  return parseBackup({
    app: 'traning', format: 2, exportedAt: T3, device: 'phone',
    settings: { ...DEFAULT_SETTINGS, updatedAt: LEGACY_TIME },
    sessionTypes: SEED_SESSION_TYPES, exercises: SEED_EXERCISES, days: [], weekNotes: [],
    ...over,
  });
}

test('a day only in the backup is added', () => {
  const p = planMerge(local(), backup({ days: [day('2026-12-15')] }));
  assert.equal(p.counts.newDays, 1);
  assert.deepEqual(p.put.days.map((d) => d.date), ['2026-12-15']);
  assert.equal(p.rows[0].kind, 'new');
  assert.equal(p.rows[0].detail, 'Hantelträning · 87,0 kg');
});

test('a day only on this device survives', () => {
  const p = planMerge(local({ days: [day('2026-12-01')] }), backup({ days: [day('2026-12-15')] }));
  assert.ok(!p.put.days.some((d) => d.date === '2026-12-01'));
});

test('the newer version of a day wins, in either direction', () => {
  const newerRemote = planMerge(local({ days: [day('2026-12-10', { weight: 87 })] }),
    backup({ days: [day('2026-12-10', { weight: 86.5, updatedAt: T2 })] }));
  assert.equal(newerRemote.counts.updatedDays, 1);
  assert.equal(newerRemote.put.days[0].weight, 86.5);
  assert.equal(newerRemote.rows[0].detail, 'Vikt ändrad');

  const newerLocal = planMerge(local({ days: [day('2026-12-10', { weight: 87, updatedAt: T3 })] }),
    backup({ days: [day('2026-12-10', { weight: 86.5, updatedAt: T2 })] }));
  assert.equal(newerLocal.put.days.length, 0);
  assert.equal(newerLocal.counts.updatedDays, 0);
});

test('the same day changed on both: the newer change wins for the whole day', () => {
  const l = day('2026-12-10', { note: 'från datorn', updatedAt: T3 });
  const r = day('2026-12-10', { weight: 86, exercises: [{ id: 'e', exerciseId: 'pullups', sets: [{ reps: 6 }] }], updatedAt: T2 });
  const p = planMerge(local({ days: [l] }), backup({ days: [r] }));
  assert.equal(p.put.days.length, 0); // local is newer: kept entirely, no field-by-field mixing
});

test('a tie keeps this device\'s copy', () => {
  const p = planMerge(local({ days: [day('2026-12-10', { weight: 87 })] }), backup({ days: [day('2026-12-10', { weight: 86 })] }));
  assert.equal(p.put.days.length, 0);
});

test('a cleared day (deleted marker) is not brought back by an older copy', () => {
  const l = deletedDay('2026-12-10', T3);
  const p = planMerge(local({ days: [l] }), backup({ days: [day('2026-12-10', { updatedAt: T2 })] }));
  assert.equal(p.put.days.length, 0);
  assert.equal(p.counts.newDays, 0);
});

test('a newer deleted marker removes the day here', () => {
  const p = planMerge(local({ days: [day('2026-12-10')] }), backup({ days: [deletedDay('2026-12-10', T2)] }));
  assert.equal(p.counts.removedDays, 1);
  assert.equal(p.put.days[0].deleted, true);
  assert.equal(summaryText(p.counts), '1 tas bort');
});

test('a day edited after it was cleared elsewhere comes back', () => {
  const p = planMerge(local({ days: [deletedDay('2026-12-10', T1)] }), backup({ days: [day('2026-12-10', { updatedAt: T2 })] }));
  assert.equal(p.counts.newDays, 1);
});

test('a deleted marker for a day this device never had is stored silently', () => {
  const p = planMerge(local(), backup({ days: [deletedDay('2026-12-10', T2)] }));
  assert.equal(p.put.days.length, 1);
  assert.equal(p.rows.length, 0);
});

test('identical content only moves the timestamp, and is not listed', () => {
  const p = planMerge(local({ days: [day('2026-12-10')] }), backup({ days: [day('2026-12-10', { updatedAt: T2 })] }));
  assert.equal(p.rows.length, 0);
  assert.equal(p.put.days[0].updatedAt, T2);
  assert.ok(p.inSync.includes('day:2026-12-10'));
});

test('summary text matches the spec', () => {
  const l = local({ days: ['01', '02', '03', '04', '05'].map((d) => day(`2026-12-${d}`)) });
  const r = backup({
    days: [
      ...['01', '02', '03', '04', '05'].map((d) => day(`2026-12-${d}`, { weight: 80, updatedAt: T2 })),
      ...['15', '16', '17'].map((d) => day(`2026-12-${d}`)),
    ],
  });
  assert.equal(summaryText(planMerge(l, r).counts), '3 nya dagar, 5 uppdateras, inget tas bort');
  assert.equal(summaryText(planMerge(l, backup()).counts), 'Inget nytt. Allt i backupen finns redan här.');
});

test('rows are listed newest first', () => {
  const p = planMerge(local(), backup({ days: [day('2026-12-01'), day('2026-12-17'), day('2026-12-09')] }));
  assert.deepEqual(p.rows.map((r) => r.label), ['Tor 17 dec', 'Ons 9 dec', 'Tis 1 dec']);
});

test('week notes: newest wins, removed notes stay removed', () => {
  const n = (text: string, updatedAt: string, deleted?: true): WeekNote => ({ week: '2026-W50', text, updatedAt, ...(deleted ? { deleted } : {}) });
  const updated = planMerge(local({ weekNotes: [n('gammal', T1)] }), backup({ weekNotes: [n('ny', T2)] }));
  assert.equal(updated.put.weekNotes[0].text, 'ny');
  assert.equal(updated.rows[0].label, 'Vecka 50');

  const keptRemoved = planMerge(local({ weekNotes: [n('', T3, true)] }), backup({ weekNotes: [n('gammal', T2)] }));
  assert.equal(keptRemoved.put.weekNotes.length, 0);
});

test('settings: newest wins; a fresh install takes the file\'s settings', () => {
  const remote = backup({ settings: { ...DEFAULT_SETTINGS, weeklyTarget: 4, goalWeight: 84, updatedAt: T2 } });
  const older = planMerge(local({ settings: { ...DEFAULT_SETTINGS, updatedAt: T1 } }), remote);
  assert.equal(older.put.settings?.weeklyTarget, 4);
  assert.equal(older.rows[0].detail, 'Veckomål 3 → 4, målvikt tillagd');

  const newer = planMerge(local({ settings: { ...DEFAULT_SETTINGS, weeklyTarget: 5, updatedAt: T3 } }), remote);
  assert.equal(newer.put.settings, null);

  const legacy = backup({ settings: { ...DEFAULT_SETTINGS, goalWeight: 84 } });
  const fresh = planMerge(local({ settings: null }), legacy);
  assert.equal(fresh.put.settings?.goalWeight, 84);
});

test('stage 1 backup files (format 1) still read, with updatedAt filled in', () => {
  const v1 = {
    app: 'traning', format: 1, exportedAt: T1,
    settings: { startDate: '2026-04-16', weeklyTarget: 3, goalWeight: 84, lastBackupAt: T1 },
    sessionTypes: SEED_SESSION_TYPES, exercises: SEED_EXERCISES,
    days: [{ date: '2026-04-16', status: 'training', sessionTypes: ['hantel'], exercises: [], weight: 90.2 }],
    weekNotes: [{ week: '2026-W16', text: 'Start', updatedAt: T1 }],
  };
  const b = parseBackup(v1);
  assert.equal(b.days[0].updatedAt, LEGACY_TIME);
  assert.equal(b.weekNotes[0].updatedAt, T1);
  assert.equal(b.settings.updatedAt, LEGACY_TIME);
  assert.ok(!('lastBackupAt' in b.settings));
  assert.equal(b.sessionTypes[0].updatedAt, LEGACY_TIME);

  // An edit made on this device beats a stage 1 day; a stage 1 day fills a gap.
  const p = planMerge(local({ days: [day('2026-04-16', { weight: 90.0, updatedAt: T1 })] }),
    parseBackup({ ...v1, days: [...v1.days, { date: '2026-04-17', status: 'rest', sessionTypes: [], exercises: [] }] }));
  assert.deepEqual(p.put.days.map((d) => d.date), ['2026-04-17']);
});

test('files from newer versions or other apps are refused', () => {
  assert.throws(() => parseBackup({ app: 'traning', format: 3 }), /nyare version/);
  assert.throws(() => parseBackup({ app: 'annat' }), /inte en backup/);
  assert.throws(() => parseBackup({ ...backup(), days: [{ date: '2026-02-30', status: 'rest', sessionTypes: [], exercises: [] }] }), /dag som inte kan läsas/);
});
