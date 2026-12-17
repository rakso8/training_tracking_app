/** The app's data model (see SPEC.md → Data model). Plain data only, so it can be synced later. */

export type DayStatus = 'training' | 'rest' | 'away' | 'unlogged';

/**
 * reps: reps per set · time: seconds per set · weightReps: kg × reps per set
 * cardio: minutes + average watts · run: km + total time in seconds (pace is worked out) · swim: meters
 */
export type MeasureKind = 'reps' | 'time' | 'weightReps' | 'cardio' | 'run' | 'swim';

export interface SetValue {
  reps?: number;
  /** time: seconds per set · run: total time */
  seconds?: number;
  weight?: number;
  minutes?: number;
  watts?: number;
  /** run: distance */
  km?: number;
  /** swim: distance */
  meters?: number;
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
  /** When this day last changed (ISO time). Merge import keeps the newer version of a day. */
  updatedAt?: string;
  /**
   * A cleared day: kept as an empty record with this marker (and updatedAt) so a merge
   * with another device's copy does not bring the old day back.
   */
  deleted?: true;
}

export type IconName = 'dumbbell' | 'bike' | 'dot';

export interface SessionType {
  id: string;
  name: string;
  /** A color token name from src/theme/colors.css, e.g. "hantel", "type-3". Never a hex value. */
  color: string;
  icon: IconName;
  /** Short name for legends, e.g. "Styrka". */
  short?: string;
  order: number;
  updatedAt?: string;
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
  /**
   * The session type the exercise belongs to: the day lists it under that type,
   * and logging it marks the type on the day.
   */
  defaultSessionType?: string;
  order: number;
  updatedAt?: string;
}

export interface WeekNote {
  week: string; // ISO week, "2026-W51"
  text: string;
  updatedAt?: string;
  /** A removed note, kept as a marker (see Day.deleted). */
  deleted?: true;
}

/** Settings that travel with the data (in backups, merged newest-wins). */
export interface Settings {
  startDate: string;
  weeklyTarget: number;
  goalWeight?: number;
  updatedAt?: string;
}

/**
 * This device's own bookkeeping. Never in backups.
 * pending: keys of records changed here since the last export ("day:2026-12-10", "week:2026-W50", "settings").
 */
export interface DeviceState {
  lastBackupAt?: string;
  lastImport?: { exportedAt: string; device?: BackupDevice; importedAt: string };
  pending: string[];
}

export const BACKUP_APP = 'traning';
/**
 * 1: Stage 1 (no updatedAt on lists/settings, no deleted markers).
 * 2: Stage 2: updatedAt on everything, deleted markers, the exporting device.
 * Format 1 files still import.
 */
export const BACKUP_FORMAT = 2;

export type BackupDevice = 'phone' | 'computer';

/** The backup file. The Excel import script writes the same shape. */
export interface Backup {
  app: typeof BACKUP_APP;
  format: 1 | 2;
  exportedAt: string;
  /** Which kind of device made the file (format 2). */
  device?: BackupDevice;
  settings: Settings;
  sessionTypes: SessionType[];
  exercises: Exercise[];
  days: Day[];
  weekNotes: WeekNote[];
}
