import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Drawer, FormControlLabel, IconButton, LinearProgress, MenuItem, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import LatexRenderer from '@/components/LatexRenderer';
import { PyServiceError, pollJob, pyPost } from '@/lib/pyApi';
import { LANGUAGE_LABEL, languagesFor } from '@/lib/subjectLanguages';
import { tokens } from '@/theme';

// Marks per type follow the CBSE paper pattern the Python generator is built around.
const TYPES = [
  { type: 'MCQ', label: 'Multiple choice', marks: 1 },
  { type: 'VSA', label: 'Very short answer', marks: 2 },
  { type: 'SA', label: 'Short answer', marks: 3 },
  { type: 'LA', label: 'Long answer', marks: 5 },
  { type: 'CS', label: 'Case study', marks: 4 },
];
const DIFFICULTY = {
  balanced: { label: 'Balanced', dist: { easy: 0.3, moderate: 0.5, hard: 0.2 } },
  easier: { label: 'Easier', dist: { easy: 0.5, moderate: 0.4, hard: 0.1 } },
  harder: { label: 'Harder', dist: { easy: 0.15, moderate: 0.45, hard: 0.4 } },
};
const DIFF_COLOR = { easy: tokens.green, moderate: tokens.amber, medium: tokens.amber, hard: tokens.red };

const PER_CHAPTER_MAX = 40;
const PER_CHAPTER_MAX_SUBJECT = 20;
const LANG_SEPARATOR = '|||HI|||';

const parts = (text) => {
  const [en, hi] = String(text || '').split(LANG_SEPARATOR);
  return { en: (en || '').trim(), hi: (hi || '').trim() };
};
const Bilingual = ({ text }) => {
  const { en, hi } = parts(text);
  return (
    <>
      {en && <LatexRenderer text={en} />}
      {hi && <Box sx={{ mt: en ? 0.5 : 0, color: 'text.secondary' }}><LatexRenderer text={hi} /></Box>}
    </>
  );
};

// Mirrors how the Python saver finds the correct option (exact match on the English part). When nothing matches it
// would store option A, so those are flagged here and left unticked.
const answerMatchesOption = (q) => {
  if (!q.options?.length) return true;
  const want = parts(q.correct_answer).en.toLowerCase();
  return q.options.some((o) => parts(o).en.toLowerCase() === want);
};

const errorText = (err) => (err instanceof PyServiceError ? err.message : 'Something went wrong. Try again.');

