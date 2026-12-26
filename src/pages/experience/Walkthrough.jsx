// Steps that point at parts of the app.
import { Box, Button, IconButton, Typography } from '@mui/material';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { anchorLabel, LABELS } from '@/lib/experience';
import { tokens } from '@/theme';
import { Select, Text2 } from './fields';

// What can be on screen on each tab: Home has its blocks and top buttons; every tab has the bottom bar.
const onTab = (anchors, tab) => anchors.filter((a) => a.startsWith('tab_') || (tab === 'home' && (a.startsWith('home.') || a.startsWith('btn_'))));

export default function Walkthrough({ body, set, anchors, tabs }) {
  const steps = body.steps || [];
  const change = (i, patch) => set({ steps: steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const shift = (i, by) => { const next = [...steps]; const [s] = next.splice(i, 1); next.splice(i + by, 0, s); set({ steps: next }); };
  const options = onTab(anchors, body.placement).map((a) => [a, anchorLabel(a)]);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Select
        label="Shown when the student opens" value={body.placement} sx={{ maxWidth: 320 }} options={tabs.map((t) => [t, LABELS.tabs[t]])}
        onChange={(placement) => set({ placement, steps: steps.filter((s) => onTab(anchors, placement).includes(s.anchor)) })}
      />
      {steps.map((s, i) => (
        // Steps have no id of their own; their position is their identity.
        <Box key={i} sx={{ display: 'grid', gap: 1.5, p: 2, border: `1px solid ${tokens.rule}`, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ flex: 1 }}>Step {i + 1}</Typography>
            <IconButton size="small" aria-label={`Move step ${i + 1} up`} disabled={!i} onClick={() => shift(i, -1)}><ArrowUp size={14} /></IconButton>
            <IconButton size="small" aria-label={`Move step ${i + 1} down`} disabled={i === steps.length - 1} onClick={() => shift(i, 1)}><ArrowDown size={14} /></IconButton>
            <IconButton size="small" aria-label={`Remove step ${i + 1}`} onClick={() => set({ steps: steps.filter((_, j) => j !== i) })}><Trash2 size={14} /></IconButton>
          </Box>
          <Select label="Points at" value={s.anchor} onChange={(anchor) => change(i, { anchor })} options={options} sx={{ maxWidth: 320 }} />
          <Text2 label="Title" value={s.title} onChange={(title) => change(i, { title })} />
          <Text2 label="Explanation (optional)" value={s.body} onChange={(text) => change(i, { body: text })} />
        </Box>
      ))}
      {steps.length < 8 && <Box><Button variant="outlined" size="small" startIcon={<Plus size={14} />} onClick={() => set({ steps: [...steps, { anchor: options[0][0], title: {} }] })}>Add step</Button></Box>}
      <Typography variant="body2" color="text.secondary">Shown once to each student. A step pointing at something they do not have on screen is skipped.</Typography>
    </Box>
  );
}
