// Images and animations the app can load.
import { useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { safeHttpUrl } from '@/lib/api';
import { useResource } from '@/lib/useResource';
import { tokens } from '@/theme';
import { xp } from './api';

export default function Media() {
  const [state, reload] = useResource((signal) => xp.get('/assets', signal), []);
  const [busy, setBusy] = useState(false);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      await xp.upload(file);
      toast.success('Uploaded');
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (asset) => {
    if (!window.confirm(`Delete ${asset.name} from the library?`)) return;
    try {
      await xp.send('DELETE', `/assets/${asset._id}`);
      reload();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h4" component="h1">Media library</Typography>
      {state.status === 'error' && <Alert severity="error" action={<Button onClick={reload}>Try again</Button>}>Could not load the library.</Alert>}
      <Panel>
        <PanelHeader
          title="Files" description="PNG, JPEG or WebP up to 4 MB, or a Lottie animation up to 500 KB."
          action={(
            <Button component="label" variant="contained" startIcon={<Upload size={16} />} disabled={busy}>
              {busy ? 'Uploading…' : 'Upload'}
              <input hidden type="file" accept="image/png,image/jpeg,image/webp,.json" onChange={upload} />
            </Button>
          )}
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 2, p: 3 }}>
          {state.data?.assets.map((a) => (
            <Box key={a._id} sx={{ border: `1px solid ${tokens.rule}`, borderRadius: 2, overflow: 'hidden' }}>
              {a.kind === 'image'
                ? <Box component="img" src={safeHttpUrl(a.url)} alt={a.name} sx={{ width: '100%', height: 120, objectFit: 'contain', bgcolor: tokens.inkTint }} />
                : <Box sx={{ height: 120, display: 'grid', placeItems: 'center', bgcolor: tokens.inkTint }}>Animation</Box>}
              <Box sx={{ p: 1.5 }}>
                <Typography variant="body2" noWrap>{a.name}</Typography>
                <Typography variant="caption" color="text.secondary">{a.width} × {a.height}, {Math.round(a.bytes / 1024)} KB</Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Button size="small" onClick={() => navigator.clipboard.writeText(a.url).then(() => toast.success('Address copied'))}>Copy address</Button>
                  <Button size="small" color="error" aria-label={`Delete ${a.name}`} onClick={() => remove(a)}><Trash2 size={14} /></Button>
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
        {state.status === 'ready' && !state.data.assets.length && <Typography sx={{ px: 3, pb: 3 }} color="text.secondary">No files yet.</Typography>}
      </Panel>
    </Box>
  );
}
