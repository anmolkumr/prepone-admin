// src/pages/demo-leads/DemoLeadDrawer.jsx
import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import {
  Building2,
  Calendar,
  ExternalLink,
  Link as LinkIcon,
  MessageCircle,
  Phone,
  Save,
  Send,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL, authHeaders } from '@/lib/api';
import { tokens } from '@/theme';

export const DEMO_CONTACT_STATUS = {
  new: { label: 'New lead', color: tokens.ink, bgcolor: tokens.inkTint },
  contacted: { label: 'Contacted', color: tokens.amber, bgcolor: tokens.amberTint },
  scheduled: { label: 'Demo scheduled', color: '#0284C7', bgcolor: '#E0F2FE' },
  demo_done: { label: 'Demo done', color: '#7C3AED', bgcolor: '#F3E8FF' },
  converted: { label: 'Converted', color: tokens.green, bgcolor: tokens.greenTint },
  not_interested: { label: 'Not interested', color: tokens.red, bgcolor: tokens.redTint },
  rejected_by_ai: { label: 'Rejected by AI', color: '#9F1239', bgcolor: '#FFE4E6' },
};

export const DEMO_WA_STATUS = {
  not_sent: { label: 'WA: Not sent', color: tokens.muted, bgcolor: '#F3F4F6' },
  sent: { label: 'WA: Prompt sent', color: tokens.amber, bgcolor: tokens.amberTint },
  replied: { label: 'WA: Replied', color: '#0284C7', bgcolor: '#E0F2FE' },
  scheduled: { label: 'WA: Confirmed', color: tokens.green, bgcolor: tokens.greenTint },
  failed: { label: 'WA: Failed', color: tokens.red, bgcolor: tokens.redTint },
  opted_out: { label: 'WA: Opted out', color: tokens.red, bgcolor: tokens.redTint },
};

const formatDateTime = (iso) => {
  if (!iso) return '–';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '–';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
};

// Format a Date/ISO into YYYY-MM-DDTHH:mm in IST for <input type="datetime-local" />
const toIstInputValue = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 16);
};

// Convert YYYY-MM-DDTHH:mm (assumed IST) to an ISO-8601 string with +05:30
const fromIstInputValue = (val) => (val ? `${val}:00+05:30` : null);

