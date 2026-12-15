/**
 * Install check. On iOS a home-screen app has its own storage, separate from Safari,
 * so logging is only allowed in the installed app.
 *
 * Overrides (for testing in a desktop browser):
 *   ?browser=1  allow use in the browser (remembered on this device)
 *   ?browser=0  forget that again
 *   ?gate=1     always show the install screen (this visit only)
 */
const KEY = 'traning.allowBrowser';

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function readOverrides(): { forceGate: boolean } {
  const params = new URLSearchParams(location.search);
  const browser = params.get('browser');
  if (browser === '1') localStorage.setItem(KEY, '1');
  if (browser === '0') localStorage.removeItem(KEY);
  if (params.has('browser') || params.has('gate')) {
    params.delete('browser');
    const forceGate = params.get('gate') === '1';
    params.delete('gate');
    const q = params.toString();
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash);
    return { forceGate };
  }
  return { forceGate: false };
}

const { forceGate } = readOverrides();

export function mustInstall(): boolean {
  if (forceGate) return true;
  if (isStandalone()) return false;
  return localStorage.getItem(KEY) !== '1';
}

/** A computer may keep using the browser tab (e.g. to read in a backup); an iPhone should not. */
export const canContinueInBrowser = () => import.meta.env.DEV || !isIOS();

export function allowBrowser() {
  localStorage.setItem(KEY, '1');
}
