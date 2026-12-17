// node --test src/lib/csv.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import { toCsv } from './csv.js';

test('toCsv starts with a BOM so Excel reads Hindi and ₹, and uses CRLF rows', () => {
  const csv = toCsv([['a', 'b'], ['प्रश्न', '₹199']]);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.slice(1), 'a,b\r\nप्रश्न,₹199');
});

test('toCsv quotes commas, quotes and newlines and round-trips', () => {
  const rows = [['q'], ['He said "hi", then\nleft']];
  assert.deepEqual(Papa.parse(toCsv(rows).slice(1)).data, rows);
});

test('toCsv defuses spreadsheet formulas but leaves numbers alone', () => {
  const csv = toCsv([['text', 'n'], ['=HYPERLINK("http://x")', -4], ['-5 is the answer', 0], ['+91 98', 7]]);
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /'-5 is the answer/);
  assert.match(csv, /'\+91 98/);
  assert.match(csv, /,-4\r\n/, 'a negative number stays a number');
});
