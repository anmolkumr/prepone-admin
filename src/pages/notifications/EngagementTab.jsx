import { useState } from 'react';
import { Alert, Box, Chip, Table, TableBody, TableCell, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip as ChartTooltipHost, XAxis, YAxis } from 'recharts';
import { Panel, PanelHeader } from '@/components/Panel';
import { getJson, useResource } from '@/lib/useResource';
import { tokens } from '@/theme';
import { ACCENT, BarList, Body, CONTEXT, Facts, Stat, axisProps, compact, fmt, fmtDay, stat, tickGap } from '../insights/shared';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
];

const SPEED_LABELS = [
  ['m5', 'Within 5 minutes'],
  ['h1', 'Within an hour'],
  ['h6', 'Within 6 hours'],
  ['d1', 'Within a day'],
  ['later', 'After a day'],
];

const SKIP_LABELS = {
  dedup: 'Already sent the same push recently',
  quiet_hours: 'Student’s quiet hours (night)',
  nudge_cap: 'Student already had 3 nudges today',
  daily_cap: 'Student already had 5 pushes today',
  no_token: 'No device registered',
  user_opted_out: 'Student turned this category off',
};

const PREF_LABELS = {
  srs: 'Revision reminders',
  streak: 'Streak alerts',
  result: 'Test results',
  rank: 'Rank alerts',
  adaptive: 'Bulbul / adaptive',
  schedule: 'Study schedule',
  reengagement: 'Comeback nudges',
  referral: 'Referrals',
  billing: 'Billing',
};

const pct = (v) => (v == null ? '–' : `${v}%`);

/** "+3.2 pts vs the 7 days before", or a hint when there is nothing to compare with. */
function deltaNote(now, before, days) {
  if (now == null || before == null) return `No push history from the ${days} days before`;
  const d = Math.round((now - before) * 10) / 10;
  if (d === 0) return `Same as the ${days} days before`;
  return `${d > 0 ? '+' : ''}${d} points vs the ${days} days before`;
}

const kpis = (days) => [
  stat('Pushes sent', (d) => ({ value: fmt(d.totals.sent), note: `${fmt(d.previous.sent)} in the ${days} days before` })),
  stat('Opened', (d) => ({
    value: d.totals.sent ? pct(d.totals.openRate) : '–',
    note: d.totals.sent ? `${fmt(d.totals.opened)} taps · ${deltaNote(d.totals.openRate, d.previous.openRate, days)}` : 'Nothing sent in this range',
  })),
  stat('Opened within an hour', (d) => {
    const quick = (d.speed.m5 || 0) + (d.speed.h1 || 0);
    return {
      value: d.totals.opened ? pct(Math.round((quick / d.totals.opened) * 100)) : '–',
      note: d.totals.opened ? `${fmt(quick)} of ${fmt(d.totals.opened)} opens` : 'No opens recorded yet',
    };
  }),
  stat('Practised within a day', (d) => ({
    value: d.totals.evaluated ? pct(d.totals.studyRate) : '–',
    note: d.totals.evaluated
      ? `${fmt(d.totals.studied)} of ${fmt(d.totals.evaluated)} pushes · ${deltaNote(d.totals.studyRate, d.previous.studyRate, days)}`
      : 'Pushes are checked 24 hours after they go out',
  })),
  stat('Reached the phone', (d) => ({
    value: pct(d.totals.deliveryRate),
    note: `${fmt(d.totals.failed)} failed · ${fmt(d.totals.skipped)} held back`,
  })),
];

