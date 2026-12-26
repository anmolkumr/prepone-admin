// Everything that can be designed, by kind.
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { useResource } from '@/lib/useResource';
import { festivalAssets, festivalDraft, FESTIVALS, TEMPLATES, title } from '@/lib/experience';
import { tokens } from '@/theme';
import { xp } from './api';

const KINDS = [
  { type: 'theme', label: 'Themes', description: 'Festival and season colours, with a start and an end.' },
  { type: 'layout', label: 'Home screen', description: 'Which blocks Home shows, and in what order.', fixed: 'home' },
  { type: 'navigation', label: 'Bottom tabs', description: 'Which tabs show, and in what order.', fixed: 'tabs' },
  { type: 'page', label: 'Pages', description: 'Landing pages that a button or message opens.' },
  { type: 'message', label: 'Messages', description: 'Popups, sheets, full screens and Home banners.' },
  { type: 'walkthrough', label: 'Tips and tours', description: 'Point at parts of the app and explain them. One step is a tooltip.' },
  { type: 'survey', label: 'Surveys', description: 'Questions students answer. Link one from a button, message or campaign.' },
  { type: 'campaign', label: 'Campaigns', description: 'A banner or popup with its audience, dates, destination and notification, published together.' },
];

export default function Entries() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const kind = KINDS.find((k) => k.type === params.get('type')) || KINDS[0];
  const [state, reload] = useResource((signal) => xp.get(`/entries?type=${kind.type}`, signal), [kind.type]);
  const [naming, setNaming] = useState(null);
  const entries = state.data?.entries?.filter((e) => e.type === kind.type) || [];

  const [template, setTemplate] = useState('');
  const create = async (name) => {
    const key = kind.fixed || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    if (!key) return toast.error('Give it a name with letters or numbers');
    try {
      // Saved without a draft first: an empty page or message would not pass the checks yet.
      // A template is saved as the starting draft.
      const draft = kind.type === 'campaign' && TEMPLATES[template] ? { body: { template, ...TEMPLATES[template].body } } : undefined;
      // A survey template has no survey chosen yet, so it cannot be saved until one is picked.
      const usable = draft && draft.body.action.type !== 'survey';
      const ready = kind.type === 'theme' && FESTIVALS[template];
      const theme = ready ? festivalDraft(ready, festivalAssets(ready)) : null;
      const { entry } = await xp.send('POST', '/entries', { type: kind.type, key, name: name || kind.label, ...(usable ? { draft } : {}), ...(theme ? { draft: theme } : {}) });
      navigate(`/experience/edit/${entry._id}`, { state: { template } });
    } catch (e) {
      toast.error(e.message);
    }
    return undefined;
  };

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h4" component="h1">App design</Typography>
      <Tabs value={kind.type} onChange={(_, type) => setParams({ type })} variant="scrollable">
        {KINDS.map((k) => <Tab key={k.type} value={k.type} label={k.label} />)}
      </Tabs>
      <Panel>
        <PanelHeader
          title={kind.label} description={kind.description}
          action={(!kind.fixed || !entries.length) && (
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => (kind.fixed ? create(kind.label) : setNaming(''))}>
              {kind.fixed ? 'Start designing' : 'New'}
            </Button>
          )}
        />
        {state.status === 'error' && <Alert severity="error" action={<Button onClick={reload}>Try again</Button>} sx={{ m: 2 }}>Could not load. Check that the API with the experience engine is running.</Alert>}
        {state.status === 'ready' && !entries.length && <Typography sx={{ p: 3 }} color="text.secondary">Nothing yet. The app shows its own screens until you publish something.</Typography>}
        {entries.map((e) => (
          <Box
            key={e._id} component="button" onClick={() => navigate(`/experience/edit/${e._id}`)}
            sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', px: 3, py: 1.75, border: 0, borderTop: `1px solid ${tokens.rule}`, bgcolor: 'transparent', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography fontWeight={600}>{e.name || title(e.key)}</Typography>
              <Typography variant="body2" color="text.secondary">{e.key}</Typography>
            </Box>
            <Chip size="small" color={e.liveVersion ? 'success' : 'default'} label={e.liveVersion ? `Live, version ${e.liveVersion}` : 'Draft'} />
          </Box>
        ))}
      </Panel>
      <Dialog open={naming !== null} onClose={() => setNaming(null)} fullWidth maxWidth="xs">
        <DialogTitle>Name it</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth size="small" label="Name" value={naming || ''} onChange={(e) => setNaming(e.target.value)} sx={{ mt: 1 }} />
          {kind.type === 'theme' && (
            <TextField
              select fullWidth size="small" label="Start from" value={template} sx={{ mt: 2 }}
              onChange={(e) => { setTemplate(e.target.value); if (FESTIVALS[e.target.value]) setNaming(FESTIVALS[e.target.value].label); }}
            >
              <MenuItem value="">A blank theme</MenuItem>
              {Object.entries(FESTIVALS).sort(([, a], [, b]) => (a.from || '9999').slice(5).localeCompare((b.from || '9999').slice(5))).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
            </TextField>
          )}
          {kind.type === 'campaign' && (
            <TextField select fullWidth size="small" label="Start from" value={template} onChange={(e) => setTemplate(e.target.value)} sx={{ mt: 2 }}>
              <MenuItem value="">A blank campaign</MenuItem>
              {Object.entries(TEMPLATES).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
            </TextField>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNaming(null)}>Cancel</Button>
          <Button variant="contained" disabled={!naming?.trim()} onClick={() => create(naming.trim())}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

