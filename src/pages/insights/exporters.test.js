// node --test src/pages/insights/exporters.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewDatasets, qualityDatasets, retentionDatasets } from './exporters.js';

const range = { days: 2, from: '2026-10-01', to: '2026-10-02' };
const overview = {
  learning: { studentsWithEnoughTests: 100, minTests: 2, struggling: { threshold: 40, count: 20, share: 20 }, strong: { threshold: 75, count: 30, share: 30 } },
  analytics: {
    overview: { totalStudents: 1200, activeLast7Days: 300, engagementRate7d: 25, activeLast30Days: 700, premiumUsers: 90 },
    mockTests: { studentsAttempted: 400, totalTestsTaken: 2100, avgAccuracy: 61.2, avgTimeTakenMinutes: 32 }, adaptivePractice: { studentsUsed: 250, totalQuestionsAnswered: 9000, overallCorrectRate: 58 },
    insights: { topWeakChapters: [{ chapterId: 'c1', chapterName: 'Quadratic Equations', weakCount: 40 }] },
  },
  growth: { ...range, totals: { signups: 5, previousSignups: 0, signupsChangePct: null, practisingStudents: 40, practisingShare: 3.3 }, series: [{ date: '2026-10-01', signups: 2, practising: 10 }, { date: '2026-10-02', signups: 3, practising: 12 }] },
  revenue: {
    ...range,
    totals: { payingSubscribers: 10, conversionPct: 0.8, estMonthlyRevenue: 1990, inGrace: 1, onHold: 2, cancelledWithAccess: 1, expiringIn7d: 3, freeAccess: { referral: 4, institute: 5, admin: 6 } },
    plans: [{ label: 'Monthly', price: 199, paying: 10, grace: 1, onHold: 2, cancelledWithAccess: 1, estMonthlyRevenue: 1990 }, { label: 'Other plans', price: null, paying: 0, grace: 0, onHold: 0, cancelledWithAccess: 0, estMonthlyRevenue: 0 }],
    newSubscriptions: { total: 1, series: [{ date: '2026-10-01', count: 0 }, { date: '2026-10-02', count: 1 }] },
  },
  credits: { ...range, totals: { earned: 9, spent: 3, adsWatched: 2, evaluationsPaidFor: 1 }, byType: [{ type: 'rewarded_ad', entries: 3, credits: 9 }, { type: 'mystery', entries: 1, credits: -3 }], series: [{ date: '2026-10-01', earned: 9, spent: 0 }, { date: '2026-10-02', earned: 0, spent: 3 }] },
  evaluator: { ...range, totals: { evaluations: 6, completed: 4, failed: 1, pending: 1, failureRatePct: 20, overridden: 1, overrideRatePct: 25, flaggedUnfair: 0, flaggedUnfairPct: 0, avgTurnaroundSec: 20 }, series: [{ date: '2026-10-01', completed: 4, failed: 0 }, { date: '2026-10-02', completed: 0, failed: 1 }] },
  referrals: { ...range, totals: { completed: 2, pending: 1, revoked: 1, newSignups: 5, shareOfSignupsPct: 40, creditsGranted: 40, premiumDaysGranted: 56 }, byMethod: [{ method: 'register', n: 2 }] },
};

test('overview: one full-report file named for the period', () => {
  const sets = overviewDatasets(overview);
  assert.deepEqual(sets.map((s) => s.filename), ['prepone-insights-full-report_2026-10-01_to_2026-10-02.csv']);
});

