import { useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { enIN } from 'date-fns/locale';
import { PRESET_DAYS, checkCustom, customRange, fromDayString, presetRange } from '@/lib/insightsRange';

const fieldWidth = 168;

// Last 7/30/90 days, or a custom From and To. `range` is what the page is showing; `onChange` gets a new range
// only once the two dates form one the API can serve, so half-typed dates never trigger a request.
export default function RangePicker({ range, onChange }) {
  const [mode, setMode] = useState(range.kind === 'custom' ? 'custom' : range.days);
  // Picking "Custom" starts from the window already on screen, so nothing reloads until a date is changed.
  const [draft, setDraft] = useState(() => (range.kind === 'custom' ? { from: fromDayString(range.from), to: fromDayString(range.to) } : { from: null, to: null }));
  const check = checkCustom(draft.from, draft.to);
  const message = check.message;
  const today = new Date();

  const changeMode = (_, value) => {
    if (!value) return;
    setMode(value);
    if (value === 'custom') {
      if (!draft.from) {
        const end = new Date();
        const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (range.days - 1));
        setDraft({ from: start, to: end });
      }
    } else {
      onChange(presetRange(value));
    }
  };

  const update = (key) => (value) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    const result = checkCustom(next.from, next.to);
    if (result.ok) onChange(customRange(result.from, result.to));
  };

  const field = (label, key, extra) => (
    <DatePicker
      label={label}
      value={draft[key]}
      onChange={update(key)}
      format="dd/MM/yyyy"
      disableFuture
      {...extra}
      slotProps={{ textField: { size: 'small', error: Boolean(message), helperText: key === 'to' ? message : undefined, sx: { width: fieldWidth } } }}
    />
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={enIN}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1.5 }}>
        <ToggleButtonGroup exclusive size="small" value={mode} onChange={changeMode} aria-label="Time range" sx={{ height: 40 }}>
          {PRESET_DAYS.map((d) => <ToggleButton key={d} value={d} sx={{ px: 1.5 }}>{`${d} days`}</ToggleButton>)}
          <ToggleButton value="custom" sx={{ px: 1.5 }}>Custom</ToggleButton>
        </ToggleButtonGroup>
        {mode === 'custom' && (
          <>
            {field('From', 'from', { maxDate: draft.to && draft.to < today ? draft.to : today })}
            {field('To', 'to', draft.from ? { minDate: draft.from } : undefined)}
          </>
        )}
      </Box>
    </LocalizationProvider>
  );
}
