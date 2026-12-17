// src/pages/Team.jsx
import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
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
import { Ban, Check, Copy, KeyRound, LogOut, MoreHorizontal, Pencil, Search, ShieldCheck, UserMinus, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { useAuth } from '@/lib/auth-context';
import { sendJson, useResource, getJson } from '@/lib/useResource';
import { tokens } from '@/theme';

const formatDate = (iso) => {
  if (!iso) return '–';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '–' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const dialogPaper = { sx: { borderRadius: '14px', border: `1px solid ${tokens.rule}`, p: 1 } };

// What each action does, in the words used on the button, the confirmation and the toast.
const ACTIONS = {
  reset: {
    title: 'Reset password',
    confirm: 'Reset password',
    done: 'Password reset',
    body: (u) => `${u.name} will be signed out everywhere and must sign in with a new temporary password. Their current password stops working now.`,
    run: (u) => sendJson('POST', `/admin/users/${u._id}/reset-password`),
  },
  signout: {
    title: 'Sign out everywhere',
    confirm: 'Sign out',
    done: 'Signed out',
    body: (u) => `Every device ${u.name} is signed in on will be signed out. Their password stays the same.`,
    run: (u) => sendJson('POST', `/admin/users/${u._id}/sign-out`),
  },
  disable: {
    title: 'Revoke access',
    confirm: 'Revoke access',
    done: 'Access revoked',
    danger: true,
    body: (u) => `${u.name} will be signed out now and cannot sign in until you restore access.`,
    run: (u) => sendJson('POST', `/admin/users/${u._id}/disable`),
  },
  enable: {
    title: 'Restore access',
    confirm: 'Restore access',
    done: 'Access restored',
    body: (u) => `${u.name} will be able to sign in again with their current password.`,
    run: (u) => sendJson('POST', `/admin/users/${u._id}/enable`),
  },
  demote: {
    title: 'Remove admin role',
    confirm: 'Remove admin role',
    done: 'Admin role removed',
    danger: true,
    body: (u) => `${u.name} will be signed out and lose all admin access. Their account stays as a student account.`,
    run: (u) => sendJson('PATCH', `/admin/users/${u._id}`, { role: 'student' }),
  },
};

function CopyField({ label, value }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy. Select the text and copy it by hand.');
    }
  };
  return (
    <TextField
      label={label}
      value={value}
      fullWidth
      InputProps={{
        readOnly: true,
        sx: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', letterSpacing: 0.5 },
        endAdornment: (
          <InputAdornment position="end">
            <Tooltip title={copied ? 'Copied' : 'Copy'}>
              <IconButton onClick={copy} aria-label={`Copy ${label.toLowerCase()}`} edge="end">
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </IconButton>
            </Tooltip>
          </InputAdornment>
        ),
      }}
    />
  );
}

