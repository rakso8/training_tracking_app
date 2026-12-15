/** Keeps <meta name="theme-color"> equal to the --header token, so the status bar matches the header. */
export function syncThemeColor() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const apply = () => {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--header').trim();
    if (c) meta.content = c;
  };
  apply();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
}
