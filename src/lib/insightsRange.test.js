// node --test src/lib/insightsRange.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkCustom, customRange, dataMatchesRange, daysInclusive, presetRange, toDayString } from './insightsRange.js';

const d = (s) => new Date(`${s}T12:00:00`);
const TODAY = d('2026-11-02');

test('presetRange words and query', () => {
  const r = presetRange(30);
  assert.equal(r.query, 'days=30');
  assert.equal(r.phrase, 'in the last 30 days');
  assert.equal(r.before, 'the 30 days before');
});

test('customRange counts both end days and words itself for sentences', () => {
  const r = customRange('2026-10-04', '2026-11-02');
  assert.equal(r.days, 30);
  assert.equal(r.query, 'from=2026-10-04&to=2026-11-02');
  assert.match(r.label, /^4 Oct to 2 Nov 2026$/);
  assert.match(r.short, /^4 Oct – 2 Nov$/);
  assert.equal(customRange('2026-11-02', '2026-11-02').before, 'the day before');
  assert.match(customRange('2025-12-20', '2026-01-05').label, /^20 Dec 2025 to 5 Jan 2026$/, 'years shown when they differ');
});

test('daysInclusive survives month, year and leap-day boundaries', () => {
  assert.equal(daysInclusive('2026-10-31', '2026-11-01'), 2);
  assert.equal(daysInclusive('2025-12-31', '2026-01-01'), 2);
  assert.equal(daysInclusive('2028-02-28', '2028-03-01'), 3);
});

test('checkCustom: valid, incomplete and rejected ranges', () => {
  assert.deepEqual(checkCustom(d('2026-10-01'), d('2026-10-28'), TODAY), { ok: true, from: '2026-10-01', to: '2026-10-28' });
  assert.deepEqual(checkCustom(d('2026-11-02'), d('2026-11-02'), TODAY), { ok: true, from: '2026-11-02', to: '2026-11-02' }, 'a single day, today');
  assert.deepEqual(checkCustom(null, d('2026-10-28'), TODAY), { ok: false });
  assert.deepEqual(checkCustom(new Date('nope'), d('2026-10-28'), TODAY), { ok: false }, 'half-typed dates are Invalid Date');
  assert.match(checkCustom(d('2026-10-28'), d('2026-10-01'), TODAY).message, /on or before/);
  assert.match(checkCustom(d('2026-10-01'), d('2026-11-03'), TODAY).message, /future/);
  assert.match(checkCustom(d('2025-01-01'), d('2026-11-02'), TODAY).message, /one year/);
  assert.equal(checkCustom(d('2025-11-02'), d('2026-11-02'), TODAY).ok, true, '366 days is the limit');
  assert.equal(checkCustom(d('2025-11-01'), d('2026-11-02'), TODAY).ok, false, '367 days is too many');
});

test('toDayString uses the local calendar day', () => {
  assert.equal(toDayString(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('dataMatchesRange rejects data left over from another range', () => {
  assert.equal(dataMatchesRange(presetRange(30), { days: 30 }), true);
  assert.equal(dataMatchesRange(presetRange(30), { days: 7 }), false);
  assert.equal(dataMatchesRange(presetRange(30), null), false);
  const custom = customRange('2026-10-01', '2026-10-28');
  assert.equal(dataMatchesRange(custom, { from: '2026-10-01', to: '2026-10-28' }), true);
  assert.equal(dataMatchesRange(custom, { from: '2026-10-01', to: '2026-10-27' }), true, 'API may cap `to`');
  assert.equal(dataMatchesRange(custom, { from: '2026-09-01', to: '2026-10-28' }), false);
  assert.equal(dataMatchesRange(custom, { days: 30, from: '2026-10-04', to: '2026-11-02' }), false, 'a preset response');
});
