/** The Excel export opens in a real spreadsheet reader (ExcelJS) with the right content. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { buildXlsx } from '../src/lib/xlsx.ts';
import { buildTrainingSheets } from '../src/lib/excelSheets.ts';
import { SEED_EXERCISES, SEED_SESSION_TYPES } from '../src/data/seed.ts';

test('excel export reads back with days, sets and week notes', async () => {
  const sheets = buildTrainingSheets({
    from: '2026-12-01', to: '2026-12-07',
    days: [
      { date: '2026-12-01', status: 'training', sessionTypes: ['hantel', 'kondition'], weight: 87.8, note: 'Bra & <stark>',
        exercises: [{ id: 'a', exerciseId: 'pullups', sets: [{ reps: 6 }, { reps: 5 }], options: { band: true } },
          { id: 'b', exerciseId: 'cykling', sets: [{ minutes: 30, watts: 132 }] }] },
      { date: '2026-12-02', status: 'rest', sessionTypes: [], exercises: [], weight: 87.9 },
      { date: '2026-12-03', status: 'unlogged', sessionTypes: [], exercises: [], deleted: true },
    ],
    weekNotes: [{ week: '2026-W49', text: 'Vecka ett' }, { week: '2026-W40', text: 'utanför' }],
    sessionTypes: SEED_SESSION_TYPES, exercises: SEED_EXERCISES,
  });
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(buildXlsx(sheets)) as unknown as ArrayBuffer);
  const days = wb.getWorksheet('Dagar')!;
  assert.equal(days.rowCount, 8); // header + 7 days
  assert.equal(days.getCell('A1').value, 'Datum');
  assert.equal((days.getCell('A2').value as Date).toISOString().slice(0, 10), '2026-12-01');
  assert.equal(days.getCell('B2').value, 'Tisdag');
  assert.equal(days.getCell('E2').value, 2);
  assert.equal(days.getCell('F2').value, 'Hantelträning, Kondition');
  assert.equal(days.getCell('G2').value, 87.8);
  assert.equal(days.getCell('I2').value, 'Bra & <stark>');
  assert.equal(days.getCell('D4').value, null); // deleted day shows as empty
  const sets = wb.getWorksheet('Pass')!;
  assert.equal(sets.rowCount, 4);
  assert.equal(sets.getCell('C2').value, 'Med gummiband');
  assert.equal(sets.getCell('I4').value, 132);
  const notes = wb.getWorksheet('Veckoanteckningar')!;
  assert.equal(notes.rowCount, 2);
  assert.equal(notes.getCell('B2').value, 'Vecka ett');
});
