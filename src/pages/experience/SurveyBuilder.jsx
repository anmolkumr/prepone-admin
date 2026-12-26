// Questions, their choices, and when each one shows.
import { Box, Button, Checkbox, Chip, FormControlLabel, IconButton, Typography } from '@mui/material';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { hasChoices, newOption, newQuestion, pruneConditions, QUESTION_LABELS } from '@/lib/experience';
import { tokens } from '@/theme';
import { Select, Text2 } from './fields';

function Condition({ question, earlier, onChange }) {
  const usable = earlier.filter((q) => q.type !== 'text');
  if (!usable.length) return null;
  const source = usable.find((q) => q.id === question.showIf?.question);
  const answers = !source ? [] : source.type === 'rating'
    ? [1, 2, 3, 4, 5].map((n) => [n, `${n} stars`])
    : source.options.map((o) => [o.id, o.label.en || o.id]);
  const equals = question.showIf?.equals || [];
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      <Select
        label="Show only after" value={question.showIf?.question || ''} sx={{ minWidth: 220 }}
        onChange={(id) => onChange(id ? { question: id, equals: [] } : undefined)}
        options={[['', 'Always shown'], ...usable.map((q) => [q.id, q.text.en || q.id])]}
      />
      {answers.map(([value, label]) => (
        <Chip
          key={value} label={label} color={equals.includes(value) ? 'primary' : 'default'} variant={equals.includes(value) ? 'filled' : 'outlined'}
          onClick={() => onChange({ ...question.showIf, equals: equals.includes(value) ? equals.filter((v) => v !== value) : [...equals, value] })}
        />
      ))}
    </Box>
  );
}

export default function SurveyBuilder({ body, set, questionTypes }) {
  const questions = body.questions || [];
  const save = (next) => set({ questions: pruneConditions(next) });
  const change = (i, patch) => save(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const shift = (i, by) => { const next = [...questions]; const [q] = next.splice(i, 1); next.splice(i + by, 0, q); save(next); };

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Text2 label="Survey title" value={body.title} onChange={(title) => set({ title })} />
      <Text2 label="Introduction (optional)" value={body.intro} onChange={(intro) => set({ intro })} />
      <Text2 label="Thank-you message (optional)" value={body.thanks} onChange={(thanks) => set({ thanks })} />
      {questions.map((q, i) => (
        <Box key={q.id} sx={{ display: 'grid', gap: 1.5, p: 2, border: `1px solid ${tokens.rule}`, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ flex: 1 }}>Question {i + 1}: {QUESTION_LABELS[q.type]}</Typography>
            <IconButton size="small" aria-label={`Move question ${i + 1} up`} disabled={!i} onClick={() => shift(i, -1)}><ArrowUp size={14} /></IconButton>
            <IconButton size="small" aria-label={`Move question ${i + 1} down`} disabled={i === questions.length - 1} onClick={() => shift(i, 1)}><ArrowDown size={14} /></IconButton>
            <IconButton size="small" aria-label={`Remove question ${i + 1}`} onClick={() => save(questions.filter((_, j) => j !== i))}><Trash2 size={14} /></IconButton>
          </Box>
          <Text2 label="Question" value={q.text} onChange={(text) => change(i, { text })} />
          {hasChoices(q.type) && (
            <Box sx={{ display: 'grid', gap: 1 }}>
              {q.options.map((o, k) => (
                <Box key={o.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Box sx={{ flex: 1 }}>
                    <Text2 label={`Choice ${k + 1}`} value={o.label} onChange={(label) => change(i, { options: q.options.map((x) => (x.id === o.id ? { ...x, label } : x)) })} />
                  </Box>
                  <IconButton size="small" aria-label={`Remove choice ${k + 1}`} disabled={q.options.length <= 2} onClick={() => change(i, { options: q.options.filter((x) => x.id !== o.id) })}><Trash2 size={14} /></IconButton>
                </Box>
              ))}
              {q.options.length < 12 && <Box><Button size="small" onClick={() => change(i, { options: [...q.options, newOption(q.options)] })}>Add choice</Button></Box>}
            </Box>
          )}
          <Box>
            <FormControlLabel label="Must be answered" control={<Checkbox checked={!!q.required} onChange={(e) => change(i, { required: e.target.checked })} />} />
            {i > 0 && <FormControlLabel label="Starts a new step" control={<Checkbox checked={!!q.newStep} onChange={(e) => change(i, { newStep: e.target.checked || undefined })} />} />}
          </Box>
          <Condition question={q} earlier={questions.slice(0, i)} onChange={(showIf) => change(i, { showIf })} />
        </Box>
      ))}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {questionTypes.map((type) => (
          <Button key={type} variant="outlined" size="small" startIcon={<Plus size={14} />} onClick={() => save([...questions, newQuestion(questions, type)])}>{QUESTION_LABELS[type]}</Button>
        ))}
      </Box>
    </Box>
  );
}
