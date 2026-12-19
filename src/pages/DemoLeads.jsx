// src/pages/DemoLeads.jsx
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  MessageCircle,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { API_BASE_URL, authHeaders } from '@/lib/api';
import { tokens } from '@/theme';
import { DEMO_CONTACT_STATUS, DEMO_WA_STATUS, DemoLeadDrawer } from './demo-leads/DemoLeadDrawer';

const fmt = (n) => Number(n || 0).toLocaleString('en-IN');

const formatDate = (iso) => {
  if (!iso) return '–';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '–';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
};

export default function DemoLeads() {
  const [leads, setLeads] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [integrations, setIntegrations] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [contactStatusFilter, setContactStatusFilter] = useState('all');
  const [whatsappFilter, setWhatsappFilter] = useState('all');
  const [scheduledFilter, setScheduledFilter] = useState('all');
  const [sort, setSort] = useState('-createdAt');

  const [selectedLead, setSelectedLead] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sort,
      });
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      if (audienceFilter !== 'all') params.set('audience', audienceFilter);
      if (contactStatusFilter !== 'all') params.set('contactStatus', contactStatusFilter);
      if (whatsappFilter !== 'all') params.set('whatsappStatus', whatsappFilter);
      if (scheduledFilter !== 'all') params.set('scheduled', scheduledFilter);

      const res = await fetch(`${API_BASE_URL}/demo-requests/admin?${params.toString()}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to fetch demo leads');

      setLeads(data.leads || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setError(err.message || 'Could not load demo leads');
    } finally {
      setLoading(false);
    }
  }, [page, limit, sort, appliedSearch, audienceFilter, contactStatusFilter, whatsappFilter, scheduledFilter, refreshKey]);

  const fetchStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const params = new URLSearchParams();
      if (audienceFilter !== 'all') params.set('audience', audienceFilter);
      const res = await fetch(`${API_BASE_URL}/demo-requests/admin/stats?${params.toString()}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) setStats(data.stats);
    } catch {
      // non-fatal
    } finally {
      setStatsLoading(false);
    }
  }, [audienceFilter, refreshKey]);

  const fetchIntegrations = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/demo-requests/admin/integrations`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) setIntegrations(data.data);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);
  useEffect(() => { fetchStats(); }, [fetchStats]);
  useEffect(() => { fetchIntegrations(); }, [fetchIntegrations]);

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    setPage(1);
    setAppliedSearch(search);
  };

  const hasActiveFilters =
    appliedSearch.trim() !== '' ||
    audienceFilter !== 'all' ||
    contactStatusFilter !== 'all' ||
    whatsappFilter !== 'all' ||
    scheduledFilter !== 'all';

  const handleResetFilters = () => {
    setSearch('');
    setAppliedSearch('');
    setAudienceFilter('all');
    setContactStatusFilter('all');
    setWhatsappFilter('all');
    setScheduledFilter('all');
    setSort('-createdAt');
    setPage(1);
  };

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const params = new URLSearchParams({ format: 'csv', sort });
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      if (audienceFilter !== 'all') params.set('audience', audienceFilter);
      if (contactStatusFilter !== 'all') params.set('contactStatus', contactStatusFilter);
      if (whatsappFilter !== 'all') params.set('whatsappStatus', whatsappFilter);
      if (scheduledFilter !== 'all') params.set('scheduled', scheduledFilter);

      const res = await fetch(`${API_BASE_URL}/demo-requests/admin?${params.toString()}`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Failed to export CSV');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `demo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Demo leads CSV exported');
    } catch (err) {
      toast.error(err.message || 'CSV export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleUpdated = (doc) => {
    setLeads((prev) => prev.map((r) => (r._id === doc._id ? { ...r, ...doc } : r)));
    setSelectedLead(doc);
    setRefreshKey((k) => k + 1);
  };

  const handleDeleted = (deletedId) => {
    setLeads((prev) => prev.filter((r) => r._id !== deletedId));
    setSelectedLead(null);
    setRefreshKey((k) => k + 1);
  };

  return (
    <Box sx={{ display: 'grid', gap: 3, pb: 6 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'flex-start' }, justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600, color: tokens.text }}>
            Book demo leads
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Manage school and coaching demo requests from enevorlabs.com/book-demo, WhatsApp scheduling replies, and calendar bookings.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            onClick={() => setRefreshKey((k) => k + 1)}
            disabled={loading}
            startIcon={<RefreshCw size={16} />}
            sx={{ minHeight: 42, borderColor: tokens.rule, color: tokens.text, textTransform: 'none', bgcolor: tokens.sheet }}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            onClick={handleExportCsv}
            disabled={exporting || total === 0}
            startIcon={exporting ? <CircularProgress size={16} color="inherit" /> : <Download size={16} />}
            sx={{ minHeight: 42, bgcolor: tokens.ink, color: '#fff', fontWeight: 600, textTransform: 'none', boxShadow: 'none', '&:hover': { bgcolor: tokens.inkDark, boxShadow: 'none' } }}
          >
            {exporting ? 'Exporting...' : 'Export CSV'}
          </Button>
        </Box>
      </Box>

      {/* Integration Status Banner */}
      {integrations && !integrations.googleCalendar?.configured && (
        <Alert severity="info" sx={{ borderRadius: '10px' }}>
          <strong>Google Calendar sync is waiting for setup:</strong> share your Google Calendar with{' '}
          <code>{integrations.googleCalendar?.serviceAccountEmail || 'your service account email'}</code>{' '}
          (<em>Make changes to events</em>) and set <code>GOOGLE_CALENDAR_ID</code> in <code>exambro-api/.env</code>.
          Leads and WhatsApp scheduling replies still work and save to MongoDB.
        </Alert>
      )}

      {/* KPI Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
        <Box sx={{ p: 2.5, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '10px', bgcolor: tokens.inkTint, color: tokens.ink, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Users size={22} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: tokens.muted, fontWeight: 500 }}>Total demo leads</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: tokens.text, lineHeight: 1.2 }}>
              {statsLoading ? <Skeleton width={50} /> : fmt(stats?.total ?? total)}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ p: 2.5, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '10px', bgcolor: tokens.amberTint, color: tokens.amber, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Clock size={22} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: tokens.muted, fontWeight: 500 }}>New / Contacted</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: tokens.text, lineHeight: 1.2 }}>
              {statsLoading ? <Skeleton width={40} /> : fmt((stats?.byContactStatus?.new ?? 0) + (stats?.byContactStatus?.contacted ?? 0))}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ p: 2.5, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '10px', bgcolor: '#E0F2FE', color: '#0284C7', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Calendar size={22} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: tokens.muted, fontWeight: 500 }}>Demos scheduled</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: tokens.text, lineHeight: 1.2 }}>
              {statsLoading ? <Skeleton width={40} /> : fmt(stats?.scheduledCount ?? 0)}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ p: 2.5, borderRadius: '12px', bgcolor: tokens.sheet, border: `1px solid ${tokens.rule}`, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '10px', bgcolor: tokens.greenTint, color: tokens.green, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <CheckCircle2 size={22} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: tokens.muted, fontWeight: 500 }}>Converted</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: tokens.text, lineHeight: 1.2 }}>
              {statsLoading ? <Skeleton width={40} /> : fmt(stats?.byContactStatus?.converted ?? 0)}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Filters + Table Panel */}
      <Panel>
        <PanelHeader
          title="Demo requests"
          description={
            stats
              ? `${fmt(stats.byAudience?.school ?? 0)} schools • ${fmt(stats.byAudience?.coaching ?? 0)} coaching institutes • ${fmt(stats.repliedCount ?? 0)} replied on WhatsApp`
              : 'Filter leads by audience, WhatsApp status, or scheduled demos'
          }
          action={
            hasActiveFilters && (
              <Button size="small" startIcon={<RotateCcw size={14} />} onClick={handleResetFilters} sx={{ textTransform: 'none', color: tokens.muted }}>
                Reset filters
              </Button>
            )
          }
        />

        {/* Filter Bar */}
        <Box sx={{ p: 2, borderBottom: `1px solid ${tokens.rule}`, display: 'grid', gap: 1.5 }}>
          <Box component="form" onSubmit={handleSearchSubmit} sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Search name, phone, school/institute..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flex: '1 1 260px' }}
              InputProps={{
                startAdornment: <InputAdornment position="start"><Search size={16} color={tokens.muted} /></InputAdornment>,
                endAdornment: search && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => { setSearch(''); setAppliedSearch(''); setPage(1); }}>
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button type="submit" variant="outlined" sx={{ textTransform: 'none', borderColor: tokens.rule, color: tokens.ink, fontWeight: 600 }}>
              Search
            </Button>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' }, gap: 1.5 }}>
            <FormControl size="small">
              <InputLabel>Audience</InputLabel>
              <Select value={audienceFilter} label="Audience" onChange={(e) => { setAudienceFilter(e.target.value); setPage(1); }}>
                <MenuItem value="all">All audiences</MenuItem>
                <MenuItem value="school">School</MenuItem>
                <MenuItem value="coaching">Coaching institute</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Pipeline status</InputLabel>
              <Select value={contactStatusFilter} label="Pipeline status" onChange={(e) => { setContactStatusFilter(e.target.value); setPage(1); }}>
                <MenuItem value="all">All statuses</MenuItem>
                {Object.entries(DEMO_CONTACT_STATUS).map(([k, cfg]) => (
                  <MenuItem key={k} value={k}>{cfg.label}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>WhatsApp</InputLabel>
              <Select value={whatsappFilter} label="WhatsApp" onChange={(e) => { setWhatsappFilter(e.target.value); setPage(1); }}>
                <MenuItem value="all">All WA states</MenuItem>
                {Object.entries(DEMO_WA_STATUS).map(([k, cfg]) => (
                  <MenuItem key={k} value={k}>{cfg.label.replace('WA: ', '')}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Demo slot</InputLabel>
              <Select value={scheduledFilter} label="Demo slot" onChange={(e) => { setScheduledFilter(e.target.value); setPage(1); }}>
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="yes">Scheduled</MenuItem>
                <MenuItem value="no">Not scheduled</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small">
              <InputLabel>Sort</InputLabel>
              <Select value={sort} label="Sort" onChange={(e) => { setSort(e.target.value); setPage(1); }}>
                <MenuItem value="-createdAt">Newest first</MenuItem>
                <MenuItem value="createdAt">Oldest first</MenuItem>
                <MenuItem value="scheduledAt">Upcoming demos</MenuItem>
                <MenuItem value="name">Name (A-Z)</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>
        )}

        {loading ? (
          <Box sx={{ p: 4, display: 'grid', placeItems: 'center', gap: 1.5 }}>
            <CircularProgress size={28} />
            <Typography variant="body2" color="text.secondary">Loading demo leads...</Typography>
          </Box>
        ) : leads.length === 0 ? (
          <Box sx={{ p: 5, textAlign: 'center' }}>
            <Typography variant="h6" sx={{ fontWeight: 600, color: tokens.text }}>No demo leads found</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {hasActiveFilters ? 'Try clearing some filters.' : 'Submissions from enevorlabs.com/book-demo will appear here.'}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: tokens.paper }}>
                  <TableCell sx={{ fontWeight: 600, py: 1.5 }}>Lead</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 1.5 }}>Organization</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 1.5 }}>Audience &amp; Size</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 1.5 }}>WhatsApp</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 1.5 }}>Scheduled Slot</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 1.5 }}>Status</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, py: 1.5 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {leads.map((lead) => {
                  const statusCfg = DEMO_CONTACT_STATUS[lead.contactStatus] || DEMO_CONTACT_STATUS.new;
                  const waCfg = DEMO_WA_STATUS[lead.whatsappStatus] || DEMO_WA_STATUS.not_sent;
                  return (
                    <TableRow
                      key={lead._id}
                      hover
                      onClick={() => setSelectedLead(lead)}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell sx={{ py: 1.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: tokens.text }}>{lead.name}</Typography>
                        <Typography variant="caption" sx={{ color: tokens.muted }}>+91 {lead.phone}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 500, color: tokens.text }}>{lead.organizationName}</Typography>
                        {lead.role && <Typography variant="caption" sx={{ color: tokens.muted }}>{lead.role}</Typography>}
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Chip
                          size="small"
                          label={lead.audience === 'school' ? 'School' : 'Coaching'}
                          sx={{ mr: 0.75, fontWeight: 600, fontSize: '0.72rem', bgcolor: tokens.inkTint, color: tokens.ink }}
                        />
                        <Typography variant="caption" sx={{ color: tokens.muted }}>{lead.studentBand}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Chip
                          size="small"
                          label={waCfg.label.replace('WA: ', '')}
                          sx={{ fontWeight: 600, fontSize: '0.72rem', color: waCfg.color, bgcolor: waCfg.bgcolor }}
                        />
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Typography variant="body2" sx={{ color: lead.scheduledAt ? tokens.text : tokens.muted, fontWeight: lead.scheduledAt ? 600 : 400 }}>
                          {lead.scheduledAt ? `${formatDate(lead.scheduledAt)} IST` : 'Not scheduled'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Chip
                          size="small"
                          label={statusCfg.label}
                          sx={{ fontWeight: 600, fontSize: '0.72rem', color: statusCfg.color, bgcolor: statusCfg.bgcolor }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ py: 1.5 }} onClick={(e) => e.stopPropagation()}>
                        <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
                          <Tooltip title="Call">
                            <IconButton size="small" component="a" href={`tel:+91${lead.phone}`}>
                              <Phone size={15} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Open in wa.me">
                            <IconButton
                              size="small"
                              component="a"
                              href={`https://wa.me/91${lead.phone}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              sx={{ color: '#16A34A' }}
                            >
                              <MessageCircle size={15} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Manage lead">
                            <IconButton size="small" onClick={() => setSelectedLead(lead)}>
                              <Eye size={15} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}

        {/* Pagination */}
        <Box sx={{ p: 2, borderTop: `1px solid ${tokens.rule}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="caption" color="text.secondary">
              Showing {leads.length} of {fmt(total)} leads
            </Typography>
            <Select size="small" value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} sx={{ height: 32, fontSize: '0.8rem' }}>
              {[25, 50, 100].map((n) => <MenuItem key={n} value={n}>{n} / page</MenuItem>)}
            </Select>
          </Box>
          <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" size="small" />
        </Box>
      </Panel>

      <DemoLeadDrawer
        lead={selectedLead}
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        onUpdated={handleUpdated}
        onDeleted={handleDeleted}
      />
    </Box>
  );
}
