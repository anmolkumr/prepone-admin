import { useEffect, useState } from 'react';
import { Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { tokens } from '@/theme';
import { api } from '@/lib/api';
import { toast } from 'sonner';

const FIELDS = [
  { key: 'price', label: 'Price (₹)', help: 'What the Premium pushes quote.' },
  { key: 'days', label: 'Days', help: 'How long that price lasts.' },
  { key: 'holdoutPercent', label: 'Held back (%)', help: 'Share of students never sent a Premium pitch, to compare with. 0 turns it off.' },
];

/** The offer the Premium nudges quote, and the share of students held back from them. */
export default function PremiumOfferCard() {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState({ price: '', days: '', holdoutPercent: '' });
  const [saving, setSaving] = useState(false);

  const load = (d) => {
    setSaved(d);
    setForm({ price: String(d.price), days: String(d.days), holdoutPercent: String(d.holdoutPercent) });
  };

  useEffect(() => {
    api.get('/notifications/admin/premium-offer').then(load).catch((err) => toast.error(err.message || 'Could not load the Premium offer'));
  }, []);

  const dirty = saved && FIELDS.some((f) => String(saved[f.key]) !== form[f.key]);

  const save = async () => {
    setSaving(true);
    try {
      const body = Object.fromEntries(FIELDS.map((f) => [f.key, Number(form[f.key])]));
      load(await api.patch('/notifications/admin/premium-offer', body));
      toast.success('Premium offer updated');
    } catch (err) {
      toast.error(err.message || 'Could not save the offer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card sx={{ bgcolor: tokens.sheet, border: `1px solid ${tokens.hairline}`, borderRadius: '10px', mb: 2.5 }}>
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Typography variant="subtitle2" sx={{ color: tokens.ink, fontWeight: 700 }}>Premium offer</Typography>
        <Typography variant="body2" sx={{ color: tokens.muted, mb: 2 }}>
          {saved ? `Pushes say “${saved.days} din ₹${saved.price}”. ` : ''}Change it here and the next push uses it; no deploy needed.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }}>
          {FIELDS.map((f) => (
            <TextField
              key={f.key}
              size="small"
              type="number"
              label={f.label}
              helperText={f.help}
              value={form[f.key]}
              disabled={!saved}
              inputProps={{ min: saved?.bounds?.[f.key]?.min, max: saved?.bounds?.[f.key]?.max }}
              onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
              sx={{ flex: 1 }}
            />
          ))}
          <Box>
            <Button variant="contained" disableElevation onClick={save} disabled={!dirty || saving} sx={{ textTransform: 'none', fontWeight: 600 }}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
