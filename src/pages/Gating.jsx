// src/pages/Gating.jsx
// Free-tier gating controls. The API (routes/gating_admin.js) owns the rules; this only edits the
// platform settings behind them. Changes reach the API within about 20 seconds, no deploy needed.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, Switch, TextField, Typography,
} from '@mui/material';
import { RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { API_BASE_URL, authHeaders } from '@/lib/api';
import { tokens } from '@/theme';

const ENABLED = 'gating.enabled';

const GROUPS = [
  {
    title: 'Who is restricted',
    description: 'Students who signed up from the date below are restricted at once. Existing students get a grace period that starts the moment gating is switched on.',
    keys: ['gating.newUsersFrom', 'gating.graceDays', 'gating.legacyNotice'],
  },
  {
    title: 'Free limits',
    description: 'What a restricted student can still use for free.',
    keys: [
      'gating.freeEvalLifetime', 'gating.freeEvalFullDetail', 'gating.freeAdaptiveSessions',
      'gating.freeFlashcards', 'gating.freeChapterTests', 'gating.highGainTopPercent',
    ],
  },
  {
    title: 'Exam dates',
    description: 'Shown as the countdown on the paywall. Leave empty when unknown.',
    keys: ['gating.examDate.bseb12', 'gating.examDate.bseb10', 'gating.examDate.cbse12', 'gating.examDate.cbse10'],
  },
];

const LABELS = {
  'gating.newUsersFrom': 'New students restricted from',
  'gating.graceDays': 'Grace period for existing students (days)',
  'gating.legacyNotice': 'Show the heads-up banner to existing students',
  'gating.freeEvalLifetime': 'Free evaluations (lifetime)',
  'gating.freeEvalFullDetail': 'Evaluations with full detail',
  'gating.freeAdaptiveSessions': 'Free adaptive sessions',
  'gating.freeFlashcards': 'Free flashcards',
  'gating.freeChapterTests': 'Free chapter tests',
  'gating.highGainTopPercent': 'High-gain chapters (top %)',
  'gating.examDate.bseb12': 'BSEB Class 12 exam',
  'gating.examDate.bseb10': 'BSEB Class 10 exam',
  'gating.examDate.cbse12': 'CBSE Class 12 exam',
  'gating.examDate.cbse10': 'CBSE Class 10 exam',
};

const HINTS = {
  datetime: 'ISO time with an offset, e.g. 2027-01-01T00:00:00+05:30',
  date: 'YYYY-MM-DD',
};

const IST = { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true };
const fmt = (d) => `${d.toLocaleString('en-IN', IST)} IST`;
const same = (a, b) => (a ?? '') === (b ?? '');

export default function Gating() {
  const [settings, setSettings] = useState(null); // key -> { value, default, type, min, max }
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${API_BASE_URL}/admin/gating/settings`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not load gating settings');
      setSettings(data.settings);
      setDraft(Object.fromEntries(Object.entries(data.settings).map(([k, s]) => [k, s.value])));
    } catch (e) {
      setError(e.message || 'Could not load gating settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const changed = useMemo(() => {
    if (!settings) return {};
    const out = {};
    for (const [k, s] of Object.entries(settings)) if (!same(draft[k], s.value)) out[k] = draft[k];
    return out;
  }, [settings, draft]);
  const changedCount = Object.keys(changed).length;
  const turningOn = ENABLED in changed && changed[ENABLED] === true;

  const save = async () => {
    setConfirm(false);
    try {
      setSaving(true);
      const body = { ...changed };
      for (const [k, s] of Object.entries(settings)) {
        if (k in body && s.type === 'number') body[k] = Number(body[k]);
        if (k in body && s.type === 'date' && body[k] === '') body[k] = null;
      }
      const res = await fetch(`${API_BASE_URL}/admin/gating/settings`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save');
      setSettings(data.settings);
      setDraft(Object.fromEntries(Object.entries(data.settings).map(([k, s]) => [k, s.value])));
      toast.success('Saved. The API picks it up within about 20 seconds.');
    } catch (e) {
      toast.error(e.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const onSave = () => (turningOn ? setConfirm(true) : save());

  if (loading && !settings) {
    return <Box sx={{ p: 6, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
  }
  if (error && !settings) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" action={<Button onClick={load}>Retry</Button>}>{error}</Alert>
      </Box>
    );
  }

  const enabled = draft[ENABLED] === true;
  const savedOn = settings[ENABLED]?.value === true;
  const enabledAt = settings['gating.enabledAt']?.value ? new Date(settings['gating.enabledAt'].value) : null;
  const graceDays = Number(draft['gating.graceDays']) || 0;
  const graceEnds = enabledAt ? new Date(enabledAt.getTime() + Number(settings['gating.graceDays']?.value || 0) * 864e5) : null;
  const field = (key) => {
    const s = settings[key];
    if (!s) return null;
    const label = LABELS[key] || key;
    if (s.type === 'boolean') {
      return (
        <Box key={key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1 }}>
          <Typography variant="body2">{label}</Typography>
          <Switch checked={draft[key] === true} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.checked }))} />
        </Box>
      );
    }
    const isNumber = s.type === 'number';
    return (
      <TextField
        key={key}
        size="small"
        fullWidth
        label={label}
        type={isNumber ? 'number' : s.type === 'date' ? 'date' : 'text'}
        value={draft[key] ?? ''}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: isNumber ? { min: s.min, max: s.max } : undefined,
        }}
        helperText={
          isNumber ? `Default ${s.default}${s.min != null ? ` · ${s.min} to ${s.max}` : ''}` : HINTS[s.type]
        }
      />
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 880, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <Typography variant="h5">Free-tier gating</Typography>
          <Typography variant="body2" color="text.secondary">
            Limits free students and points them to Premium. Admins, institute students and anyone with active Premium are never restricted.
          </Typography>
        </Box>
        <Button startIcon={<RefreshCw size={16} />} onClick={load} disabled={loading || saving}>Refresh</Button>
      </Box>

      <Panel>
        <PanelHeader
          title="Gating switch"
          description="The master switch. While it is off, nobody is restricted, whatever the dates say."
          action={<Chip label={enabled ? 'On' : 'Off'} sx={{ bgcolor: enabled ? tokens.greenTint : tokens.inkTint, color: enabled ? tokens.green : tokens.ink }} />}
        />
        <Box sx={{ px: 3, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="body2">Enable free-tier restrictions</Typography>
          <Switch checked={enabled} onChange={(e) => setDraft((d) => ({ ...d, [ENABLED]: e.target.checked }))} />
        </Box>
        {savedOn && enabledAt && (
          <Alert severity="info" sx={{ mx: 3, mb: 2 }}>
            Switched on {fmt(enabledAt)}. Existing students are restricted from {fmt(graceEnds)}.
          </Alert>
        )}
      </Panel>

      {GROUPS.map((g) => (
        <Panel key={g.title}>
          <PanelHeader title={g.title} description={g.description} />
          <Box sx={{ px: 3, py: 2, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            {g.keys.map(field)}
          </Box>
        </Panel>
      ))}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, position: 'sticky', bottom: 16 }}>
        <Button disabled={!changedCount || saving} onClick={() => setDraft(Object.fromEntries(Object.entries(settings).map(([k, s]) => [k, s.value])))}>
          Discard
        </Button>
        <Button variant="contained" startIcon={<Save size={16} />} disabled={!changedCount || saving} onClick={onSave}>
          {saving ? 'Saving…' : changedCount ? `Save ${changedCount} change${changedCount > 1 ? 's' : ''}` : 'No changes'}
        </Button>
      </Box>

      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Turn restrictions on?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Students who signed up from {draft['gating.newUsersFrom']} will be limited to the free quotas straight away.
            Existing students get {graceDays} days from now ({fmt(new Date(Date.now() + graceDays * 864e5))}) before the limits apply.
            Premium, admin and institute students are not affected. Switching it off and on again restarts the grace period.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant="contained" color="warning" onClick={save}>Turn on</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
