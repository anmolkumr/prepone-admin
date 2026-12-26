// What students wrote from inside the app.
import { Alert, Box, Button, Chip, Typography } from '@mui/material';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { useResource } from '@/lib/useResource';
import { tokens } from '@/theme';
import { xp } from './api';

export default function Feedback() {
  const [state, reload] = useResource((signal) => xp.get('/feedback', signal), []);
  const items = state.data?.feedback || [];
  const mark = async (item) => {
    try {
      await xp.send('PATCH', `/feedback/${item._id}`, { handled: !item.handled });
      reload();
    } catch (e) {
      toast.error(e.message);
    }
  };
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h4" component="h1">Student feedback</Typography>
      {state.status === 'error' && <Alert severity="error" action={<Button onClick={reload}>Try again</Button>}>Could not load feedback.</Alert>}
      <Panel>
        <PanelHeader title="Newest first" description="To collect it, give a button or campaign the action Ask for feedback." />
        {items.map((f) => (
          <Box key={f._id} sx={{ px: 3, py: 2, borderTop: `1px solid ${tokens.rule}`, display: 'flex', gap: 2, alignItems: 'flex-start', opacity: f.handled ? 0.55 : 1 }}>
            <Box sx={{ flex: 1 }}>
              {f.rating && <Typography aria-label={`${f.rating} of 5`}>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</Typography>}
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>{f.text}</Typography>
              <Typography variant="body2" color="text.secondary">
                {[f.student?.name, f.student?.email, f.student?.board, f.student?.studentClass && `Class ${f.student.studentClass}`, new Date(f.createdAt).toLocaleDateString('en-IN')].filter(Boolean).join(', ')}
              </Typography>
            </Box>
            {f.context && <Chip size="small" label={f.context} />}
            <Button size="small" onClick={() => mark(f)}>{f.handled ? 'Reopen' : 'Done'}</Button>
          </Box>
        ))}
        {state.status === 'ready' && !items.length && <Typography sx={{ p: 3 }} color="text.secondary">No feedback yet.</Typography>}
      </Panel>
    </Box>
  );
}
