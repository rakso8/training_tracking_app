import type { Exercise, SessionType, Settings } from './types.ts';

export const SEED_SESSION_TYPES: SessionType[] = [
  { id: 'hantel', name: 'Hantelträning', color: 'hantel', icon: 'dumbbell', order: 0 },
  { id: 'kondition', name: 'Kondition', color: 'kondition', icon: 'bike', order: 1 },
];

/** Tokens handed to new session types, in order. */
export const SPARE_TYPE_COLORS = ['type-3', 'type-4', 'type-5', 'type-6'];

export const SEED_EXERCISES: Exercise[] = [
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
  { id: 'cykling', name: 'Cykling', kind: 'cardio', order: 4, defaultSessionType: 'kondition' },
];

export const DEFAULT_SETTINGS: Settings = {
  startDate: '2026-04-16',
  weeklyTarget: 3,
};
