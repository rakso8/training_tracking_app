/**
 * One-time import: reads the old training spreadsheet and writes a backup file that the app can read in
 * (Idag → ⋯ → Läs in backup…).
 *
 *   npm run import-excel -- [path/to/training_2026.xlsx] [path/to/output.backup.json]
 *
 * Defaults: training_2026.xlsx in the current folder; the backup is written next to it.
 * Never commit the spreadsheet or the backup (both are blocked by .gitignore).
 *
 * Spreadsheet layout (one sheet per month: jan … dec; "tot" is derived and skipped):
 *   A1        first day of the month
 *   B3:B33    date · C = weight (kg) · D = day note ("-" = empty)
 *   G3:G8     "vecka N" (ISO week) · H..N = Mon..Sun codes: x = Styrketräning (was Hantelträning), o = Kondition,
 *             xo = both, "-" = away / no data, empty = rest or nothing
 *             A week spanning two months is on both sheets; only cells whose date is in the
 *             sheet's own month are used.
 *   T         week notes: headings "Vecka N" (training week since start) followed by note lines.
 */
import ExcelJS from 'exceljs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_SETTINGS, SEED_EXERCISES, SEED_SESSION_TYPES } from '../src/data/seed.ts';
import { BACKUP_APP, BACKUP_FORMAT, type Backup, type Day, type WeekNote } from '../src/data/types.ts';
import { addDays, mondayOf, mondayOfIsoWeek, weekKey } from '../src/lib/dates.ts';

const MONTH_SHEETS = ['jan', 'feb', 'mars', 'april', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'];
const GRID_COLS = ['H', 'I', 'J', 'K', 'L', 'M', 'N']; // Mon..Sun
const CODE_TYPES: Record<string, string[]> = { x: ['hantel'], o: ['kondition'], xo: ['hantel', 'kondition'] };

const input = path.resolve(process.argv[2] ?? 'training_2026.xlsx');
const output = path.resolve(process.argv[3] ?? path.join(path.dirname(input), 'training-import.backup.json'));

/** A cell's value with formulas resolved to their cached result and merged cells read only once. */
function cellValue(cell: ExcelJS.Cell): unknown {
  let v: unknown = cell.value;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v) v = (v as { result: unknown }).result;
    else if ('richText' in v) v = (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join('');
    else if ('formula' in v || 'sharedFormula' in v) v = undefined; // formula without a cached result
    else if ('error' in v) v = undefined;
  }
  return v;
}

const isMergedSlave = (cell: ExcelJS.Cell) => cell.isMerged && cell.master.address !== cell.address;

/** Excel dates arrive as UTC-midnight Date objects. */
const asISO = (v: unknown): string | undefined =>
  v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'number' ? excelSerialToISO(v) : undefined;

function excelSerialToISO(n: number): string {
  return new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 10);
}

function asText(v: unknown): string | undefined {
  if (v == null) return undefined;
  const s = String(v).trim();
  return s === '' || s === '-' ? undefined : s;
}

function asWeight(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) && n > 20 && n < 400 ? Math.round(n * 10) / 10 : undefined;
}

const warnings: string[] = [];
const days = new Map<string, Day>();
const weekNoteLines = new Map<string, string[]>();
const excelMonthSessions = new Map<string, number>();

function dayFor(date: string): Day {
  let d = days.get(date);
  if (!d) {
    d = { date, status: 'unlogged', sessionTypes: [], exercises: [] };
    days.set(date, d);
  }
  return d;
}

/** Training week N (counted from the start date's week) → ISO week key. */
const startMonday = mondayOf(DEFAULT_SETTINGS.startDate);
const trainingWeekKey = (n: number) => weekKey(addDays(startMonday, (n - 1) * 7));

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(input);

let currentNoteWeek: string | undefined; // notes can continue from the previous month's sheet

