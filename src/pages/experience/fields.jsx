// Form controls shared by the experience editors.
import { Box, Button, Checkbox, Chip, FormControlLabel, MenuItem, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { toast } from 'sonner';
import { clean, LABELS, title, toIso, toLocal } from '@/lib/experience';
import { xp } from './api';

export function Text2({ label, value, onChange, multiline }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
      {['en', 'hi'].map((lang) => (
        <TextField
          key={lang} size="small" multiline={multiline} minRows={multiline ? 3 : undefined}
          label={`${label} (${lang === 'en' ? 'English' : 'Hindi'})`} value={value?.[lang] || ''}
          onChange={(e) => onChange({ en: '', hi: '', ...value, [lang]: e.target.value })}
        />
      ))}
    </Box>
  );
}

export function Color({ label, value, onChange }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
      <Box
        component="input" type="color" aria-label={`Pick ${label}`} value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff'}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        sx={{ width: 40, height: 40, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer' }}
      />
      <TextField size="small" label={label} placeholder="App default" value={value || ''} onChange={(e) => onChange(e.target.value)} />
    </Box>
  );
}

export function Select({ label, value, onChange, options, sx }) {
  return (
    <TextField select size="small" label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 160, ...sx }}>
      {options.map((o) => {
        const [v, l] = Array.isArray(o) ? o : [o, title(o)];
        return <MenuItem key={v} value={v}>{l}</MenuItem>;
      })}
    </TextField>
  );
}

export function Num({ label, value, onChange, min, max }) {
  return (
    <TextField
      size="small" type="number" label={label} value={value ?? ''} inputProps={{ min, max }} sx={{ width: 170 }}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
    />
  );
}

export function When({ label, value, onChange }) {
  return (
    <TextField
      size="small" type="datetime-local" label={`${label} (India time)`} InputLabelProps={{ shrink: true }}
      value={toLocal(value)} onChange={(e) => onChange(toIso(e.target.value))}
    />
  );
}

export function Image({ label, value, onChange, accept = 'image/png,image/jpeg,image/webp' }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      onChange((await xp.upload(file)).url);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
      <TextField size="small" fullWidth label={label} placeholder="https://…" value={value || ''} onChange={(e) => onChange(e.target.value)} />
      <Button component="label" variant="outlined" disabled={busy}>
        {busy ? 'Uploading…' : 'Upload'}
        <input hidden type="file" accept={accept} onChange={pick} />
      </Button>
    </Box>
  );
}

export function ActionField({ value, onChange, registry, pages, surveys = [] }) {
  const type = value?.type || '';
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <Select
        label="When tapped" value={type} onChange={(t) => onChange(t ? { type: t } : undefined)}
        options={[['', 'Nothing'], ['route', 'Open an app screen'], ['page', 'Open a custom page'], ['survey', 'Open a survey'], ['feedback', 'Ask for feedback'], ['url', 'Open a web link'], ['share', 'Share text'], ['copy', 'Copy text'], ['dismiss', 'Close']]}
      />
      {type === 'route' && <Select label="Screen" value={value.target} onChange={(t) => set({ target: t })} options={registry.routes} />}
      {type === 'page' && <Select label="Page" value={value.target} onChange={(t) => set({ target: t })} options={pages.map((p) => [p.key, p.name || p.key])} />}
      {type === 'survey' && <Select label="Survey" value={value.target} onChange={(t) => set({ target: t })} options={surveys.map((p) => [p.key, p.name || p.key])} />}
      {type === 'url' && <TextField size="small" label="https address" value={value.url || ''} onChange={(e) => set({ url: e.target.value })} />}
      {(type === 'share' || type === 'copy') && <TextField size="small" label="Text" value={value.text || ''} onChange={(e) => set({ text: e.target.value })} />}
    </Box>
  );
}

function Checks({ label, options, value = [], onChange }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      {options.map(([v, l]) => (
        <FormControlLabel
          key={v} label={l}
          control={<Checkbox size="small" checked={value.includes(v)} onChange={(e) => onChange(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} />}
        />
      ))}
    </Box>
  );
}

/** Who sees it. Nothing ticked means everyone. */
export function Audience({ value, onChange }) {
  const [estimate, setEstimate] = useState(null);
  const set = (patch) => { setEstimate(null); onChange({ ...value, ...patch }); };
  const count = async () => {
    try {
      const r = await xp.send('POST', '/audience/estimate', { audience: clean(value) || null });
      setEstimate(`${r.approximate ? 'About ' : ''}${r.students} students${r.buildIgnored ? ' (app version not counted)' : ''}`);
    } catch (e) {
      toast.error(e.message);
    }
  };
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <Checks label="Board" options={[['BSEB', 'BSEB'], ['CBSE', 'CBSE']]} value={value?.boards} onChange={(v) => set({ boards: v })} />
      <Checks label="Class" options={[[10, '10'], [12, '12']]} value={value?.classes} onChange={(v) => set({ classes: v })} />
      <Checks label="Plan" options={[['free', 'Free'], ['premium', 'Premium']]} value={value?.plan} onChange={(v) => set({ plan: v })} />
      <Checks label="Language" options={[['en', 'English'], ['hi', 'Hindi']]} value={value?.languages} onChange={(v) => set({ languages: v })} />
      <FormControlLabel label="Testers only" control={<Checkbox size="small" checked={!!value?.testersOnly} onChange={(e) => set({ testersOnly: e.target.checked || undefined })} />} />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <Num label="Share of students %" min={0} max={100} value={value?.rolloutPercent} onChange={(v) => set({ rolloutPercent: v })} />
        <Num label="Lowest app build" min={0} value={value?.minBuild} onChange={(v) => set({ minBuild: v })} />
        <Button onClick={count}>Count students</Button>
        {estimate && <Chip label={estimate} />}
      </Box>
    </Box>
  );
}

export const tabLabel = (id) => LABELS.tabs[id] || id;
