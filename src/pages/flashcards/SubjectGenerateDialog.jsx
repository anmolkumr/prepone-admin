import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, TextField, Typography } from '@mui/material';
import { toast } from 'sonner';
import { PyServiceError, pollJob, pyPost } from '@/lib/pyApi';
import { LANGUAGE_LABEL, languagesFor } from '@/lib/subjectLanguages';
import { tokens } from '@/theme';

const COUNTS = [5, 10, 15, 20, 25];
const STATUS_LABEL = { pending: 'Waiting', processing: 'Writing', done: 'Done', failed: 'Failed' };
const STATUS_COLOR = { done: tokens.green, failed: tokens.red };

// Writes flashcards for every chapter of a subject in the local Python service. Cards are saved hidden from students,
// so nothing goes live until you show it from the card list.
export default function SubjectGenerateDialog({ open, subject, board, onClose, onDone }) {
  const languages = useMemo(() => languagesFor(subject?.languageRequirement), [subject?.languageRequirement]);
  const [count, setCount] = useState(10);
  const [language, setLanguage] = useState(languages[0]);
  const [phase, setPhase] = useState('setup'); // setup | working
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const abort = useRef(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (open) { setCount(10); setLanguage(languages[0]); setPhase('setup'); setJob(null); setError(''); }
  }, [open, subject?._id, languages]);

  const chapters = subject?.chapters?.length || 0;

  const start = async () => {
    setPhase('working'); setError(''); setJob(null);
    abort.current = new AbortController();
    try {
      const started = await pyPost('/flashcards/generate', {
        subject_id: subject._id, board, mode: 'whole_subject', cards_per_chapter: count, language, is_active: false, auto_save_to_db: true,
      }, abort.current.signal);
      const result = await pollJob(`/flashcards/jobs/${started.job_id}`, { signal: abort.current.signal, onUpdate: setJob });
      if (result.status === 'failed') throw new PyServiceError(result.error || 'The job failed.');
      const failed = (result.chapter_progress || []).filter((c) => c.status === 'failed').length;
      toast[failed ? 'warning' : 'success'](`${result.total_cards_generated} cards added, hidden from students${failed ? `. ${failed} chapter${failed === 1 ? '' : 's'} failed.` : ''}`);
      onDone();
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(err instanceof PyServiceError ? err.message : 'Something went wrong. Try again.');
      setPhase('setup');
    }
  };

  const working = phase === 'working';
  return (
    <Dialog open={open} onClose={working ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Write flashcards for the whole subject</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {!working && (
          <>
            <Typography color="text.secondary">
              {`The AI writes cards for all ${chapters} chapter${chapters === 1 ? '' : 's'} of ${subject?.name}. They are saved hidden from students; show the ones you keep from the card list.`}
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <TextField select size="small" label="Cards per chapter" value={count} onChange={(e) => setCount(Number(e.target.value))} sx={{ minWidth: 170 }}>
                {COUNTS.map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
              </TextField>
              <TextField select size="small" label="Language" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={languages.length === 1} sx={{ minWidth: 200 }}
                helperText={languages.length === 1 ? 'Set by this subject' : undefined}>
                {languages.map((l) => <MenuItem key={l} value={l}>{LANGUAGE_LABEL[l]}</MenuItem>)}
              </TextField>
            </Box>
            <Typography variant="body2" color="text.secondary">{`About ${count * chapters} cards in all. This uses AI quota and can take several minutes.`}</Typography>
          </>
        )}

        {working && (
          <Box sx={{ display: 'grid', gap: 1.5 }}>
            <LinearProgress variant={job?.total_chapters ? 'determinate' : 'indeterminate'} value={job?.total_chapters ? (100 * job.completed_chapters) / job.total_chapters : 0} />
            <Typography variant="body2" color="text.secondary">
              {job ? `${job.completed_chapters} of ${job.total_chapters} chapters done, ${job.total_cards_generated} cards so far.` : 'Waiting for the service to pick the job up.'}
            </Typography>
            <Box sx={{ display: 'grid', gap: 0.5, maxHeight: 240, overflowY: 'auto' }}>
              {(job?.chapter_progress || []).map((c) => (
                <Box key={c.chapter_id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: 14 }}>
                  <span>{c.chapter_name}</span>
                  <Box component="span" sx={{ color: STATUS_COLOR[c.status] || 'text.secondary', flexShrink: 0 }}>{c.status === 'processing' || c.status === 'done' ? `${STATUS_LABEL[c.status]} · ${c.cards_generated}` : STATUS_LABEL[c.status]}</Box>
                </Box>
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary">Keep this window open. The job keeps running in the Python service if you reload.</Typography>
          </Box>
        )}

        {error && <Alert severity="error" role="alert">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={working}>Cancel</Button>
        <Button variant="contained" onClick={start} disabled={working || chapters === 0}>Write cards</Button>
      </DialogActions>
    </Dialog>
  );
}
