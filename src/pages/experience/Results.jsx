// What a survey's students said, or how a campaign is doing.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, LinearProgress, Typography } from '@mui/material';
import { ArrowLeft, Download, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { downloadCsv } from '@/lib/csv';
import { surveyRows } from '@/lib/experience';
import { useResource } from '@/lib/useResource';
import { Select } from './fields';
import { xp } from './api';

function Survey({ entry }) {
  const [board, setBoard] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [state, reload] = useResource((signal) => xp.get(`/surveys/${entry.key}/results?board=${board}&studentClass=${studentClass}`, signal), [entry.key, board, studentClass]);
  const r = state.data;
  if (state.status === 'error') return <Alert severity="error" action={<Button onClick={reload}>Try again</Button>}>Could not load the results.</Alert>;
  if (!r) return <CircularProgress />;
  return (
    <>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <Select label="Board" value={board} onChange={setBoard} options={[['', 'All boards'], ['BSEB', 'BSEB'], ['CBSE', 'CBSE']]} />
        <Select label="Class" value={studentClass} onChange={setStudentClass} options={[['', 'All classes'], [10, '10'], [12, '12']]} />
        <Typography sx={{ flex: 1 }}>{r.total} {r.total === 1 ? 'response' : 'responses'}{r.version ? ` to version ${r.version}` : ''}</Typography>
        <Button variant="outlined" startIcon={<Download size={16} />} disabled={!r.total} onClick={() => downloadCsv(`${entry.key}.csv`, surveyRows(r))}>Download CSV</Button>
      </Box>
      {r.questions.map((q) => (
        <Panel key={q.id}>
          <PanelHeader title={q.text.en} description={`${q.answered} answered${q.average ? `, average ${q.average} of 5` : ''}`} />
          <Box sx={{ p: 3, display: 'grid', gap: 1 }}>
            {q.choices?.map((c) => {
              const share = q.answered ? Math.round((c.count / q.answered) * 100) : 0;
              return (
                <Box key={c.id}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2">{c.label.en}</Typography><Typography variant="body2">{c.count} ({share}%)</Typography></Box>
                  <LinearProgress variant="determinate" value={share} sx={{ height: 8, borderRadius: 4 }} />
                </Box>
              );
            })}
            {q.texts?.map((text, i) => <Typography key={i} variant="body2">• {text}</Typography>)}
          </Box>
        </Panel>
      ))}
    </>
  );
}

function Campaign({ entry }) {
  const [state, reload] = useResource((signal) => xp.get(`/stats/campaign:${entry.key}`, signal), [entry.key]);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const events = state.data?.events || {};
  const send = async () => {
    setBusy(true);
    try {
      const { push } = await xp.send('POST', `/campaigns/${entry._id}/push`);
      toast.success(`Sent to ${push.sent} of ${push.recipients}. The rest are in quiet hours, at their daily limit or unreachable.`);
    } catch (e) {
      toast.error(e.message);
    }
    setBusy(false);
    setAsk(false);
    reload();
  };
  return (
    <>
      <Panel>
        <PanelHeader title="In the app" description="Counted from app builds that draw campaigns." />
        <Box sx={{ p: 3, display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {[['view', 'Saw it'], ['click', 'Tapped it'], ['dismiss', 'Closed it']].map(([k, label]) => (
            <Box key={k}>
              <Typography variant="h4">{events[k]?.students ?? 0}</Typography>
              <Typography color="text.secondary">{label}</Typography>
            </Box>
          ))}
        </Box>
      </Panel>
      {entry.draft?.body?.push && (
        <Panel>
          <PanelHeader title="Notification" description="Sent once for each published version, to the campaign's audience." action={<Button variant="contained" startIcon={<Send size={16} />} disabled={!entry.liveVersion} onClick={() => setAsk(true)}>Send now</Button>} />
          <Box sx={{ p: 3 }}>
            <Typography fontWeight={600}>{entry.draft.body.push.title?.en}</Typography>
            <Typography>{entry.draft.body.push.body?.en}</Typography>
          </Box>
        </Panel>
      )}
      <Dialog open={ask} onClose={() => setAsk(false)} fullWidth maxWidth="xs">
        <DialogTitle>Send this notification?</DialogTitle>
        <DialogContent><DialogContentText>It goes to real students’ phones and cannot be taken back.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setAsk(false)}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={send}>Send</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default function Results() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state] = useResource((signal) => xp.get(`/entries/${id}`, signal), [id]);
  const entry = state.data?.entry;
  if (state.status === 'error') return <Alert severity="error">Could not load this.</Alert>;
  if (!entry) return <CircularProgress />;
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <IconButton aria-label="Back to the design" onClick={() => navigate(`/experience/edit/${id}`)}><ArrowLeft size={18} /></IconButton>
        <Typography variant="h5" component="h1">{entry.name}: results</Typography>
      </Box>
      {entry.type === 'survey' ? <Survey entry={entry} /> : <Campaign entry={entry} />}
    </Box>
  );
}
