import { currencyFromCode } from '../src/core/currency';
import { minorToDecimal, toCsv } from '../src/domain/backup';
import { importTotal, parseCsv, parseCsvDate, planImport, readExpenseCsv } from '../src/domain/csvImport';

const OMR = currencyFromCode('OMR');
const today = { year: 2026, month: 12, day: 10 };

test('RFC 4180: quotes, doubled quotes, commas and CRLF inside cells, BOM', () => {
  expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']]);
});

test('dates: ISO and DAY/MONTH/YEAR only; impossible days and month-first are rejected, Arabic digits work', () => {
  expect(parseCsvDate('2026-03-05')).toEqual({ year: 2026, month: 3, day: 5 });
  expect(parseCsvDate('05/03/2026')).toEqual({ year: 2026, month: 3, day: 5 });
  expect(parseCsvDate('٠٥-٠٣-٢٠٢٦')).toEqual({ year: 2026, month: 3, day: 5 });
  expect(parseCsvDate('2026-02-30')).toBeNull();
  expect(parseCsvDate('03/25/2026')).toBeNull(); // month 25: never guessed as month-first
  expect(parseCsvDate('hello')).toBeNull();
});

test("round trip: Tharwati's own export reads back exactly, including a note that looks like a formula", () => {
  const csv = toCsv(['التاريخ', 'التصنيف', 'المبلغ', 'العملة', 'ملاحظة'], [
    ['2026-12-01', 'طعام', minorToDecimal(1500, 3), 'OMR', 'قهوة'],
    ['2026-12-02', 'مواصلات', minorToDecimal(12_500, 3), 'OMR', '=SUM(A1)'],
  ]);
  const r = readExpenseCsv(csv, OMR, today);
  expect(r).toMatchObject({ ok: true, unreadable: 0, credits: 0 });
  if (!r.ok) return;
  expect(r.rows.map((x) => [x.amountMinor, x.note, x.categoryName])).toEqual([[1500, 'قهوة', 'طعام'], [12_500, '=SUM(A1)', 'مواصلات']]);
});

test('bank statement: negatives are spending, credits are skipped and counted', () => {
  const r = readExpenseCsv('Date,Description,Amount\n01/12/2026,LULU,-12.500\n02/12/2026,SALARY,800.000\n03/12/2026,"(5.250)",(5.250)', OMR, today);
  expect(r).toMatchObject({ ok: true, credits: 1 });
  if (!r.ok) return;
  expect(r.rows.map((x) => x.amountMinor)).toEqual([12_500, 5_250]);
});

test('no negatives → every amount is spending; currency words and thousands separators are ignored', () => {
  const r = readExpenseCsv('date,amount\n2026-12-01,"OMR 1,250.500"\n2026-12-02,3.5000', OMR, today);
  if (!r.ok) throw new Error('expected ok');
  expect(r.rows.map((x) => x.amountMinor)).toEqual([1_250_500, 3_500]);
});

test('unreadable rows are counted, never invented; future dates and zero amounts are unreadable', () => {
  const r = readExpenseCsv('date,amount\n2026-12-01,5\nnot a date,5\n2026-12-02,abc\n2027-01-01,5\n2026-12-03,0', OMR, today);
  expect(r).toMatchObject({ ok: true, unreadable: 4 });
  if (r.ok) expect(r.rows).toHaveLength(1);
});

test('refuses files without date/amount columns, empty files, and huge files', () => {
  expect(readExpenseCsv('foo,bar\n1,2', OMR, today)).toEqual({ ok: false, reason: 'noColumns' });
  expect(readExpenseCsv('date,amount', OMR, today)).toEqual({ ok: false, reason: 'empty' });
  const big = 'date,amount\n' + Array.from({ length: 5001 }, () => '2026-12-01,1').join('\n');
  expect(readExpenseCsv(big, OMR, today)).toEqual({ ok: false, reason: 'tooMany' });
});

test('re-importing the same file adds nothing; two real coffees on one day are not duplicates of each other', () => {
  const rows = [
    { day: { year: 2026, month: 12, day: 1 }, amountMinor: 1500, note: 'قهوة', categoryName: '' },
    { day: { year: 2026, month: 12, day: 1 }, amountMinor: 1500, note: 'قهوة', categoryName: '' },
    { day: { year: 2026, month: 12, day: 1 }, amountMinor: 1500, note: 'قهوة', categoryName: '' },
  ];
  const have = [{ day: '2026-12-01', amount_minor: 1500, note: 'قهوة' }, { day: '2026-12-01', amount_minor: 1500, note: 'قهوة' }];
  const p = planImport(rows, have);
  expect(p.duplicates).toBe(2);
  expect(p.fresh).toHaveLength(1);
  expect(planImport(rows, [...have, ...have]).fresh).toHaveLength(0);
  expect(importTotal(rows)).toBe(4500);
});
