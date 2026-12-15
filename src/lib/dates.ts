/** Dates are handled as local calendar dates in ISO form: "2026-12-15". */
export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon: never shifted by DST
}

export function todayISO(): ISODate {
  return toISO(new Date());
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(s: ISODate): number {
  return (fromISO(s).getDay() + 6) % 7;
}

export function mondayOf(s: ISODate): ISODate {
  return addDays(s, -weekdayIndex(s));
}

export function isoWeek(s: ISODate): { year: number; week: number } {
  const thursday = fromISO(addDays(s, 3 - weekdayIndex(s)));
  const year = thursday.getFullYear();
  const dayOfYear =
    (Date.UTC(year, thursday.getMonth(), thursday.getDate()) - Date.UTC(year, 0, 1)) / 86400000;
  return { year, week: Math.floor(dayOfYear / 7) + 1 };
}

/** Key for a week note, e.g. "2026-W51". */
export function weekKey(s: ISODate): string {
  const { year, week } = isoWeek(s);
  return `${year}-W${pad(week)}`;
}

export function mondayOfIsoWeek(year: number, week: number): ISODate {
  return addDays(mondayOf(toISO(new Date(year, 0, 4, 12))), (week - 1) * 7);
}

export function weekDates(monday: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function daysBetween(a: ISODate, b: ISODate): number {
  const da = fromISO(a), db = fromISO(b);
  return Math.round(
    (Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) -
      Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000,
  );
}

export const WEEKDAYS = ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'];
export const WEEKDAYS_SHORT = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];
export const WEEKDAY_LETTERS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];
export const MONTHS = [
  'januari', 'februari', 'mars', 'april', 'maj', 'juni',
  'juli', 'augusti', 'september', 'oktober', 'november', 'december',
];
export const MONTHS_SHORT = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

/** "Tisdag 15 december" */
export function formatLongDate(s: ISODate): string {
  const d = fromISO(s);
  return `${WEEKDAYS[weekdayIndex(s)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "12 dec" (adds the year when it is not the current one) */
export function formatShortDate(s: ISODate, today: ISODate = todayISO()): string {
  const d = fromISO(s);
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return s.slice(0, 4) === today.slice(0, 4) ? base : `${base} ${d.getFullYear()}`;
}

/** "14–20 december", "28 december – 3 januari" */
export function formatWeekRange(monday: ISODate): string {
  const a = fromISO(monday), b = fromISO(addDays(monday, 6));
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]}`;
  return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
}

/** "17 dec 07:15" from an ISO time (adds the year when it is not the current one). */
export function formatDateTime(iso: string, today: ISODate = todayISO()): string {
  const d = new Date(iso);
  return `${formatShortDate(toISO(d), today)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "december 2026" style helpers */
export const monthName = (m: number) => MONTHS[m];
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Days in a month, month 0–11. */
export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** "2026-12" → first and last date. */
export function monthRange(y: number, m: number): [ISODate, ISODate] {
  return [toISO(new Date(y, m, 1, 12)), toISO(new Date(y, m, daysInMonth(y, m), 12))];
}