function Kpis({ resource, days }) {
  const picks = kpis(days);
  return (
    <Box sx={{ display: 'grid', gap: '1px', bgcolor: tokens.rule, border: `1px solid ${tokens.rule}`, borderRadius: '6px', overflow: 'hidden', mb: 2.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' } }}>
      {picks.map((pick) => <Stat key={pick.label} resource={resource} pick={pick} />)}
    </Box>
  );
}

function DailyPanel({ resource, onRetry }) {
  return (
    <Panel sx={{ mb: 2.5 }}>
      <PanelHeader title="Sent and opened, day by day" description="Each push is counted on the day it was sent. Today keeps growing for about a day as students open it." />
      <Body resource={resource} onRetry={onRetry} height={260}>
        {(d) => (
          <Box sx={{ p: 2 }}>
            <Box role="img" aria-label="Bar chart of pushes sent and opened per day." sx={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.daily} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={tokens.rule} />
                  <XAxis dataKey="day" tickFormatter={fmtDay} interval={tickGap(d.daily.length)} {...axisProps} />
                  <YAxis allowDecimals={false} tickFormatter={compact} width={44} {...axisProps} axisLine={false} />
                  <ChartTooltipHost
                    labelFormatter={fmtDay}
                    formatter={(value, name, item) => (name === 'Opened' && item.payload.openRate != null ? [`${fmt(value)} (${item.payload.openRate}%)`, name] : [fmt(value), name])}
                  />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="sent" name="Sent" fill={CONTEXT} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="opened" name="Opened" fill={ACCENT} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Box>
        )}
      </Body>
    </Panel>
  );
}

function TypesPanel({ resource, onRetry }) {
  return (
    <Panel sx={{ mb: 2.5 }}>
      <PanelHeader title="Which pushes work" description="Open rate per kind of push, most-sent first. “Low” means well under the average for pushes sent at least 50 times." />
      <Body resource={resource} onRetry={onRetry} height={200}>
        {(d) => {
          if (!d.byType.length) return <Typography variant="body2" color="text.secondary" sx={{ p: 3 }}>No pushes were sent in this range.</Typography>;
          const avg = d.totals.openRate ?? 0;
          return (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 800 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Push</TableCell>
                    <TableCell align="right">Sent</TableCell>
                    <TableCell align="right">Opened</TableCell>
                    <TableCell sx={{ minWidth: 200 }}>Open rate</TableCell>
                    <TableCell align="right">Practised in 24h</TableCell>
                    <TableCell align="right">Subscribed in 7d</TableCell>
                    <TableCell align="right">Failed</TableCell>
                    <TableCell align="right">Held back</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {d.byType.map((t) => {
                    const low = t.sent >= 50 && t.openRate != null && t.openRate < avg * 0.5;
                    return (
                      <TableRow key={t.type} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{t.label}</Typography>
                          {t.kind === 'broadcast' && <Typography variant="caption" color="text.secondary">Sent from the Compose tab</Typography>}
                        </TableCell>
                        <TableCell align="right">{fmt(t.sent)}</TableCell>
                        <TableCell align="right">{fmt(t.opened)}</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ flex: 1, height: 8, bgcolor: tokens.rule, borderRadius: '4px', overflow: 'hidden' }}>
                              <Box sx={{ height: '100%', width: `${Math.min(t.openRate || 0, 100)}%`, bgcolor: low ? tokens.amber : ACCENT }} />
                            </Box>
                            <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 44, textAlign: 'right' }}>{pct(t.openRate)}</Typography>
                            {low && <Chip size="small" label="Low" sx={{ fontWeight: 600, fontSize: 11, color: tokens.amber, bgcolor: tokens.amberTint }} />}
                          </Box>
                        </TableCell>
                        <TableCell align="right">{t.evaluated ? pct(t.studyRate) : '–'}</TableCell>
                        <TableCell align="right">
                          {t.convEvaluated || t.holdEvaluated ? (
                            <>
                              {t.convEvaluated ? pct(t.convRate) : '–'}
                              {t.holdEvaluated ? (
                                <Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                  {pct(t.holdRate)} not sent
                                </Typography>
                              ) : null}
                            </>
                          ) : '–'}
                        </TableCell>
                        <TableCell align="right" sx={{ color: t.failed ? tokens.red : 'text.secondary' }}>{fmt(t.failed)}</TableCell>
                        <TableCell align="right" sx={{ color: 'text.secondary' }}>{fmt(t.skipped)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
          );
        }}
      </Body>
    </Panel>
  );
}

function OutcomePanel({ resource, onRetry }) {
  return (
    <Panel sx={{ mb: 2.5 }}>
      <PanelHeader
        title="Did they practise afterwards?"
        description="24 hours after each push, we check whether that student finished any practice (mock test, ABHYAS+, AI evaluation, flashcards, live quiz or daily plan). A week after a Premium push, we check whether they subscribed. This shows what followed the push, not that the push caused it; the students held back from Premium pushes (set in Premium offer) are what to compare with."
      />
      <Body resource={resource} onRetry={onRetry} height={120}>
        {(d) => {
          const t = d.totals;
          if (!t.evaluated && !t.convEvaluated) return <Typography variant="body2" color="text.secondary" sx={{ p: 3 }}>No push in this range is 24 hours old yet.</Typography>;
          const gap = t.studyRateOpened != null && t.studyRateNotOpened != null ? Math.round((t.studyRateOpened - t.studyRateNotOpened) * 10) / 10 : null;
          const subGap = t.convRate != null && t.holdRate != null ? Math.round((t.convRate - t.holdRate) * 10) / 10 : null;
          return (
            <Facts
              rows={[
                ['Practised within 24 hours of any push', `${pct(t.studyRate)} (${fmt(t.studied)} of ${fmt(t.evaluated)})`],
                ['… when the student opened the push', pct(t.studyRateOpened)],
                ['… when they did not open it', pct(t.studyRateNotOpened)],
                ...(gap != null ? [['Difference', `${gap > 0 ? '+' : ''}${gap} points`]] : []),
                ...(t.convEvaluated ? [['Subscribed within 7 days of a Premium push', `${pct(t.convRate)} (${fmt(t.converted)} of ${fmt(t.convEvaluated)})`]] : []),
                ...(t.holdEvaluated ? [['… students held back from the push', `${pct(t.holdRate)} (${fmt(t.holdConverted)} of ${fmt(t.holdEvaluated)})`]] : []),
                ...(subGap != null ? [['What the push added', `${subGap > 0 ? '+' : ''}${subGap} points`]] : []),
              ]}
            />
          );
        }}
      </Body>
    </Panel>
  );
}

function HourPanel({ resource, onRetry }) {
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelHeader title="Best time to send" description="Open rate by the hour the push was sent (IST). Hours with fewer than 20 pushes are left out." />
      <Body resource={resource} onRetry={onRetry} height={240}>
        {(d) => {
          const rows = d.hourly.map((h) => ({ ...h, label: `${h.hour % 12 || 12}${h.hour < 12 ? 'a' : 'p'}`, rate: h.sent >= 20 ? h.openRate : null }));
          if (!rows.some((r) => r.rate != null)) return <Typography variant="body2" color="text.secondary" sx={{ p: 3 }}>Not enough opens yet to compare hours.</Typography>;
          return (
            <Box sx={{ p: 2 }}>
              <Box role="img" aria-label="Bar chart of open rate by hour of sending." sx={{ height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={tokens.rule} />
                    <XAxis dataKey="label" interval={1} {...axisProps} />
                    <YAxis tickFormatter={(v) => `${v}%`} width={44} {...axisProps} axisLine={false} />
                    <ChartTooltipHost formatter={(v, _n, item) => [`${v}% of ${fmt(item.payload.sent)} sent`, 'Opened']} />
                    <Bar dataKey="rate" fill={ACCENT} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          );
        }}
      </Body>
    </Panel>
  );
}

function SpeedPanel({ resource, onRetry }) {
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelHeader title="How fast they open" description="Time between the push and the first tap." />
      <Body resource={resource} onRetry={onRetry} height={240}>
        {(d) => (
          <BarList
            rows={SPEED_LABELS.map(([id, label]) => ({ id, label, value: d.speed[id] || 0 }))}
            emptyText="No opens recorded yet."
          />
        )}
      </Body>
    </Panel>
  );
}

function HeldBackPanel({ resource, onRetry }) {
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelHeader title="Why pushes were not sent" description="Pushes that were held back on purpose in this range." />
      <Body resource={resource} onRetry={onRetry} height={200}>
        {(d) => (
          <BarList
            rows={Object.entries(d.skipReasons)
              .map(([id, value]) => ({ id, label: SKIP_LABELS[id] || id.replace(/_/g, ' '), value }))
              .sort((a, b) => b.value - a.value)}
            emptyText="Nothing was held back."
          />
        )}
      </Body>
    </Panel>
  );
}

function ReachPanel({ resource, onRetry }) {
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelHeader title="Who we can reach" description="Students who can get a push at all, and who switched things off." />
      <Body resource={resource} onRetry={onRetry} height={200}>
        {(d) => {
          const r = d.reach;
          const optedOut = Object.entries(r.optedOut || {}).sort((a, b) => b[1] - a[1]);
          return (
            <>
              <Facts
                rows={[
                  ['Students', fmt(r.students)],
                  ['Can get a push', `${fmt(r.reachable)} (${r.students ? Math.round((r.reachable / r.students) * 100) : 0}%)`],
                  ['No device registered', fmt(r.unreachable)],
                  ['Device stopped working, last 30 days', fmt(r.tokenLost30d), r.tokenLost30d ? 'bad' : undefined],
                  ['Notifications off in phone settings', r.appsReporting ? fmt(r.permission?.denied || 0) : 'Not reported yet', r.permission?.denied ? 'bad' : undefined],
                  ['On the app version that reports taps', `${fmt(r.appsReportingOpens)} of ${fmt(r.students)}`],
                ]}
              />
              {optedOut.length > 0 && (
                <Box sx={{ px: 2, pb: 2 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>Students who turned a category off</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                    {optedOut.map(([key, n]) => <Chip key={key} size="small" label={`${PREF_LABELS[key] || key}: ${fmt(n)}`} />)}
                  </Box>
                </Box>
              )}
            </>
          );
        }}
      </Body>
    </Panel>
  );
}

export default function EngagementTab() {
  const [days, setDays] = useState(7);
  const [resource, reload] = useResource((signal) => getJson(`/notifications/admin/engagement?days=${days}`, signal), [days]);
  const d = resource.data;
  const noOpensYet = d && d.totals.sent > 0 && d.totals.opened === 0;

  return (
    <Box sx={{ pt: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, mb: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 640 }}>
          How students react to what we send: how many open it, how fast, and which pushes they ignore. Opens are reported by the student app, so they count students on the updated app only.
        </Typography>
        <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => v && setDays(v)} aria-label="Date range">
          {RANGES.map((r) => <ToggleButton key={r.days} value={r.days} sx={{ textTransform: 'none', px: 1.75 }}>{r.label}</ToggleButton>)}
        </ToggleButtonGroup>
      </Box>

      {noOpensYet && (
        <Alert severity="info" sx={{ mb: 2 }}>
          No opens recorded yet. Sent counts are live; opens start appearing once students are on the app version that reports taps.
        </Alert>
      )}

      <Kpis resource={resource} days={days} />
      <DailyPanel resource={resource} onRetry={reload} />
      <TypesPanel resource={resource} onRetry={reload} />
      <OutcomePanel resource={resource} onRetry={reload} />

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, mb: 2.5 }}>
        <HourPanel resource={resource} onRetry={reload} />
        <SpeedPanel resource={resource} onRetry={reload} />
      </Box>
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
        <HeldBackPanel resource={resource} onRetry={reload} />
        <ReachPanel resource={resource} onRetry={reload} />
      </Box>
    </Box>
  );
}
