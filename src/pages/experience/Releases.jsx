// What was published, with rollback, and who changed what.
import { useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography } from '@mui/material';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { useResource } from '@/lib/useResource';
import { tokens } from '@/theme';
import { xp } from './api';

const ROW = { px: 3, py: 1.5, borderTop: `1px solid ${tokens.rule}`, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' };
const when = (d) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

export default function Releases() {
  const [releases, reload] = useResource((signal) => xp.get('/releases', signal), []);
  const [audit, reloadAudit] = useResource((signal) => xp.get('/audit?limit=100', signal), []);
  const [ask, setAsk] = useState(null); // { release, cancel }

  const act = async () => {
    const { release, cancel } = ask;
    try {
      await xp.send(cancel ? 'DELETE' : 'POST', cancel ? `/releases/${release.number}` : `/releases/${release.number}/rollback`);
      toast.success(cancel ? 'Cancelled' : 'Rolled back');
      reload();
      reloadAudit();
    } catch (e) {
      toast.error(e.message);
    }
    setAsk(null);
  };

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h4" component="h1">Releases</Typography>
      {releases.status === 'error' && <Alert severity="error" action={<Button onClick={reload}>Try again</Button>}>Could not load releases.</Alert>}
      <Panel>
        <PanelHeader title="Published and scheduled" />
        {releases.data?.releases.map((r) => (
          <Box key={r.number} sx={ROW}>
            <Typography fontWeight={600}>#{r.number}</Typography>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography>{r.note || r.changes.map((c) => `${c.type} ${c.key}${c.to === null ? ' (taken down)' : ''}`).join(', ')}</Typography>
              <Typography variant="body2" color="text.secondary">{r.publishedBy}, {when(r.publishedAt || r.publishAt || r.createdAt)}</Typography>
            </Box>
            <Chip size="small" label={r.status} color={r.status === 'published' ? 'success' : r.status === 'scheduled' ? 'warning' : 'default'} />
            {r.status === 'published' && <Button onClick={() => setAsk({ release: r })}>Roll back</Button>}
            {r.status === 'scheduled' && <Button color="error" onClick={() => setAsk({ release: r, cancel: true })}>Cancel</Button>}
          </Box>
        ))}
        {releases.status === 'ready' && !releases.data.releases.length && <Typography sx={{ p: 3 }} color="text.secondary">Nothing has been published yet.</Typography>}
      </Panel>
      <Panel>
        <PanelHeader title="Activity" />
        {audit.data?.audit.map((a) => (
          <Box key={a._id} sx={ROW}>
            <Typography variant="body2" sx={{ width: 170 }}>{when(a.at)}</Typography>
            <Typography variant="body2" sx={{ flex: 1 }}>{a.action} {a.target}</Typography>
            <Typography variant="body2" color="text.secondary">{a.actor}</Typography>
          </Box>
        ))}
      </Panel>
      <Dialog open={!!ask} onClose={() => setAsk(null)} fullWidth maxWidth="xs">
        <DialogTitle>{ask?.cancel ? 'Cancel' : 'Roll back'} release #{ask?.release.number}?</DialogTitle>
        <DialogContent>
          <DialogContentText>{ask?.cancel ? 'It will not be published.' : 'Everything it changed goes back to how it was before.'}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAsk(null)}>Keep it</Button>
          <Button variant="contained" color="error" onClick={act}>{ask?.cancel ? 'Cancel release' : 'Roll back'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