export function DemoLeadDrawer({ lead, open, onClose, onUpdated, onDeleted }) {
  const [contactStatus, setContactStatus] = useState('new');
  const [notes, setNotes] = useState('');
  const [scheduledInput, setScheduledInput] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(false);

  const [saving, setSaving] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    if (lead) {
      setContactStatus(lead.contactStatus || 'new');
      setNotes(lead.contactNotes || '');
      setScheduledInput(toIstInputValue(lead.scheduledAt));
      setMeetingUrl(lead.meetingUrl || '');
      setNotifyWhatsapp(false);
      setReplyText('');
      setSaveError(null);
    }
  }, [lead]);

  if (!lead) return null;

  const cleanPhone = (lead.phone || '').replace(/\D/g, '').slice(-10);
  const waUrl = cleanPhone
    ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
        `Hi ${lead.name}, thanks for requesting a CoachOne demo for ${lead.organizationName}. What time works best for a 20-minute walkthrough?`
      )}`
    : null;

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaveError(null);
      const body = {
        contactStatus,
        contactNotes: notes.trim(),
        meetingUrl: meetingUrl.trim(),
        notifyWhatsapp,
        syncCalendar: true,
      };
      const prevInput = toIstInputValue(lead.scheduledAt);
      if (scheduledInput !== prevInput) {
        body.scheduledAt = scheduledInput ? fromIstInputValue(scheduledInput) : null;
      }

      const res = await fetch(`${API_BASE_URL}/demo-requests/admin/${lead._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update lead');

      toast.success('Demo lead updated');
      onUpdated?.(data.data);
    } catch (err) {
      setSaveError(err.message || 'Could not update lead');
      toast.error(err.message || 'Could not update lead');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTemplate = async () => {
    try {
      setSendingTemplate(true);
      const res = await fetch(`${API_BASE_URL}/demo-requests/admin/${lead._id}/whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ mode: 'template' }),
      });
      const data = await res.json();
      if (data.data) onUpdated?.(data.data);
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not send WhatsApp prompt');
      toast.success('WhatsApp scheduling prompt sent');
    } catch (err) {
      toast.error(err.message || 'Failed to send WhatsApp prompt');
    } finally {
      setSendingTemplate(false);
    }
  };

  const handleSendText = async (e) => {
    e?.preventDefault();
    if (!replyText.trim()) return;
    try {
      setSendingReply(true);
      const res = await fetch(`${API_BASE_URL}/demo-requests/admin/${lead._id}/whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ mode: 'text', message: replyText.trim() }),
      });
      const data = await res.json();
      if (data.data) onUpdated?.(data.data);
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not send message');
      setReplyText('');
      toast.success('WhatsApp message sent');
    } catch (err) {
      toast.error(err.message || 'Failed to send WhatsApp message');
    } finally {
      setSendingReply(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete demo lead for ${lead.name} (${lead.organizationName})?`)) return;
    try {
      setDeleting(true);
      const res = await fetch(`${API_BASE_URL}/demo-requests/admin/${lead._id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete lead');
      toast.success('Demo lead deleted');
      onDeleted?.(lead._id);
    } catch (err) {
      toast.error(err.message || 'Could not delete lead');
    } finally {
      setDeleting(false);
    }
  };

  const statusCfg = DEMO_CONTACT_STATUS[contactStatus] || DEMO_CONTACT_STATUS.new;
  const waCfg = DEMO_WA_STATUS[lead.whatsappStatus] || DEMO_WA_STATUS.not_sent;
  const conversation = Array.isArray(lead.whatsappConversation) ? lead.whatsappConversation : [];

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 540, md: 600 },
          maxWidth: '100vw',
          bgcolor: tokens.paper,
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          p: { xs: 2, sm: 2.5 },
          bgcolor: tokens.sheet,
          borderBottom: `1px solid ${tokens.rule}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: '10px',
              bgcolor: tokens.inkTint,
              color: tokens.ink,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <User size={22} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, color: tokens.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {lead.name}
            </Typography>
            <Typography variant="caption" sx={{ color: tokens.muted }}>
              {lead.organizationName} • {lead.audience === 'school' ? 'School' : 'Coaching'}
            </Typography>
          </Box>
        </Box>

        <IconButton onClick={onClose} size="small" aria-label="Close drawer" sx={{ color: tokens.muted, width: 40, height: 40 }}>
          <X size={20} />
        </IconButton>
      </Box>

      {/* Body */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: { xs: 2, sm: 2.5 }, display: 'grid', gap: 2.5 }}>
        {/* Direct Contact Buttons */}
        <Box sx={{ display: 'grid', gridTemplateColumns: cleanPhone ? '1fr 1fr' : '1fr', gap: 1.5 }}>
          {cleanPhone && (
            <Button
              component="a"
              href={`tel:+91${cleanPhone}`}
              variant="outlined"
              startIcon={<Phone size={16} />}
              sx={{ minHeight: 42, borderColor: tokens.rule, color: tokens.ink, textTransform: 'none', fontWeight: 600, bgcolor: tokens.sheet }}
            >
              Call {cleanPhone}
            </Button>
          )}
          {waUrl && (
            <Button
              component="a"
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="contained"
              startIcon={<MessageCircle size={16} />}
              sx={{ minHeight: 42, bgcolor: '#25D366', color: '#fff', textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { bgcolor: '#1EBE5D', boxShadow: 'none' } }}
            >
              Open wa.me
            </Button>
          )}
        </Box>

        {/* Lead Metadata Card */}
        <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'grid', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: tokens.text }}>
              Request details
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.75 }}>
              <Chip size="small" label={lead.audience === 'school' ? 'School' : 'Coaching'} sx={{ fontWeight: 600, bgcolor: tokens.inkTint, color: tokens.ink }} />
              {lead.isPilot && <Chip size="small" label="Free Pilot" sx={{ fontWeight: 600, bgcolor: tokens.amberTint, color: tokens.amber }} />}
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
            <Box>
              <Typography variant="caption" sx={{ color: tokens.muted }}>Organization</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                <Building2 size={14} color={tokens.ink} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: tokens.text }}>{lead.organizationName}</Typography>
              </Box>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: tokens.muted }}>Student count</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                <Users size={14} color={tokens.ink} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: tokens.text }}>{lead.studentBand}</Typography>
              </Box>
            </Box>
            {lead.role && (
              <Box>
                <Typography variant="caption" sx={{ color: tokens.muted }}>Role</Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: tokens.text, mt: 0.25 }}>{lead.role}</Typography>
              </Box>
            )}
            <Box>
              <Typography variant="caption" sx={{ color: tokens.muted }}>Submitted at</Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, color: tokens.text, mt: 0.25 }}>{formatDateTime(lead.createdAt)}</Typography>
            </Box>
          </Box>

          {lead.planText && (
            <Alert severity="info" sx={{ py: 0.5, fontSize: '0.8rem' }}>
              <strong>Selected plan:</strong> {lead.planText}
            </Alert>
          )}
        </Box>

        {/* WhatsApp Automation & Conversation */}
        <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'grid', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: tokens.text }}>
              WhatsApp scheduling thread
            </Typography>
            <Chip size="small" label={waCfg.label} sx={{ fontWeight: 600, fontSize: '0.75rem', color: waCfg.color, bgcolor: waCfg.bgcolor }} />
          </Box>

          {lead.whatsappLastError && (
            <Alert severity="warning" sx={{ py: 0.5, fontSize: '0.8rem' }}>
              {lead.whatsappLastError}
            </Alert>
          )}

          {conversation.length === 0 ? (
            <Typography variant="caption" sx={{ color: tokens.muted }}>
              No WhatsApp messages recorded yet for this lead.
            </Typography>
          ) : (
            <Box sx={{ display: 'grid', gap: 1, maxHeight: 220, overflowY: 'auto', p: 1.25, borderRadius: '8px', bgcolor: tokens.paper, border: `1px solid ${tokens.rule}` }}>
              {conversation.map((m, idx) => {
                const isInbound = m.role === 'inbound';
                return (
                  <Box
                    key={`${m.at || idx}-${idx}`}
                    sx={{
                      justifySelf: isInbound ? 'start' : 'end',
                      maxWidth: '88%',
                      p: 1,
                      borderRadius: '8px',
                      bgcolor: isInbound ? '#fff' : tokens.inkTint,
                      border: `1px solid ${tokens.rule}`,
                    }}
                  >
                    <Typography variant="caption" sx={{ color: tokens.muted, display: 'block', fontSize: '0.7rem', mb: 0.25 }}>
                      {isInbound ? lead.name : (m.role === 'outbound' ? 'Template' : 'Assistant')} • {formatDateTime(m.at)}
                    </Typography>
                    <Typography variant="body2" sx={{ fontSize: '0.82rem', whiteSpace: 'pre-wrap', color: tokens.text }}>
                      {m.text}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              onClick={handleSendTemplate}
              disabled={sendingTemplate}
              startIcon={sendingTemplate ? <CircularProgress size={14} /> : <Send size={14} />}
              sx={{ textTransform: 'none', borderColor: tokens.rule, color: tokens.ink, fontWeight: 600 }}
            >
              {sendingTemplate ? 'Sending...' : 'Send scheduling template'}
            </Button>
          </Box>

          <Box component="form" onSubmit={handleSendText} sx={{ display: 'flex', gap: 1 }}>
            <TextField
              size="small"
              fullWidth
              placeholder="Reply on WhatsApp (works inside 24h after lead replies)..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={sendingReply || !replyText.trim()}
              sx={{ bgcolor: tokens.ink, textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { bgcolor: tokens.inkDark, boxShadow: 'none' } }}
            >
              {sendingReply ? '...' : 'Send'}
            </Button>
          </Box>
        </Box>

        {/* Demo Slot, Google Calendar & CRM Status */}
        <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'grid', gap: 1.75 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: tokens.text }}>
              Demo schedule &amp; CRM
            </Typography>
            <Chip size="small" label={statusCfg.label} sx={{ fontWeight: 600, fontSize: '0.75rem', color: statusCfg.color, bgcolor: statusCfg.bgcolor }} />
          </Box>

          {saveError && <Alert severity="error">{saveError}</Alert>}

          {lead.calendarEventLink && (
            <Button
              component="a"
              href={lead.calendarEventLink}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="outlined"
              startIcon={<Calendar size={14} />}
              endIcon={<ExternalLink size={13} />}
              sx={{ justifySelf: 'start', textTransform: 'none', borderColor: tokens.rule, color: tokens.ink }}
            >
              Open in Google Calendar ({lead.calendarStatus})
            </Button>
          )}

          {!lead.calendarEventLink && lead.scheduledAt && (
            <Typography variant="caption" sx={{ color: tokens.muted }}>
              Calendar sync status: <strong>{lead.calendarStatus || 'none'}</strong>
            </Typography>
          )}

          <TextField
            label="Demo date & time (IST)"
            type="datetime-local"
            size="small"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={scheduledInput}
            onChange={(e) => setScheduledInput(e.target.value)}
          />

          <TextField
            label="Meeting link (optional Zoom / Meet URL)"
            placeholder="https://meet.google.com/..."
            size="small"
            fullWidth
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            InputProps={{ startAdornment: <LinkIcon size={14} style={{ marginRight: 8, color: tokens.muted }} /> }}
          />

          <FormControlLabel
            control={<Checkbox checked={notifyWhatsapp} onChange={(e) => setNotifyWhatsapp(e.target.checked)} size="small" />}
            label={<Typography variant="caption" sx={{ color: tokens.text }}>Also send WhatsApp confirmation when saving a new demo slot</Typography>}
          />

          <FormControl fullWidth size="small">
            <InputLabel id="demo-contact-status-label">Pipeline status</InputLabel>
            <Select
              labelId="demo-contact-status-label"
              value={contactStatus}
              label="Pipeline status"
              onChange={(e) => setContactStatus(e.target.value)}
            >
              {Object.entries(DEMO_CONTACT_STATUS).map(([key, cfg]) => (
                <MenuItem key={key} value={key}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: cfg.color }} />
                    <Typography variant="body2">{cfg.label}</Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            label="Internal notes"
            placeholder="Add notes from call or WhatsApp chat..."
            multiline
            rows={3}
            size="small"
            fullWidth
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <Divider sx={{ borderColor: tokens.rule }} />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5 }}>
            <Button
              variant="outlined"
              color="error"
              onClick={handleDelete}
              disabled={deleting}
              startIcon={<Trash2 size={15} />}
              sx={{ textTransform: 'none', minHeight: 40 }}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>

            <Button
              variant="contained"
              onClick={handleSave}
              disabled={saving}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save size={16} />}
              sx={{
                minHeight: 42,
                bgcolor: tokens.ink,
                color: '#fff',
                fontWeight: 600,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { bgcolor: tokens.inkDark, boxShadow: 'none' },
              }}
            >
              {saving ? 'Saving...' : 'Save changes'}
            </Button>
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
}
