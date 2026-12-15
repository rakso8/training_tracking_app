/**
 * Which device this is, and the install check.
 *
 * - iPhone: a home-screen app has its own storage, separate from Safari, so logging is only
 *   allowed in the installed app ("Installera appen först").
 * - Computer: no install check. The app opens straight in (welcome screen when there is no data),
 *   in view mode with an edit lock (see src/lib/edit.tsx).
 *
 * Overrides (for testing in a desktop browser):
 *   ?device=phone / ?device=computer  act as that kind of device (remembered); ?device=auto forgets it
 *   ?browser=1  phone mode: allow use in the browser (remembered); ?browser=0 forgets it
 *   ?gate=1     always show the install screen (this visit only)
 */
const BROWSER_KEY = 'traning.allowBrowser';
const DEVICE_KEY = 'traning.device';

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function readOverrides(): { forceGate: boolean } {
  const params = new URLSearchParams(location.search);
  const browser = params.get('browser');
  if (browser === '1') localStorage.setItem(BROWSER_KEY, '1');
  if (browser === '0') localStorage.removeItem(BROWSER_KEY);
  const device = params.get('device');
  if (device === 'phone' || device === 'computer') localStorage.setItem(DEVICE_KEY, device);
  if (device === 'auto') localStorage.removeItem(DEVICE_KEY);
  if (params.has('browser') || params.has('gate') || params.has('device')) {
    const forceGate = params.get('gate') === '1';
    ['browser', 'gate', 'device'].forEach((k) => params.delete(k));
    const q = params.toString();
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash);
    return { forceGate };
  }
  return { forceGate: false };
}

const { forceGate } = readOverrides();

/** A computer (Windows PC, Mac): views by default, edits behind the lock. Phones and tablets always edit. */
export const IS_COMPUTER = (() => {
  const o = localStorage.getItem(DEVICE_KEY);
  if (o === 'phone') return false;
  if (o === 'computer') return true;
  return !(isIOS() || /Android|Mobi/i.test(navigator.userAgent));
})();

export function mustInstall(): boolean {
  if (forceGate) return true;
  if (IS_COMPUTER) return false;
  if (isStandalone()) return false;
  return localStorage.getItem(BROWSER_KEY) !== '1';
}

/** An Android phone may keep using the browser tab; an iPhone should not (its storage is separate). */
export const canContinueInBrowser = () => import.meta.env.DEV || !isIOS();

export function allowBrowser() {
  localStorage.setItem(BROWSER_KEY, '1');
}
