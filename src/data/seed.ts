import type { Exercise, SessionType, Settings } from './types.ts';

/**
 * The id and color token "hantel" are kept from Stage 1 (the type was called Hantelträning),
 * so older backups and days keep pointing at it.
 */
export const SEED_SESSION_TYPES: SessionType[] = [
  { id: 'hantel', name: 'Styrketräning', short: 'Styrka', color: 'hantel', icon: 'dumbbell', order: 0 },
  { id: 'kondition', name: 'Kondition', short: 'Kondition', color: 'kondition', icon: 'bike', order: 1 },
];

/** Tokens handed to new session types, in order. */
export const SPARE_TYPE_COLORS = ['type-3', 'type-4', 'type-5', 'type-6'];

/**
 * Session types whose exercises are picked straight from a row of choices on the day
 * (Kondition: Cykel / Löpning / Simning / Hopprep). Other types use "Lägg till".
 */
export const PICK_ON_DAY_TYPES = ['kondition'];

export const SEED_EXERCISES: Exercise[] = [
  // Styrketräning
  {
    id: 'pullups', name: 'Pull-ups', kind: 'reps', order: 0, defaultSessionType: 'hantel',
    option: { kind: 'toggle', key: 'band', label: 'Med gummiband', short: 'band' },
  },
  {
    id: 'armhavningar', name: 'Armhävningar', kind: 'reps', order: 1, defaultSessionType: 'hantel',
    option: { kind: 'choice', key: 'variant', label: 'Variant', choices: ['knä', 'full'] },
  },
  { id: 'planka', name: 'Planka', kind: 'time', order: 2, defaultSessionType: 'hantel' },
  {
    id: 'bulgarian', name: 'Bulgarian split squats', shortName: 'Split squats', kind: 'weightReps',
    order: 3, defaultSessionType: 'hantel',
  },
  // Kondition ("cykling" keeps its Stage 1 id so logged rides stay linked)
  { id: 'cykling', name: 'Cykel', kind: 'cardio', order: 10, defaultSessionType: 'kondition' },
  { id: 'lopning', name: 'Löpning', kind: 'run', order: 11, defaultSessionType: 'kondition' },
  {
    id: 'simning', name: 'Simning', kind: 'swim', order: 12, defaultSessionType: 'kondition',
    option: { kind: 'choice', key: 'place', label: 'Var', choices: ['pool', 'sjö'] },
  },
  { id: 'hopprep', name: 'Hopprep', kind: 'time', order: 13, defaultSessionType: 'kondition' },
];

export const DEFAULT_SETTINGS: Settings = {
  startDate: '2026-04-16',
  weeklyTarget: 3,
};
