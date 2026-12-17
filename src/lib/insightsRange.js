// Reporting windows for the Insights page. A window is either a preset (last 7/30/90 days) or a custom
// span of calendar days. Custom days travel as 'YYYY-MM-DD' strings so nothing depends on time zones in transit.
//
// node --test src/lib/insightsRange.test.js
export const PRESET_DAYS = [7, 30, 90];
// Keep in step with MAX_CUSTOM_DAYS in exambro-api/routes/analytics_insights.js.
export const MAX_CUSTOM_DAYS = 366;

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');

export const toDayString = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const fromDayString = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
export const daysInclusive = (from, to) => dayNumber(to) - dayNumber(from) + 1;

const shortDate = (day, withYear) => fromDayString(day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }) });
const before = (days) => (days === 1 ? 'the day before' : `the ${days} days before`);

// Every field below is ready to drop into a sentence:
//   query   API query string            label   "last 30 days" / "4 Oct to 2 Nov 2026"
//   phrase  "in the last 30 days" / "from 4 Oct to 2 Nov 2026"
//   short   "30 days" / "4 Oct – 2 Nov"  (stat tiles, chart descriptions)
//   before  "the 30 days before"
export function presetRange(days) {
  return {
    kind: 'preset', days, query: `days=${days}`,
    label: `last ${days} days`, phrase: `in the last ${days} days`, short: `${days} days`, before: before(days),
  };
}

export function customRange(from, to) {
  const days = daysInclusive(from, to);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = shortDate(from, !sameYear);
  const end = shortDate(to, true);
  return {
    kind: 'custom', days, from, to, query: `from=${from}&to=${to}`,
    label: `${start} to ${end}`, phrase: `from ${start} to ${end}`,
    short: from === to ? shortDate(from, false) : `${shortDate(from, false)} – ${shortDate(to, false)}`,
    before: before(days),
  };
}

// Checks the two dates a person picked. { ok: true, from, to } when the range can be requested;
// otherwise { ok: false } while a date is still missing or mid-typing (nothing to nag about yet),
// or { ok: false, message } when both are filled in but cannot work.
export function checkCustom(from, to, today = new Date()) {
  const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime());
  if (!valid(from) || !valid(to)) return { ok: false };
  const a = toDayString(from);
  const b = toDayString(to);
  const t = toDayString(today);
  if (a > t || b > t) return { ok: false, message: "Dates can't be in the future." };
  if (a > b) return { ok: false, message: 'The start date must be on or before the end date.' };
  if (daysInclusive(a, b) > MAX_CUSTOM_DAYS) return { ok: false, message: 'Pick a range of one year or less.' };
  return { ok: true, from: a, to: b };
}

// Does an API response describe this window? Guards exports against data left over from the previous range
// while a reload is in flight. The API caps `to` at today in Indian time, so a custom `to` may be a day later.
export function dataMatchesRange(range, data) {
  if (!data) return false;
  return range.kind === 'preset' ? data.days === range.days : data.from === range.from && data.to <= range.to;
}