// Draft questions with the AI. For one chapter you review them and keep only the ones you want; for a whole subject
// they are written straight into the question bank.
export default function GenerateDrawer({ open, onClose, subject, chapter, board, classId, onSaved }) {
  const languages = useMemo(() => languagesFor(subject?.languageRequirement), [subject?.languageRequirement]);

  const [scope, setScope] = useState('chapter'); // chapter | subject
  const [counts, setCounts] = useState({ MCQ: 10, VSA: 0, SA: 0, LA: 0, CS: 0 });
  const [difficulty, setDifficulty] = useState('balanced');
  const [language, setLanguage] = useState(languages[0]);
  const [topic, setTopic] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [phase, setPhase] = useState('setup'); // setup | working | review | batch
  const [progress, setProgress] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [keep, setKeep] = useState({});
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const abort = useRef(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    setScope(chapter ? 'chapter' : 'subject');
    setCounts({ MCQ: 10, VSA: 0, SA: 0, LA: 0, CS: 0 });
    setDifficulty('balanced');
    setLanguage(languages[0]);
    setTopic(''); setConfirmed(false); setPhase('setup'); setProgress(null);
    setQuestions([]); setKeep({}); setWarning(''); setError(''); setSaving(false);
  }, [open, subject?._id, chapter?._id, languages]);

  const total = TYPES.reduce((n, t) => n + (counts[t.type] || 0), 0);
  const limit = scope === 'subject' ? PER_CHAPTER_MAX_SUBJECT : PER_CHAPTER_MAX;
  const chapterCount = subject?.chapters?.length || 0;
  const busy = phase === 'working' || phase === 'batch' || saving;
  const chosen = questions.filter((_, i) => keep[i]);

  const questionTypes = TYPES.filter((t) => counts[t.type] > 0).map((t) => ({ type: t.type, count: counts[t.type], marks_each: t.marks }));
  const base = {
    class_level: String(classId),
    subject: subject?.name,
    subject_id: subject?._id,
    question_types: questionTypes,
    difficulty_distribution: DIFFICULTY[difficulty].dist,
    language,
    board,
  };

  const runChapter = async () => {
    setPhase('working'); setError(''); setWarning(''); setProgress(null);
    abort.current = new AbortController();
    try {
      const started = await pyPost('/qgen/generate', { ...base, chapter_id: chapter._id, chapter_name: chapter.name, topic: topic.trim() || null, save_to_db: false }, abort.current.signal);
      const job = await pollJob(`/qgen/jobs/${started.job_id}`, { signal: abort.current.signal });
      if (job.status === 'failed' || !job.questions?.length) throw new PyServiceError(job.error || 'No questions came back. Try again.');
      setQuestions(job.questions);
      setKeep(Object.fromEntries(job.questions.map((q, i) => [i, answerMatchesOption(q)])));
      setWarning(job.error || '');
      setPhase('review');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(errorText(err));
      setPhase('setup');
    }
  };

  const runSubject = async () => {
    setPhase('batch'); setError(''); setProgress(null);
    abort.current = new AbortController();
    try {
      const started = await pyPost('/qgen/generate-subject-batch', { ...base, save_to_db: true }, abort.current.signal);
      const job = await pollJob(`/qgen/subject-batch-jobs/${started.job_id}`, { signal: abort.current.signal, onUpdate: setProgress });
      if (job.status === 'failed') throw new PyServiceError(job.error || 'The job failed.');
      toast.success(`${job.total_questions_generated} questions added across ${job.completed_chapters} chapter${job.completed_chapters === 1 ? '' : 's'}`);
      onSaved();
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(errorText(err));
      setPhase('setup');
    }
  };

  const save = async () => {
    setSaving(true); setError('');
    try {
      const res = await pyPost('/qgen/save', { questions: chosen, board, subject_id: subject._id, chapter_id: chapter._id, language });
      toast.success(`${res.inserted_count} question${res.inserted_count === 1 ? '' : 's'} added${res.review_count ? `, ${res.review_count} marked as needing a check` : ''}`);
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const canStart = total > 0 && total <= limit && (scope === 'chapter' ? Boolean(chapter) : confirmed);

  return (
    <Drawer anchor="right" open={open} onClose={busy ? undefined : onClose} PaperProps={{ sx: { width: { xs: '100%', md: 680 }, maxWidth: '100%' } }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, px: 3, py: 2, borderBottom: `1px solid ${tokens.rule}` }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h5" component="h2">Write questions with AI</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>{[subject?.name, scope === 'chapter' ? chapter?.name : 'every chapter'].filter(Boolean).join(' / ')}</Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="Close" disabled={busy}><X size={18} /></IconButton>
        </Box>

        <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 3, display: 'grid', gap: 2, alignContent: 'start' }}>
          {(phase === 'setup' || phase === 'working') && (
            <>
              <ToggleButtonGroup exclusive size="small" value={scope} disabled={busy} onChange={(_, v) => v && setScope(v)} aria-label="What to write for">
                <ToggleButton value="chapter" disabled={!chapter}>This chapter</ToggleButton>
                <ToggleButton value="subject">Whole subject</ToggleButton>
              </ToggleButtonGroup>
              <Typography color="text.secondary">
                {scope === 'chapter'
                  ? 'The AI drafts questions for this chapter. You review them first, and only the ones you keep are saved.'
                  : `The AI writes this many questions for each of the ${chapterCount} chapters and saves them straight to the question bank.`}
              </Typography>

              <Box sx={{ display: 'grid', gap: 1 }}>
                {TYPES.map((t) => (
                  <Box key={t.type} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <TextField
                      size="small" type="number" label={t.label} value={counts[t.type]} disabled={busy} sx={{ width: 200 }}
                      onChange={(e) => setCounts((c) => ({ ...c, [t.type]: Math.max(0, Math.min(limit, Math.floor(Number(e.target.value) || 0))) }))}
                      inputProps={{ min: 0, max: limit }}
                    />
                    <Typography variant="caption" color="text.secondary">{`${t.marks} mark${t.marks === 1 ? '' : 's'} each`}</Typography>
                  </Box>
                ))}
                <Typography variant="body2" color={total > limit ? 'error' : 'text.secondary'}>
                  {scope === 'subject' ? `${total} per chapter, about ${total * chapterCount} in all (up to ${limit} per chapter).` : `${total} question${total === 1 ? '' : 's'} (up to ${limit}).`}
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <TextField select size="small" label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} disabled={busy} sx={{ minWidth: 160 }}>
                  {Object.entries(DIFFICULTY).map(([k, d]) => <MenuItem key={k} value={k}>{d.label}</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Language" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={busy || languages.length === 1} sx={{ minWidth: 200 }}
                  helperText={languages.length === 1 ? 'Set by this subject' : undefined}>
                  {languages.map((l) => <MenuItem key={l} value={l}>{LANGUAGE_LABEL[l]}</MenuItem>)}
                </TextField>
              </Box>

              {scope === 'chapter' && (
                <TextField size="small" label="Topic to focus on (optional)" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={busy} inputProps={{ maxLength: 200 }} />
              )}

              {scope === 'subject' && (
                <Alert severity="warning" icon={false}>
                  <Typography variant="body2" sx={{ mb: 0.5 }}>These questions are not reviewed before they are saved, and students can see them until you reject them in Review. A large run also uses a lot of AI quota.</Typography>
                  <FormControlLabel control={<Checkbox size="small" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={busy} />} label="I understand, write and save them" />
                </Alert>
              )}

              {phase === 'working' && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, bgcolor: tokens.inkTint, border: `1px solid ${tokens.rule}`, borderRadius: '6px' }}>
                  <CircularProgress size={18} />
                  <Typography variant="body2">Writing questions. This can take a minute or two.</Typography>
                </Box>
              )}
            </>
          )}

          {phase === 'batch' && (
            <Box sx={{ display: 'grid', gap: 1.5 }}>
              <Typography sx={{ fontWeight: 600 }}>{progress?.current_chapter_name ? `Writing: ${progress.current_chapter_name}` : 'Starting…'}</Typography>
              <LinearProgress variant={progress?.total_chapters ? 'determinate' : 'indeterminate'} value={progress?.total_chapters ? (100 * progress.completed_chapters) / progress.total_chapters : 0} />
              <Typography variant="body2" color="text.secondary">
                {progress ? `${progress.completed_chapters} of ${progress.total_chapters} chapters done, ${progress.total_questions_generated} questions saved so far.` : 'Waiting for the service to pick the job up.'}
              </Typography>
              <Typography variant="caption" color="text.secondary">Keep this window open. The job keeps running in the Python service if you reload, and you can follow it in System health.</Typography>
            </Box>
          )}

          {phase === 'review' && (
            <>
              <Typography sx={{ fontWeight: 600 }}>{`${questions.length} questions drafted. ${chosen.length} selected.`}</Typography>
              {warning && <Alert severity="warning">{warning}</Alert>}
              {questions.map((q, i) => {
                const mismatch = !answerMatchesOption(q);
                return (
                  <Box key={q.question_id || i} sx={{ border: `1px solid ${keep[i] ? tokens.ink : tokens.rule}`, borderRadius: '8px', p: 1.5, bgcolor: keep[i] ? tokens.inkTint : 'transparent' }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
                      <Checkbox size="small" checked={Boolean(keep[i])} onChange={(e) => setKeep((k) => ({ ...k, [i]: e.target.checked }))} inputProps={{ 'aria-label': `Keep question ${i + 1}` }} sx={{ mt: '-4px' }} />
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Box sx={{ fontSize: 14, fontWeight: 600 }}><Bilingual text={q.question_text} /></Box>
                        {q.options?.length > 0 && (
                          <Box component="ol" type="A" sx={{ m: 0, mt: 0.75, pl: 3, fontSize: 14 }}>
                            {q.options.map((o, j) => (
                              <li key={j}><Box sx={{ fontWeight: parts(o).en.toLowerCase() === parts(q.correct_answer).en.toLowerCase() ? 700 : 400 }}><Bilingual text={o} /></Box></li>
                            ))}
                          </Box>
                        )}
                        <Box component="details" sx={{ mt: 0.75, fontSize: 13, color: 'text.secondary' }}>
                          <summary style={{ cursor: 'pointer' }}>Answer and marking scheme</summary>
                          <Box sx={{ mt: 0.5 }}><b>Answer: </b><Bilingual text={q.correct_answer} /></Box>
                          <Box sx={{ mt: 0.5 }}><b>Marking: </b><Bilingual text={q.marking_scheme} /></Box>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', mt: 0.75, flexWrap: 'wrap' }}>
                          <Chip size="small" variant="outlined" label={`${q.type} · ${q.marks} mark${q.marks === 1 ? '' : 's'}`} />
                          <Chip size="small" variant="outlined" label={q.difficulty} sx={{ textTransform: 'capitalize', color: DIFF_COLOR[q.difficulty], borderColor: DIFF_COLOR[q.difficulty] }} />
                          {q.topic && <Chip size="small" variant="outlined" label={q.topic} />}
                          {q.diagram_required && <Chip size="small" label="Needs a diagram" sx={{ bgcolor: tokens.amberTint, color: tokens.amber }} />}
                          {mismatch && <Chip size="small" label="Answer doesn't match an option" sx={{ bgcolor: tokens.redTint, color: tokens.red }} />}
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                );
              })}
              <Typography variant="caption" color="text.secondary">Questions whose answer doesn't match an option start unticked. If you keep one, it is saved with option A as the answer and marked as needing a check.</Typography>
            </>
          )}

          {error && <Alert severity="error" role="alert">{error}</Alert>}
        </Box>

        <Box sx={{ borderTop: `1px solid ${tokens.rule}`, p: 2, display: 'flex', justifyContent: 'space-between', gap: 1 }}>
          <Box>{phase === 'review' && <Button onClick={() => { setPhase('setup'); setQuestions([]); }} disabled={saving}>Start over</Button>}</Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={onClose} disabled={busy}>Cancel</Button>
            {phase === 'review'
              ? <Button variant="contained" onClick={save} disabled={saving || chosen.length === 0}>{chosen.length ? `Add ${chosen.length} question${chosen.length === 1 ? '' : 's'}` : 'Add questions'}</Button>
              : <Button variant="contained" onClick={scope === 'chapter' ? runChapter : runSubject} disabled={busy || !canStart}>{scope === 'chapter' ? 'Write questions' : 'Write and save'}</Button>}
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
}
