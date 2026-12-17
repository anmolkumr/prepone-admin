// Turns what the Insights tabs show into CSV files. Each builder returns [{ id, label, filename, rows }]
// where rows[0] is the heading row. Numbers stay numbers (no thousands separators, no ₹) so spreadsheets can sum them.
//
// node --test src/pages/insights/exporters.test.js
import { CREDIT_LABELS, LENS_LABELS, METHOD_LABELS } from './labels.js';

const blank = (v) => (v === null || v === undefined ? '' : v);
const file = (name, stamp) => `prepone-insights-${name}_${stamp}.csv`;
const dataset = (id, label, stamp, rows) => ({ id, label, filename: file(id, stamp), rows });

// Overview: the whole dashboard in one file. Sections are stacked with a title row and a blank row between them;
// "Now" sections are snapshots, "Period" sections cover the chosen range.
export function overviewDatasets({ analytics, learning, growth, revenue, credits, evaluator, referrals }) {
  const stamp = `${growth.from}_to_${growth.to}`;
  const o = analytics.overview;
  const g = growth.totals;
  const r = revenue.totals;
  const c = credits.totals;
  const e = evaluator.totals;
  const f = referrals.totals;
  const m = analytics.mockTests;
  const a = analytics.adaptivePractice;
  const section = (title, header, rows) => [[title], header, ...rows, []];
  const metrics = (title, rows) => section(title, ['Metric', 'Value'], rows);

  const byDate = (series, key) => new Map(series.map((row) => [row.date, row[key]]));
  const subs = byDate(revenue.newSubscriptions.series, 'count');
  const earned = byDate(credits.series, 'earned');
  const spent = byDate(credits.series, 'spent');
  const done = byDate(evaluator.series, 'completed');
  const failed = byDate(evaluator.series, 'failed');

  const rows = [
    ['PrepOne business insights, full report'],
    ['From', growth.from], ['To', growth.to], ['Days', growth.days],
    [],
    ...section('Day by day (period)',
      ['Date', 'New students', 'Students who practised', 'New subscriptions', 'Credits earned', 'Credits spent', 'Evaluations completed', 'Evaluations failed'],
      growth.series.map((row) => [row.date, row.signups, row.practising, subs.get(row.date) ?? 0, earned.get(row.date) ?? 0, spent.get(row.date) ?? 0, done.get(row.date) ?? 0, failed.get(row.date) ?? 0])),
    ...metrics('Students (period)', [
      ['New students', g.signups], ['New students in the period before', g.previousSignups], ['Change vs the period before (%)', blank(g.signupsChangePct)],
      ['Students who practised', g.practisingStudents], ['Students who practised (% of all students)', g.practisingShare],
    ]),
    ...metrics('Students (now)', [
      ['All students', o.totalStudents], ['Active in the last 7 days', o.activeLast7Days], ['Active in the last 7 days (% of students)', o.engagementRate7d],
      ['Active in the last 30 days', o.activeLast30Days], ['Took a mock test', m.studentsAttempted], ['Used adaptive practice', a.studentsUsed], ['Subscribed or premium', o.premiumUsers],
    ]),
    ...metrics('Subscriptions and revenue (now)', [
      ['Paying subscribers', r.payingSubscribers], ['Paying subscribers (% of all students)', r.conversionPct], ['Estimated revenue per month (INR, list prices)', r.estMonthlyRevenue],
      ['In the grace period', r.inGrace], ['On hold (failed payment)', r.onHold], ['Cancelled, still have access', r.cancelledWithAccess], ['Expiring within 7 days without auto-renew', r.expiringIn7d],
      ['Free access from referrals', r.freeAccess.referral], ['Free access from institutes', r.freeAccess.institute], ['Free access granted by an admin', r.freeAccess.admin],
    ]),
    ...section('Subscribers by plan (now)',
      ['Plan', 'List price (INR)', 'Paying', 'In grace', 'On hold', 'Cancelled, still active', 'Estimated revenue per month (INR)'],
      revenue.plans.map((p) => [p.label, blank(p.price), p.paying, p.grace, p.onHold, p.cancelledWithAccess, p.estMonthlyRevenue])),
    ...metrics('New subscriptions (period)', [['New subscriptions', revenue.newSubscriptions.total]]),
    ...metrics('Learning results (all time)', [
      ['Mock tests taken', m.totalTestsTaken], ['Average mock test accuracy (%)', m.avgAccuracy], ['Average time per mock test (minutes)', m.avgTimeTakenMinutes],
      ['Practice questions answered', a.totalQuestionsAnswered], ['Practice answers correct (%)', a.overallCorrectRate],
      [`Students averaging under ${learning.struggling.threshold}%`, learning.struggling.count], [`Students averaging under ${learning.struggling.threshold}% (% of students counted)`, learning.struggling.share],
      [`Students averaging ${learning.strong.threshold}% or more`, learning.strong.count], [`Students averaging ${learning.strong.threshold}% or more (% of students counted)`, learning.strong.share],
      [`Students counted (${learning.minTests}+ mock tests)`, learning.studentsWithEnoughTests],
    ]),
    ...section('Chapters students struggle with (all time)', ['Chapter', 'Times shown as a weak topic'],
      (analytics.insights?.topWeakChapters || []).map((ch) => [ch.chapterName || 'Unnamed chapter', ch.weakCount])),
    ...metrics('Credits (period)', [['Credits earned', c.earned], ['Credits spent', c.spent], ['Rewarded ads watched', c.adsWatched], ['Evaluations paid for with credits', c.evaluationsPaidFor]]),
    ...section('Credits by type (period)', ['Credit type', 'Description', 'Entries', 'Credits (spent is negative)'],
      credits.byType.map((t) => [t.type, CREDIT_LABELS[t.type] || t.type, t.entries, t.credits])),
    ...metrics('AI answer evaluation (period)', [
      ['Evaluations', e.evaluations], ['Completed', e.completed], ['Failed', e.failed], ['Pending', e.pending], ['Failure rate (%)', e.failureRatePct],
      ['Marks changed by a teacher', e.overridden], ['Marks changed by a teacher (%)', e.overrideRatePct], ['Flagged unfair by students', e.flaggedUnfair],
      ['Flagged unfair by students (%)', e.flaggedUnfairPct], ['Average time to finish (seconds)', e.avgTurnaroundSec],
    ]),
    ...metrics('Referrals (period)', [
      ['Completed', f.completed], ['Pending', f.pending], ['Revoked', f.revoked], ['New students', f.newSignups], ['Completed (% of new students)', f.shareOfSignupsPct],
      ['Credits given as rewards', f.creditsGranted], ['Premium days given as rewards', f.premiumDaysGranted],
    ]),
    ...section('Completed referrals by method (period)', ['Method', 'Referrals'], referrals.byMethod.map((x) => [METHOD_LABELS[x.method] || x.method, x.n])),
  ];
  rows.pop(); // no trailing blank row
  return [dataset('full-report', 'Full report', stamp, rows)];
}

