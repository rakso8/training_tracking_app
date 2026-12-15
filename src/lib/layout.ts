import { useSyncExternalStore } from 'react';

/** The wide (desktop) layout starts at a 1024 px window; grids go 3 across from 1300 px. */
export const WIDE_QUERY = '(min-width: 1024px)';
export const WIDE3_QUERY = '(min-width: 1300px)';

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(query).matches,
  );
}

export const useWide = () => useMedia(WIDE_QUERY);
export const useWide3 = () => useMedia(WIDE3_QUERY);