for (const name of MONTH_SHEETS) {
  const ws = wb.getWorksheet(name);
  if (!ws) { warnings.push(`Bladet "${name}" saknas.`); continue; }
  const first = asISO(cellValue(ws.getCell('A1')));
  if (!first) { warnings.push(`${name}: A1 är inget datum, bladet hoppas över.`); continue; }
  const month = first.slice(0, 7); // "2026-04"
  const year = Number(first.slice(0, 4));

  // Daily rows: weight and note
  for (let r = 3; r <= 33; r++) {
    const date = asISO(cellValue(ws.getCell(`B${r}`)));
    if (!date || date.slice(0, 7) !== month) continue;
    const weight = asWeight(cellValue(ws.getCell(`C${r}`)));
    const note = asText(cellValue(ws.getCell(`D${r}`)));
    if (weight != null) dayFor(date).weight = weight;
    if (note) dayFor(date).note = note;
  }

  // Week grid
  for (let r = 3; r <= 8; r++) {
    const label = asText(cellValue(ws.getCell(`G${r}`)));
    const m = label?.match(/vecka\s*(\d+)/i);
    if (!m) continue;
    const week = Number(m[1]);
    // A January sheet can start in the previous year's last week, a December sheet end in next year's week 1.
    const weekYear = week >= 52 && first.slice(5, 7) === '01' ? year - 1 : week === 1 && first.slice(5, 7) === '12' ? year + 1 : year;
    const monday = mondayOfIsoWeek(weekYear, week);
    GRID_COLS.forEach((col, i) => {
      const date = addDays(monday, i);
      if (date.slice(0, 7) !== month) return; // the other month's sheet owns this cell
      const code = String(cellValue(ws.getCell(`${col}${r}`)) ?? '').trim().toLowerCase();
      if (code === '-') {
        dayFor(date).status = 'away';
      } else if (code && CODE_TYPES[code]) {
        const d = dayFor(date);
        d.status = 'training';
        d.sessionTypes = CODE_TYPES[code];
      } else if (code) {
        warnings.push(`${name}!${col}${r} (${date}): okänd kod "${code}", hoppas över.`);
      }
    });
  }

  // The sheet's own session count (Q11), for checking
  const q11 = cellValue(ws.getCell('Q11'));
  if (typeof q11 === 'number') excelMonthSessions.set(month, q11);

  // Week notes in column T
  for (let r = 3; r <= ws.rowCount; r++) {
    const cell = ws.getCell(`T${r}`);
    if (isMergedSlave(cell)) continue;
    const text = asText(cellValue(cell));
    if (!text) continue;
    const heading = text.match(/^vecka\s*(\d+)\s*:?\s*$/i);
    if (heading) { currentNoteWeek = trainingWeekKey(Number(heading[1])); continue; }
    if (!currentNoteWeek) { warnings.push(`${name}!T${r}: anteckning utan "Vecka N"-rubrik ovanför, hoppas över: "${text}"`); continue; }
    const lines = weekNoteLines.get(currentNoteWeek) ?? [];
    if (!lines.includes(text)) lines.push(text);
    weekNoteLines.set(currentNoteWeek, lines);
  }
}

// An empty grid cell meant rest in the sheet: a day with a weight or note but no code is a rest day.
for (const d of days.values()) {
  if (d.status === 'unlogged' && d.weight != null) d.status = 'rest';
}

const now = new Date().toISOString();
const dayList = [...days.values()].sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, updatedAt: now }));
const weekNotes: WeekNote[] = [...weekNoteLines.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([week, lines]) => ({ week, text: lines.join('\n'), updatedAt: now }));

const backup: Backup = {
  app: BACKUP_APP,
  format: BACKUP_FORMAT,
  exportedAt: now,
  settings: { ...DEFAULT_SETTINGS },
  sessionTypes: SEED_SESSION_TYPES,
  exercises: SEED_EXERCISES,
  days: dayList,
  weekNotes,
};

await writeFile(output, JSON.stringify(backup, null, 2), 'utf8');

/* ---------- report ---------- */
const byMonth = new Map<string, { days: number; weights: number; training: number; rest: number; away: number; notes: number; sessions: number }>();
for (const d of dayList) {
  const m = d.date.slice(0, 7);
  const s = byMonth.get(m) ?? { days: 0, weights: 0, training: 0, rest: 0, away: 0, notes: 0, sessions: 0 };
  s.days++;
  if (d.weight != null) s.weights++;
  if (d.status === 'training') s.training++;
  if (d.status === 'rest') s.rest++;
  if (d.status === 'away') s.away++;
  if (d.note) s.notes++;
  s.sessions += d.status === 'away' ? 0 : d.sessionTypes.length;
  byMonth.set(m, s);
}

console.log(`\nLäste ${path.basename(input)}`);
console.log('Månad    dagar  vikt  träning  vila  borta  anteckn  pass  (Excel Q11)');
let mismatch = false;
for (const [m, s] of byMonth) {
  const excel = excelMonthSessions.get(m);
  const ok = excel == null || excel === s.sessions;
  if (!ok) mismatch = true;
  console.log(
    `${m}  ${String(s.days).padStart(5)} ${String(s.weights).padStart(5)} ${String(s.training).padStart(8)} ${String(s.rest).padStart(5)} ${String(s.away).padStart(6)} ${String(s.notes).padStart(8)} ${String(s.sessions).padStart(5)}  (${excel ?? '–'})${ok ? '' : '  ← skiljer sig!'}`,
);
}
console.log(`\nVeckoanteckningar: ${weekNotes.length} (${weekNotes.map((w) => w.week).join(', ')})`);
if (dayList.length) console.log(`Period: ${dayList[0].date} – ${dayList[dayList.length - 1].date}, ${dayList.length} dagar`);
if (warnings.length) console.log(`\nVarningar:\n  ${warnings.join('\n  ')}`);
console.log(mismatch ? '\nOBS: passen stämmer inte med Excel för någon månad.' : '\nPassen per månad stämmer med Excel.');
console.log(`\nBackup skriven till: ${output}`);
console.log('Lägg filen i iCloud Drive och läs in den i appen: Idag → ⋯ → Läs in backup…');
console.log('Committa aldrig filen. Radera den när den är inläst.\n');
