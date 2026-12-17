/** Kondition exercises: how they read and what counts as a personal best. Run: npm test */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../src/data/seed.ts';
import type { Day, Exercise } from '../src/data/types.ts';
import { activeEntries, bestIndex, entrySummary, exerciseSeries, formatDuration, recordLabel, setLabel } from '../src/lib/stats.ts';

/** Swedish thousands separator (no-break space). */
const NB = (1000).toLocaleString('sv-SE')[1];
const ex = (id: string) => SEED_EXERCISES.find((e) => e.id === id) as Exercise;
const run = (date: string, km: number, seconds: number): Day => ({
  date, status: 'training', sessionTypes: ['kondition'],
  exercises: [{ id: date, exerciseId: 'lopning', sets: [{ km, seconds }] }],
});

test('kondition exercises belong to Kondition, strength ones to Styrketräning', () => {
  assert.deepEqual(SEED_EXERCISES.filter((e) => e.defaultSessionType === 'kondition').map((e) => e.name),
    ['Cykel', 'Löpning', 'Simning', 'Hopprep']);
  assert.deepEqual(SEED_EXERCISES.filter((e) => e.defaultSessionType === 'hantel').map((e) => e.id),
    ['pullups', 'armhavningar', 'planka', 'bulgarian']);
});

test('running shows distance, time and the worked-out pace', () => {
  assert.equal(formatDuration(1710), '28:30');
  assert.equal(formatDuration(3725), '1:02:05');
  assert.deepEqual(setLabel('run', { km: 5.2, seconds: 1710 }), ['5,2 km', '28:30', '5:29/km']);
  assert.equal(entrySummary(ex('lopning'), run('2026-12-01', 5, 1500).exercises[0]), 'Löpning 5 km, 5:00 min/km');
});

test('the best run is the fastest pace, not the longest', () => {
  const days = [run('2026-12-01', 10, 3300), run('2026-12-05', 5, 1450), run('2026-12-09', 3, 1000)];
  const pts = exerciseSeries(days, ex('lopning'));
  const b = bestIndex(pts, 'run');
  assert.equal(pts[b].date, '2026-12-05'); // 4:50/km beats 5:30 and 5:33
  assert.deepEqual(recordLabel('run', pts[b]), ['4:50', 'min/km · 5 km']);
});

test('swimming in meters, with pool or lake', () => {
  const e = { id: 's', exerciseId: 'simning', sets: [{ meters: 1500 }], options: { place: 'sjö' } };
  assert.deepEqual(setLabel('swim', e.sets[0]), [`1${NB}500 m`]);
  assert.equal(entrySummary(ex('simning'), e), `Simning sjö 1${NB}500 m`);
});

test('jump rope works like planka: sets of seconds', () => {
  assert.equal(ex('hopprep').kind, 'time');
  assert.equal(entrySummary(ex('hopprep'), { id: 'h', exerciseId: 'hopprep', sets: [{ seconds: 60 }, { seconds: 45 }] }), 'Hopprep 60·45 s');
});

test('entries of a type that is turned off are kept but do not count', () => {
  const on = run('2026-12-01', 5, 1500);
  const off: Day = { ...run('2026-12-02', 5, 1200), sessionTypes: ['hantel'] }; // Kondition turned off, run kept
  assert.equal(activeEntries(off, SEED_EXERCISES).length, 0);
  assert.equal(off.exercises.length, 1);
  assert.deepEqual(exerciseSeries([on, off], ex('lopning')).map((p) => p.date), ['2026-12-01']);
});
