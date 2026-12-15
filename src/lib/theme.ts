import { useEffect, useState } from 'react';

/** Light/dark: follow the phone (auto) or a fixed choice. Stored per device, not in backups. */
export type ThemePref = 'auto' | 'light' | 'dark';

const KEY = 'traning.theme';
const darkQuery = matchMedia('(prefers-color-scheme: dark)');

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

/** Sets data-theme on <html>; colors.css switches palette on it. */
export function applyTheme() {
  const pref = getThemePref();
  const theme = pref === 'auto' ? (darkQuery.matches ? 'dark' : 'light') : pref;
  const root = document.documentElement;
  if (root.dataset.theme !== theme) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }
  window.dispatchEvent(new Event('themechange'));
}

export function setThemePref(pref: ThemePref) {
  if (pref === 'auto') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, pref);
  applyTheme();
}

/** Call once at startup: keeps "auto" in step with the phone's setting. */
export function watchSystemTheme() {
  applyTheme();
  darkQuery.addEventListener('change', applyTheme);
}

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState(getThemePref);
  useEffect(() => {
    const sync = () => setPref(getThemePref());
    window.addEventListener('themechange', sync);
    return () => window.removeEventListener('themechange', sync);
  }, []);
  return [pref, setThemePref];
}
