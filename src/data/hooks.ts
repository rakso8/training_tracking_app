import { useLiveQuery } from 'dexie-react-hooks';
import * as repo from './repo.ts';
import type { Day, DeviceState, Exercise, SessionType, Settings } from './types.ts';

/** Re-runs the query whenever data it read changes. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[]): T | undefined;
export function useLive<T>(query: () => Promise<T>, deps: unknown[], initial: T): T;
export function useLive<T>(query: () => Promise<T>, deps: unknown[], initial?: T) {
  return useLiveQuery(query, deps, initial);
}

export const useDay = (date: string) => useLive<Day | null>(async () => (await repo.getDay(date)) ?? null, [date]);
export const useDays = (from: string, to: string) => useLive<Day[]>(() => repo.getDays(from, to), [from, to]);
export const useAllDays = () => useLive<Day[]>(repo.getAllDays, []);
export const useSessionTypes = () => useLive<SessionType[]>(repo.listSessionTypes, [], []);
export const useExercises = () => useLive<Exercise[]>(repo.listExercises, [], []);
export const useSettings = () => useLive<Settings | undefined>(repo.getSettings, []);
export const useDevice = () => useLive<DeviceState | undefined>(repo.getDevice, []);
export const useHasData = () => useLive<boolean>(repo.hasData, []);
export const useFirstDate = () => useLive<string | null>(async () => (await repo.firstDate()) ?? null, []);
