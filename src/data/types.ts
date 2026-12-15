/** The app's data model (see SPEC.md → Data model). Plain data only, so it can be synced later. */

export type DayStatus = 'training' | 'rest' | 'away' | 'unlogged';

/** reps: reps per set · time: seconds · weightReps: kg × reps · cardio: minutes + average watts */
export type MeasureKind = 'reps' | 'time' | 'weightReps' | 'cardio';

export interface SetValue {
  reps?: number;
  seconds?: number;
  weight?: number;
  minutes?: number;
  watts?: number;
}

export interface ExerciseEntry {
  id: string;
  exerciseId: string;
  sets: SetValue[];
  /** Values for the exercise's option, e.g. { band: true } or { variant: 'knä' } */
  options?: Record<string, boolean | string>;
  note?: string;
}

export interface Day {
  date: string; // "2026-12-15"
  weight?: number; // kg, one decimal
  status: DayStatus;
  sessionTypes: string[]; // session type ids
  note?: string;
  exercises: ExerciseEntry[];
  updatedAt?: string;
}

export type IconName = 'dumbbell' | 'bike' | 'dot';

export interface SessionType {
  id: string;
  name: string;
  /** A color token name from src/theme/colors.css, e.g. "hantel", "type-3". Never a hex value. */
  color: string;
  icon: IconName;
  order: number;
}

export type ExerciseOption =
  | { kind: 'toggle'; key: string; label: string; short: string }
  | { kind: 'choice'; key: string; label: string; choices: string[] };

export interface Exercise {
  id: string;
  name: string;
  shortName?: string;
  kind: MeasureKind;
  option?: ExerciseOption;
  /** Session type selected automatically when this exercise is logged on a day without one. */
  defaultSessionType?: string;
  order: number;
}

export interface WeekNote {
  week: string; // ISO week, "2026-W51"
  text: string;
  updatedAt?: string;
}

export interface Settings {
  startDate: string;
  weeklyTarget: number;
  goalWeight?: number;
  lastBackupAt?: string;
}

export const BACKUP_APP = 'traning';
export const BACKUP_FORMAT = 1;

/** The backup file. The Excel import script writes the same shape. */
export interface Backup {
  app: typeof BACKUP_APP;
  format: typeof BACKUP_FORMAT;
  exportedAt: string;
  settings: Settings;
  sessionTypes: SessionType[];
  exercises: Exercise[];
  days: Day[];
  weekNotes: WeekNote[];
}