// Shown once after creating an admin or resetting a password. The server never returns it again.
function PasswordDialog({ result, onClose }) {
  if (!result) return null;
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth PaperProps={dialogPaper}>
      <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{result.title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <Typography variant="body2" color="text.secondary">
          Share this temporary password with {result.user.name} privately. It is shown only once, so copy it before you close this window.
        </Typography>
        <CopyField label="Email" value={result.user.email} />
        <CopyField label="Temporary password" value={result.password} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="contained" onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
}

function ConfirmDialog({ action, user, busy, error, onCancel, onConfirm }) {
  if (!action) return null;
  const a = ACTIONS[action];
  return (
    <Dialog open onClose={busy ? undefined : onCancel} maxWidth="xs" fullWidth PaperProps={dialogPaper}>
      <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{a.title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <Typography variant="body2" color="text.secondary">{a.body(user)}</Typography>
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button variant="contained" color={a.danger ? 'error' : 'primary'} onClick={onConfirm} disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}>
          {a.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Add a new admin, or rename an existing one (when `user` is set).
function AdminFormDialog({ open, user, onClose, onSaved }) {
  const editing = Boolean(user);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = editing
        ? await sendJson('PATCH', `/admin/users/${user._id}`, { name })
        : await sendJson('POST', '/admin/users', { name, email });
      onSaved(res, editing);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth PaperProps={dialogPaper}>
      <form onSubmit={submit}>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{editing ? 'Rename admin' : 'Add admin'}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: 1 }}>
          {!editing && (
            <Typography variant="body2" color="text.secondary">
              The new admin gets a temporary password that you share with them. They sign in at this portal with their email.
            </Typography>
          )}
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus required fullWidth disabled={busy} />
          {!editing && (
            <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required fullWidth disabled={busy} />
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy || name.trim().length < 2}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}>
            {editing ? 'Save name' : 'Add admin'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function StatusChip({ user }) {
  if (user.isDisabled) return <Chip size="small" icon={<Ban size={14} />} label="Access revoked" sx={{ bgcolor: tokens.redTint, color: tokens.red, '& svg': { color: tokens.red } }} />;
  return <Chip size="small" icon={<ShieldCheck size={14} />} label="Active" sx={{ bgcolor: tokens.greenTint, color: tokens.green, '& svg': { color: tokens.green } }} />;
}

export default function Team() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const [list, reload] = useResource((signal) => getJson('/admin/users', signal), []);
  const [menu, setMenu] = useState(null); // { anchor, user }
  const [pending, setPending] = useState(null); // { action, user }
  const [form, setForm] = useState(null); // { user? }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [secret, setSecret] = useState(null);

  const rows = useMemo(() => {
    const all = Array.isArray(list.data) ? list.data : [];
    const q = search.trim().toLowerCase();
    return q ? all.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : all;
  }, [list.data, search]);

  const isSelf = (u) => String(u._id) === String(me?.userId);
  const isLocked = (u) => isSelf(u) || u.role === 'superadmin';

  const openMenu = (e, u) => setMenu({ anchor: e.currentTarget, user: u });
  const closeMenu = () => setMenu(null);
  const choose = (action) => {
    setPending({ action, user: menu.user });
    setActionError('');
    closeMenu();
  };

  const confirm = async () => {
    const { action, user } = pending;
    setBusy(true);
    setActionError('');
    try {
      const res = await ACTIONS[action].run(user);
      setPending(null);
      toast.success(`${ACTIONS[action].done}: ${user.name}`);
      if (action === 'reset') setSecret({ title: 'New temporary password', user, password: res.temporaryPassword });
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saved = (res, editing) => {
    setForm(null);
    reload();
    if (editing) {
      toast.success(`Name saved: ${res.data.name}`);
    } else {
      toast.success(`Admin added: ${res.data.name}`);
      setSecret({ title: 'Admin added', user: res.data, password: res.temporaryPassword });
    }
  };

  const loading = list.status === 'loading' && !list.data;

  return (
    <Box sx={{ display: 'grid', gap: 3.5, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h4" component="h1">Admin team</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            People who can sign in to this portal. Revoking access signs them out straight away.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<UserPlus size={18} />} onClick={() => setForm({})}>Add admin</Button>
      </Box>

      <Panel>
        <PanelHeader
          title="Admins"
          description={list.data ? `${list.data.filter((u) => !u.isDisabled).length} active of ${list.data.length}` : undefined}
          action={
            <TextField
              size="small"
              placeholder="Search name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              inputProps={{ 'aria-label': 'Search admins' }}
              InputProps={{ startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> }}
              sx={{ width: { xs: '100%', sm: 280 } }}
            />
          }
        />

        {list.status === 'error' ? (
          <Box sx={{ p: 3 }}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={reload}>Try again</Button>}>
              Could not load the admin team. Check that the API is running, then try again.
            </Alert>
          </Box>
        ) : loading ? (
          <Box sx={{ p: 3, display: 'grid', gap: 1.5 }}>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={44} />)}
          </Box>
        ) : rows.length === 0 ? (
          <Box sx={{ p: 5, textAlign: 'center' }}>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              {search ? 'No admin matches this search.' : 'No admins yet.'}
            </Typography>
            {!search && <Button variant="contained" onClick={() => setForm({})}>Add admin</Button>}
          </Box>
        ) : (
          <Box sx={{ overflowX: 'auto', opacity: list.status === 'loading' ? 0.6 : 1 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last active</TableCell>
                  <TableCell>Added</TableCell>
                  <TableCell align="right" sx={{ width: 64 }}><Box component="span" sx={{ position: 'absolute', left: -9999 }}>Actions</Box></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((u) => (
                  <TableRow key={u._id} hover sx={{ opacity: u.isDisabled ? 0.75 : 1 }}>
                    <TableCell sx={{ maxWidth: 320 }}>
                      <Typography noWrap sx={{ fontWeight: 600 }} title={u.name}>
                        {u.name}
                        {isSelf(u) && <Typography component="span" color="text.secondary" sx={{ fontWeight: 400 }}> (you)</Typography>}
                        {u.role === 'superadmin' && <Typography component="span" color="text.secondary" sx={{ fontWeight: 400 }}> (superadmin)</Typography>}
                      </Typography>
                      <Typography noWrap variant="body2" color="text.secondary" title={u.email}>{u.email}</Typography>
                    </TableCell>
                    <TableCell><StatusChip user={u} /></TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(u.lastActivityDate)}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(u.createdAt)}</TableCell>
                    <TableCell align="right">
                      {isLocked(u) ? (
                        <Tooltip title={isSelf(u) ? 'You cannot change your own account here' : 'Superadmin accounts cannot be changed here'}>
                          <span><IconButton disabled aria-label={`Actions for ${u.name}`}><MoreHorizontal size={18} /></IconButton></span>
                        </Tooltip>
                      ) : (
                        <IconButton onClick={(e) => openMenu(e, u)} aria-label={`Actions for ${u.name}`}><MoreHorizontal size={18} /></IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Panel>

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={closeMenu}>
        <MenuItem onClick={() => { setForm({ user: menu.user }); closeMenu(); }}><Pencil size={16} style={{ marginRight: 12 }} />Rename</MenuItem>
        <MenuItem onClick={() => choose('reset')}><KeyRound size={16} style={{ marginRight: 12 }} />Reset password</MenuItem>
        <MenuItem onClick={() => choose('signout')}><LogOut size={16} style={{ marginRight: 12 }} />Sign out everywhere</MenuItem>
        {menu?.user.isDisabled ? (
          <MenuItem onClick={() => choose('enable')}><ShieldCheck size={16} style={{ marginRight: 12 }} />Restore access</MenuItem>
        ) : (
          <MenuItem onClick={() => choose('disable')} sx={{ color: tokens.red }}><Ban size={16} style={{ marginRight: 12 }} />Revoke access</MenuItem>
        )}
        <MenuItem onClick={() => choose('demote')} sx={{ color: tokens.red }}><UserMinus size={16} style={{ marginRight: 12 }} />Remove admin role</MenuItem>
      </Menu>

      <ConfirmDialog action={pending?.action} user={pending?.user} busy={busy} error={actionError} onCancel={() => setPending(null)} onConfirm={confirm} />
      {form && <AdminFormDialog open user={form.user} onClose={() => setForm(null)} onSaved={saved} />}
      <PasswordDialog result={secret} onClose={() => setSecret(null)} />
    </Box>
  );
}
