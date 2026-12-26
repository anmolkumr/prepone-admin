// Edit one draft, see it on the phone preview, then publish.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, IconButton, TextField, Typography } from '@mui/material';
import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, PanelHeader } from '@/components/Panel';
import { cleanBody, clean, darkFromLight, emptyBody, LABELS, TEMPLATES, title } from '@/lib/experience';
import BlockEditor from './BlockEditor';
import Campaign from './Campaign';
import SurveyBuilder from './SurveyBuilder';
import Walkthrough from './Walkthrough';
import Preview from './Preview';
import { ActionField, Audience, Color, Image, Num, Select, Text2, When } from './fields';
import { xp } from './api';

const COLOURS = [['primary', 'Main colour'], ['secondary', 'Second colour'], ['background', 'Background'], ['surface', 'Cards']];

function Theme({ body, set }) {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Text2 label="Greeting on Home" value={body.greeting} onChange={(greeting) => set({ greeting })} />
      {['light', 'dark'].map((mode) => (
        <Box key={mode}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
            <Typography variant="subtitle2">{title(mode)} mode</Typography>
            {mode === 'dark' && <Button size="small" onClick={() => set({ dark: { ...body.dark, ...darkFromLight(body.light) } })}>Suggest from light</Button>}
          </Box>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {COLOURS.map(([k, label]) => (
              <Color key={k} label={label} value={body[mode]?.[k]} onChange={(v) => set({ [mode]: { ...body[mode], [k]: v } })} />
            ))}
          </Box>
        </Box>
      ))}
      <Typography variant="subtitle2">Pictures (optional)</Typography>
      <Image label="Logo, shown instead of the PrepOne name" value={body.assets?.logo} onChange={(logo) => set({ assets: { ...body.assets, logo } })} />
      <Image label="Picture behind the top of Home" value={body.assets?.homeBackground} onChange={(homeBackground) => set({ assets: { ...body.assets, homeBackground } })} />
      <Image label="Animation (Lottie JSON), plays once on Home" accept=".json,application/json" value={body.assets?.animation} onChange={(animation) => set({ assets: { ...body.assets, animation } })} />
      {!clean(body.dark) && clean(body.light) && <Alert severity="info">Without dark colours, students using dark mode keep the normal colours.</Alert>}
    </Box>
  );
}

