const kg = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kgSigned = new Intl.NumberFormat('sv-SE', {
  minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero',
});
const plain = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1 });

/** 86.4 → "86,4" */
export const formatKg = (n: number) => kg.format(n);
/** -0.5 → "−0,5", 0.3 → "+0,3" */
export const formatKgDiff = (n: number) => kgSigned.format(Math.round(n * 10) / 10);
/** 12.5 → "12,5", 10 → "10" */
export const formatNumber = (n: number) => plain.format(n);

export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Accepts "86,4" or "86.4". Returns undefined for anything that is not a number. */
export function parseDecimal(s: string): number | undefined {
  const t = s.trim().replace(',', '.').replace(/\s/g, '');
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}