test('overview full report: every dashboard section is present, day rows are joined, nothing is undefined', () => {
  const { rows } = overviewDatasets(overview)[0];
  const titles = rows.filter((r) => r.length === 1).map((r) => r[0]);
  for (const t of ['Day by day (period)', 'Students (now)', 'Subscribers by plan (now)', 'Learning results (all time)', 'Chapters students struggle with (all time)',
    'Credits by type (period)', 'AI answer evaluation (period)', 'Referrals (period)', 'Completed referrals by method (period)']) assert.ok(titles.includes(t), t);
  const at = rows.findIndex((r) => r[0] === 'Date');
  assert.deepEqual(rows[at + 1], ['2026-10-01', 2, 10, 0, 9, 0, 4, 0]);
  assert.deepEqual(rows[at + 2], ['2026-10-02', 3, 12, 1, 0, 3, 0, 1]);
  assert.deepEqual(rows[at + 3], [], 'blank row ends the section');
  assert.ok(rows.some((r) => r[0] === 'Rewarded ads watched' && r[1] === 2));
  assert.ok(rows.some((r) => r[0] === 'Mystery' || r[0] === 'mystery'));
  assert.ok(rows.some((r) => r[0] === 'Quadratic Equations' && r[1] === 40));
  assert.ok(rows.some((r) => r[0] === 'Entered a code at signup' && r[1] === 2));
  assert.notEqual(rows.at(-1).length, 0, 'no trailing blank row');
  assert.ok(!JSON.stringify(rows).includes('undefined'));
});

const quality = {
  ...range,
  lenses: {
    keyMayBeWrong: [{ questionId: 'q1', text: 'Solve $x^2=4$', chapterName: 'Algebra', difficulty: 'easy', attempts: 30, correctPct: 10, skippedPct: 0, avgTimeSec: 45, dominantWrong: { label: 'C', sharePct: 70 } }],
    oftenSkipped: [{ questionId: 'q2', text: 'क्या?', chapterName: null, difficulty: 'hard', attempts: 25, correctPct: 50, skippedPct: 20, avgTimeSec: 12, dominantWrong: null }],
  },
  mistakes: [{ tag: 'sign error', category: 'careless', count: 9, chapters: ['Algebra', 'Trig'] }],
  byCategory: [{ category: 'careless', count: 9 }],
};

test('quality: one row per flagged question with the lens named, blanks for missing parts', () => {
  const sets = qualityDatasets(quality);
  const rows = sets[0].rows;
  assert.equal(sets[0].filename, 'prepone-insights-flagged-questions_2026-10-01_to_2026-10-02.csv');
  assert.ok(rows.every((r) => r.length === rows[0].length));
  assert.deepEqual(rows[1].slice(0, 2), ['Answer key may be wrong', 'Solve $x^2=4$']);
  assert.deepEqual(rows[1].slice(8, 11), ['C', 70, 'q1']);
  assert.deepEqual(rows[2].slice(0, 4), ['Often skipped', 'क्या?', '', 'hard']);
  assert.deepEqual(rows[2].slice(8, 10), ['', '']);
  assert.deepEqual(sets[1].rows[1], ['sign error', 'careless', 9, 'Algebra; Trig']);
  assert.deepEqual(sets[2].rows, [['Type of mistake', 'Wrong answers'], ['careless', 9]]);
});

test('retention: long format skips future cells and flags the week in progress', () => {
  const sets = retentionDatasets({
    generatedAt: '2026-11-02T08:00:00.000Z',
    cohorts: [
      { weekStart: '2026-10-19', size: 10, cells: [{ active: 5, pct: 50, partial: false }, { active: 3, pct: 30, partial: true }, null] },
      { weekStart: '2026-10-26', size: 0, cells: [{ active: 0, pct: 0, partial: true }, null, null] },
    ],
    summary: { activation: { cohorts: 1, pct: 50, deltaPts: null }, week1: { cohorts: 0, pct: 0, deltaPts: null }, week4: { cohorts: 0, pct: 0, deltaPts: null } },
  });
  assert.equal(sets[0].filename, 'prepone-insights-retention-cohorts_2026-11-02.csv');
  assert.deepEqual(sets[0].rows.slice(1), [
    ['2026-10-19', 10, 0, 5, 50, 'no'],
    ['2026-10-19', 10, 1, 3, 30, 'yes'],
    ['2026-10-26', 0, 0, 0, '', 'yes'],
  ]);
  assert.deepEqual(sets[1].rows.slice(1), [['Active in their signup week', 50, 1, ''], ['Back the next week', '', 0, ''], ['Still active after 4 weeks', '', 0, '']]);
});
