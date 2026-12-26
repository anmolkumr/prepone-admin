// Switches that act on the running app and API: modules, maintenance, versions and testers.
import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, Switch, TextField, Typography } from '@mui/material';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { clean } from '@/lib/experience';
import { tokens } from '@/theme';
import { Audience, Num, Select, Text2, When } from './fields';
import { xp } from './api';

const STATES = [['on', 'On'], ['testers', 'Testers only'], ['rollout', 'Gradual rollout'], ['maintenance', 'Maintenance'], ['off', 'Off']];
const ROW = { px: 3, py: 2, borderTop: `1px solid ${tokens.rule}` };

export default function Operations() {
  const [data, setData] = useState(null);
  const [testers, setTesters] = useState([]);
  const [ops, setOps] = useState(null);
  const [error, setError] = useState(null);
  const [edit, setEdit] = useState(null); // the module being changed
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [email, setEmail] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, t] = await Promise.all([xp.get('/ops'), xp.get('/testers')]);
      setData(o);
      setTesters(t.testers);
      setOps({ ...o.ops, maintenance: o.ops.maintenance || null });
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (work, done) => {
    try {
      await work();
      toast.success(done);
      await load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (error) return <Alert severity="error" action={<Button onClick={load}>Try again</Button>}>Could not load: {error}</Alert>;
  if (!data) return <CircularProgress />;

  const m = ops.maintenance;
  const dangerous = m?.mode === 'block' || ops.readOnly || ops.minBuild > 0;
  const saveOps = () => run(async () => {
    await xp.send('PUT', '/ops', clean({
      maintenance: m, readOnly: ops.readOnly || undefined, minBuild: ops.minBuild || undefined,
      latestBuild: ops.latestBuild || undefined, updateMessage: ops.updateMessage,
    }) || {});
    setConfirm(false);
    setTyped('');
  }, 'Saved. The API applies it within 20 seconds.');

  const saveModule = () => run(async () => {
    await xp.send('PUT', `/ops/modules/${edit.key}`, { state: edit.state, message: clean(edit.message), audience: clean(edit.audience) || null });
    setEdit(null);
  }, `${edit.label} updated`);

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h4" component="h1">Features and operations</Typography>

      <Panel>
        <PanelHeader title="Modules" description="Turning one off also makes the API refuse it, so it applies to old app versions too." />
        {data.modules.map((mod) => (
          <Box key={mod.key} sx={{ ...ROW, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography sx={{ flex: 1 }} fontWeight={600}>{mod.label}</Typography>
            <Chip size="small" color={mod.state === 'on' ? 'success' : mod.state === 'off' ? 'error' : 'warning'} label={STATES.find(([v]) => v === mod.state)?.[1]} />
            <Button onClick={() => setEdit({ ...mod })}>Change</Button>
          </Box>
        ))}
      </Panel>

      <Panel>
        <PanelHeader title="Whole app" />
        <Box sx={{ p: 3, display: 'grid', gap: 2 }}>
          <Select
            label="Maintenance" value={m?.mode || ''} sx={{ maxWidth: 320 }}
            onChange={(mode) => setOps({ ...ops, maintenance: mode ? { ...m, mode } : null })}
            options={[['', 'No maintenance'], ['banner', 'Notice on Home'], ['block', 'Block the app']]}
          />
          {m && (
            <>
              <Text2 label="Message" value={m.message} onChange={(message) => setOps({ ...ops, maintenance: { ...m, message } })} />
              <When label="Ends (optional)" value={m.until} onChange={(until) => setOps({ ...ops, maintenance: { ...m, until } })} />
            </>
          )}
          <FormControlLabel label="Read only (students can look but not change anything, except handing in a test)" control={<Switch checked={!!ops.readOnly} onChange={(e) => setOps({ ...ops, readOnly: e.target.checked })} />} />
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Num label="Oldest build allowed" min={0} value={ops.minBuild || undefined} onChange={(minBuild) => setOps({ ...ops, minBuild })} />
            <Num label="Latest build" min={0} value={ops.latestBuild || undefined} onChange={(latestBuild) => setOps({ ...ops, latestBuild })} />
          </Box>
          <Text2 label="Update message" value={ops.updateMessage} onChange={(updateMessage) => setOps({ ...ops, updateMessage })} />
          <Box><Button variant="contained" onClick={() => (dangerous ? setConfirm(true) : saveOps())}>Save</Button></Box>
        </Box>
      </Panel>

      <Panel>
        <PanelHeader title="Testers" description="Testers see modules set to testers only. They must already have a PrepOne account." />
        <Box sx={{ ...ROW, display: 'flex', gap: 1 }}>
          <TextField size="small" label="Account email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button disabled={!email.trim()} onClick={() => run(async () => { await xp.send('PATCH', '/testers', { email, isTester: true }); setEmail(''); }, 'Tester added')}>Add</Button>
        </Box>
        {testers.map((t) => (
          <Box key={t.email} sx={{ ...ROW, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography sx={{ flex: 1 }}>{t.name} ({t.email})</Typography>
            <Button onClick={() => run(() => xp.send('PATCH', '/testers', { email: t.email, isTester: false }), 'Tester removed')}>Remove</Button>
          </Box>
        ))}
      </Panel>

      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="sm">
        <DialogTitle>{edit?.label}</DialogTitle>
        {edit && (
          <DialogContent sx={{ display: 'grid', gap: 2 }}>
            <Box sx={{ pt: 1 }}><Select label="State" value={edit.state} onChange={(state) => setEdit({ ...edit, state })} options={STATES} /></Box>
            <Text2 label="Message to students" value={edit.message} onChange={(message) => setEdit({ ...edit, message })} />
            {['on', 'testers', 'rollout'].includes(edit.state) && (
              <>
                <DialogContentText>Limit who has it (optional):</DialogContentText>
                <Audience value={edit.audience} onChange={(audience) => setEdit({ ...edit, audience })} />
              </>
            )}
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setEdit(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveModule}>Apply now</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirm} onClose={() => setConfirm(false)} fullWidth maxWidth="xs">
        <DialogTitle>This stops students using parts of the app</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <DialogContentText>Type APPLY to confirm.</DialogContentText>
          <TextField autoFocus size="small" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={typed !== 'APPLY'} onClick={saveOps}>Apply</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