// Question quality: the questions each lens flagged (the API returns the top few per lens) and the common mistakes.
export function qualityDatasets(data) {
  const stamp = `${data.from}_to_${data.to}`;
  const flagged = [['What was flagged', 'Question', 'Chapter', 'Marked difficulty', 'Answers', 'Correct (%)', 'Left blank (%)', 'Average time (seconds)', 'Most chosen wrong option', 'Share choosing it (%)', 'Question id']];
  for (const [lens, rows] of Object.entries(data.lenses)) {
    for (const q of rows) {
      flagged.push([
        LENS_LABELS[lens] || lens, q.text, blank(q.chapterName), blank(q.difficulty), q.attempts, q.correctPct, q.skippedPct, q.avgTimeSec,
        q.dominantWrong ? q.dominantWrong.label : '', q.dominantWrong ? q.dominantWrong.sharePct : '', q.questionId,
      ]);
    }
  }
  const mistakes = [
    ['Misconception', 'Type', 'Wrong answers', 'Chapters'],
    ...data.mistakes.map((m) => [m.tag, blank(m.category), m.count, m.chapters.join('; ')]),
  ];
  const byType = [['Type of mistake', 'Wrong answers'], ...data.byCategory.map((c) => [c.category, c.count])];
  return [
    dataset('flagged-questions', 'Questions to fix', stamp, flagged),
    dataset('common-mistakes', 'Common mistakes', stamp, mistakes),
    dataset('mistakes-by-type', 'Mistakes by type', stamp, byType),
  ];
}

// Retention: one row per cohort and week (long format, so a spreadsheet can pivot it). Not tied to the range picker.
export function retentionDatasets(data) {
  const stamp = String(data.generatedAt || '').slice(0, 10) || 'latest';
  const cohorts = [['Joined in the week of', 'Students in cohort', 'Weeks after joining', 'Active students', 'Active (%)', 'Week still in progress']];
  for (const cohort of data.cohorts) {
    cohort.cells.forEach((cell, week) => {
      if (cell) cohorts.push([cohort.weekStart, cohort.size, week, cell.active, cohort.size ? cell.pct : '', cell.partial ? 'yes' : 'no']);
    });
  }
  const summary = [
    ['Measure', 'Active (%)', 'Cohorts counted', 'Change vs earlier cohorts (points)'],
    ...[['activation', 'Active in their signup week'], ['week1', 'Back the next week'], ['week4', 'Still active after 4 weeks']].map(([key, label]) => {
      const s = data.summary[key];
      return [label, s.cohorts ? s.pct : '', s.cohorts, blank(s.deltaPts)];
    }),
  ];
  return [
    dataset('retention-cohorts', 'Cohorts by week', stamp, cohorts),
    dataset('retention-summary', 'Summary', stamp, summary),
  ];
}