function Navigation({ body, set }) {
  const tabs = (body.tabs || []).map((t) => t.id);
  const all = [...tabs, ...Object.keys(LABELS.tabs).filter((id) => !tabs.includes(id))];
  const save = (ids) => set({ tabs: ids.map((id) => ({ id })) });
  const shift = (i, by) => { const next = [...tabs]; const [m] = next.splice(i, 1); next.splice(i + by, 0, m); save(next); };
  return (
    <Box>
      {all.map((id) => {
        const i = tabs.indexOf(id);
        return (
          <Box key={id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FormControlLabel
              sx={{ flex: 1 }} label={LABELS.tabs[id]}
              control={<Checkbox checked={i >= 0} disabled={id === 'home'} onChange={(e) => save(e.target.checked ? [...tabs, id] : tabs.filter((t) => t !== id))} />}
            />
            <IconButton size="small" aria-label={`Move ${LABELS.tabs[id]} left`} disabled={i <= 0} onClick={() => shift(i, -1)}><ArrowUp size={14} /></IconButton>
            <IconButton size="small" aria-label={`Move ${LABELS.tabs[id]} right`} disabled={i < 0 || i === tabs.length - 1} onClick={() => shift(i, 1)}><ArrowDown size={14} /></IconButton>
          </Box>
        );
      })}
      <Typography variant="body2" color="text.secondary">Two to five tabs. Home always stays.</Typography>
    </Box>
  );
}

function Message({ body, set, registry, pages, surveys }) {
  const actions = body.actions || [];
  const action = (i, patch) => {
    const next = [...actions];
    next[i] = { ...next[i], ...patch };
    set({ actions: next });
  };
  const freq = (patch) => set({ frequency: { ...body.frequency, ...patch } });
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {body.format === 'inbox' && <Alert severity="info">Waits in the app’s notification list, with a dot on the bell. The first button’s action runs when the student taps it.</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Select label="Shown as" value={body.format} onChange={(format) => set({ format })} options={registry.messageFormats} />
        <Select label="Shown on" value={body.placement} onChange={(placement) => set({ placement })} options={registry.placements} />
        <FormControlLabel label="Student can close it" control={<Checkbox checked={body.dismissible !== false} onChange={(e) => set({ dismissible: e.target.checked })} />} />
      </Box>
      {body.format === 'banner' && body.placement !== 'home' && <Alert severity="warning">Banners only show on Home.</Alert>}
      <Text2 label="Title" value={body.title} onChange={(t) => set({ title: t })} />
      <Text2 label="Message" multiline value={body.body} onChange={(t) => set({ body: t })} />
      <Image label="Image" value={body.image} onChange={(image) => set({ image })} />
      {[0, 1].map((i) => (i <= actions.length ? (
        <Box key={i} sx={{ display: 'grid', gap: 1 }}>
          <Typography variant="subtitle2">Button {i + 1} (optional)</Typography>
          <Text2 label="Button text" value={actions[i]?.label} onChange={(label) => action(i, { label })} />
          <ActionField value={actions[i]?.action} onChange={(a) => action(i, { action: a })} registry={registry} pages={pages} surveys={surveys} />
        </Box>
      ) : null))}
      <Typography variant="subtitle2">How often</Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Num label="Times a day" min={1} max={20} value={body.frequency?.perDay} onChange={(perDay) => freq({ perDay })} />
        <Num label="Times in total" min={1} max={100} value={body.frequency?.lifetime} onChange={(lifetime) => freq({ lifetime })} />
        <Num label="Hours between" min={0} max={720} value={body.frequency?.cooldownHours} onChange={(cooldownHours) => freq({ cooldownHours })} />
      </Box>
      <Typography variant="body2" color="text.secondary">Left empty: a popup shows once a day; a banner stays until closed.</Typography>
    </Box>
  );
}

export default function EntryEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const template = useLocation().state?.template;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null); // { body, audience, startsAt, endsAt, priority }
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(null); // { publishAt, note }

  useEffect(() => {
    let live = true;
    Promise.all([xp.get(`/entries/${id}`), xp.get('/registry'), xp.get('/entries?type=page'), xp.get('/entries?type=survey')])
      .then(([one, registry, pages, surveys]) => {
        if (!live) return;
        const { entry } = one;
        const draft = entry.draft || {};
        setData({ entry, registry, pages: pages.entries, surveys: surveys.entries });
        setForm({ audience: null, startsAt: null, endsAt: null, priority: 0, ...draft, body: { ...emptyBody(entry.type), ...(!entry.draft && TEMPLATES[template]?.body), ...draft.body } });
        setDirty(!entry.draft);
      })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [id, template]);

  useEffect(() => {
    const warn = (e) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (error) return <Alert severity="error">Could not load this design: {error}</Alert>;
  if (!form) return <CircularProgress />;

  const { entry, registry, pages, surveys } = data;
  const change = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };
  const set = (patch) => change({ body: { ...form.body, ...patch } });

  const save = async () => {
    const draft = {
      body: cleanBody(entry.type, form.body),
      audience: clean(form.audience) || null,
      startsAt: form.startsAt,
      endsAt: form.endsAt,
      priority: form.priority || 0,
    };
    const r = await xp.send('PATCH', `/entries/${id}`, { draft, revision: data.entry.draftRevision });
    setData((d) => ({ ...d, entry: r.entry }));
    setDirty(false);
  };

  const run = async (work, done) => {
    setBusy(true);
    try {
      await work();
      toast.success(done);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const reloadEntry = async () => {
    const one = await xp.get(`/entries/${id}`);
    setData((d) => ({ ...d, entry: one.entry }));
  };

  const publish = () => run(async () => {
    if (dirty) await save();
    await xp.send('POST', '/releases', { entryIds: [id], publishAt: publishing.publishAt || undefined, note: publishing.note });
    setPublishing(null);
    await reloadEntry();
  }, publishing?.publishAt ? 'Scheduled' : 'Published. Apps pick it up when next opened.');

  const unpublish = () => run(async () => {
    await xp.send('POST', '/releases', { unpublishIds: [id] });
    await reloadEntry();
  }, 'Taken down');

  const remove = () => run(async () => {
    await xp.send('DELETE', `/entries/${id}`);
    setDirty(false);
    navigate(`/experience?type=${entry.type}`);
  }, 'Deleted');

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <IconButton aria-label="Back to app design" onClick={() => navigate(`/experience?type=${entry.type}`)}><ArrowLeft size={18} /></IconButton>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" component="h1">{entry.name || title(entry.key)}</Typography>
          <Typography variant="body2" color="text.secondary">{entry.liveVersion ? `Version ${entry.liveVersion} is live` : 'Not published'}{dirty ? ', unsaved changes' : ''}</Typography>
        </Box>
        {(entry.type === 'survey' || entry.type === 'campaign') && <Button onClick={() => navigate(`/experience/results/${id}`)}>Results</Button>}
        {entry.liveVersion ? <Button color="error" disabled={busy} onClick={unpublish}>Take down</Button> : <Button color="error" disabled={busy} onClick={remove}>Delete</Button>}
        <Button variant="outlined" disabled={busy || !dirty} onClick={() => run(save, 'Draft saved')}>Save draft</Button>
        <Button variant="contained" disabled={busy} onClick={() => setPublishing({ publishAt: null, note: '' })}>Publish…</Button>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 376px' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 3 }}>
          <Panel>
            <PanelHeader title="Design" />
            <Box sx={{ p: 3 }}>
              {entry.type === 'theme' && <Theme body={form.body} set={set} />}
              {entry.type === 'navigation' && <Navigation body={form.body} set={set} />}
              {entry.type === 'message' && <Message body={form.body} set={set} registry={registry} pages={pages} surveys={surveys} />}
              {entry.type === 'walkthrough' && <Walkthrough body={form.body} set={set} anchors={registry.anchors} tabs={registry.tabs} />}
              {entry.type === 'survey' && <SurveyBuilder body={form.body} set={set} questionTypes={registry.questionTypes} />}
              {entry.type === 'campaign' && <Campaign body={form.body} set={set} registry={registry} pages={pages} surveys={surveys} />}
              {entry.type === 'layout' && <BlockEditor native nodes={form.body.sections || []} onChange={(sections) => set({ sections })} registry={registry} pages={pages} surveys={surveys} />}
              {entry.type === 'page' && (
                <Box sx={{ display: 'grid', gap: 2 }}>
                  <Text2 label="Page title" value={form.body.title} onChange={(t) => set({ title: t })} />
                  <BlockEditor nodes={form.body.blocks || []} onChange={(blocks) => set({ blocks })} registry={registry} pages={pages} surveys={surveys} />
                </Box>
              )}
            </Box>
          </Panel>
          <Panel>
            <PanelHeader title="Who sees it and when" description="Leave everything empty for every student, from now, with no end." />
            <Box sx={{ p: 3, display: 'grid', gap: 2 }}>
              <Audience value={form.audience} onChange={(audience) => change({ audience })} />
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <When label="Starts" value={form.startsAt} onChange={(startsAt) => change({ startsAt })} />
                <When label="Ends" value={form.endsAt} onChange={(endsAt) => change({ endsAt })} />
                <Num label="Priority (0 to 100)" min={0} max={100} value={form.priority} onChange={(priority) => change({ priority })} />
              </Box>
            </Box>
          </Panel>
        </Box>
        <Box sx={{ position: { lg: 'sticky' }, top: 16 }}>
          <Preview type={entry.type} body={form.body} />
        </Box>
      </Box>

      <Dialog open={!!publishing} onClose={() => setPublishing(null)} fullWidth maxWidth="xs">
        <DialogTitle>Publish {entry.name || entry.key}?</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <DialogContentText>Students in its audience will see it. You can roll it back from Releases.</DialogContentText>
          <When label="Publish later (optional)" value={publishing?.publishAt} onChange={(publishAt) => setPublishing((p) => ({ ...p, publishAt }))} />
          <TextField size="small" label="Note (optional)" value={publishing?.note || ''} onChange={(e) => setPublishing((p) => ({ ...p, note: e.target.value }))} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPublishing(null)}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={publish}>{publishing?.publishAt ? 'Schedule' : 'Publish now'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
