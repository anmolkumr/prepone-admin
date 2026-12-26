// Pure helpers for the Experience designer. The API (services/experience/schema.js) is the real validator;
// these only shape what the editors hold into what it accepts, and what the preview draws.

export const CONTAINERS = ['section', 'row', 'column', 'grid', 'carousel', 'quick_actions'];

// Which properties each component offers in the editor.
export const PROPS = {
  section: ['title'],
  row: [],
  column: [],
  grid: ['columns'],
  carousel: [],
  quick_actions: ['columns'],
  spacer: ['height'],
  text: ['title', 'style', 'foreground'],
  markdown: ['body'],
  image: ['image', 'aspectRatio', 'title', 'action'],
  icon: ['icon', 'foreground'],
  button: ['label', 'action', 'style'],
  feature_card: ['title', 'subtitle', 'icon', 'image', 'background', 'foreground', 'action'],
  banner: ['title', 'subtitle', 'icon', 'image', 'background', 'foreground', 'action'],
  countdown: ['title', 'until'],
};

export const ICONS = ['book', 'quiz', 'test', 'camera', 'bolt', 'star', 'trophy', 'calendar', 'clock', 'chart', 'gift', 'bell', 'flame', 'lock', 'school', 'people'];

export const LABELS = {
  native: {
    live_quiz: 'Live quiz', exam_hero: 'Exam countdown', predicted_paper: 'Predicted paper', bulbul_insight: 'Bulbul insight',
    streak_rescue: 'Streak rescue', mission: "Today's mission", answer_check: 'Check my answer', tests_practice: 'Test and practice',
    flashcards_due: 'Flashcards due', referral: 'Invite friends', weak_chapters: 'Weak chapters', last_result: 'Last result', institute: 'Coaching institute',
  },
  tabs: { home: 'Home', practice: 'Practice', tests: 'Tests', progress: 'Progress', revise: 'Revise' },
};

export const title = (s) => String(s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const nodeLabel = (node) => {
  if (node.type.startsWith('native.')) return `App: ${LABELS.native[node.type.slice(7)] || node.type.slice(7)}`;
  const text = node.props?.title?.en || node.props?.label?.en;
  return text ? `${title(node.type)}: ${text}` : title(node.type);
};

export function nextId(nodes, type) {
  const used = new Set();
  const walk = (list) => (list || []).forEach((n) => { used.add(n.id); walk(n.children); });
  walk(nodes);
  const stem = type.replace('native.', '').replace(/[^a-z0-9_-]/g, '');
  let i = 1;
  while (used.has(`${stem}-${i}`)) i += 1;
  return `${stem}-${i}`;
}

export function findNode(nodes, id) {
  for (const n of nodes || []) {
    if (n.id === id) return n;
    const child = findNode(n.children, id);
    if (child) return child;
  }
  return null;
}

/** 1 for a top-level node. */
export function depthOf(nodes, id, depth = 1) {
  for (const n of nodes || []) {
    if (n.id === id) return depth;
    const d = depthOf(n.children, id, depth + 1);
    if (d) return d;
  }
  return 0;
}

export const updateNode = (nodes, id, change) => nodes.map((n) => {
  if (n.id === id) return change(n);
  return n.children ? { ...n, children: updateNode(n.children, id, change) } : n;
});

export const removeNode = (nodes, id) => nodes
  .filter((n) => n.id !== id)
  .map((n) => (n.children ? { ...n, children: removeNode(n.children, id) } : n));

export const addNode = (nodes, parentId, node) => (parentId
  ? updateNode(nodes, parentId, (p) => ({ ...p, children: [...(p.children || []), node] }))
  : [...nodes, node]);

/** Moves a node to where `targetId` is, among the same siblings. Other moves are ignored. */
export function moveNode(nodes, id, targetId) {
  const from = nodes.findIndex((n) => n.id === id);
  const to = nodes.findIndex((n) => n.id === targetId);
  if (from >= 0 && to >= 0) {
    const next = [...nodes];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  }
  return nodes.map((n) => (n.children ? { ...n, children: moveNode(n.children, id, targetId) } : n));
}

export function shiftNode(nodes, id, by) {
  const i = nodes.findIndex((n) => n.id === id);
  if (i >= 0) {
    const j = i + by;
    return j < 0 || j >= nodes.length ? nodes : moveNode(nodes, id, nodes[j].id);
  }
  return nodes.map((n) => (n.children ? { ...n, children: shiftNode(n.children, id, by) } : n));
}

// Drops what was left empty, so the API never sees { en: '', hi: '' } or a blank colour. A text with one
// language filled is kept: the API then says which language is missing.
export function clean(value) {
  if (Array.isArray(value)) return value.map(clean).filter((v) => v !== undefined);
  if (value && typeof value === 'object') {
    if (Object.keys(value).every((k) => k === 'en' || k === 'hi') && Object.keys(value).length) {
      const en = (value.en || '').trim() ? value.en : '';
      const hi = (value.hi || '').trim() ? value.hi : '';
      return en || hi ? { en, hi } : undefined;
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const c = clean(v);
      if (c !== undefined) out[k] = c;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return value === '' || value === null || value === undefined ? undefined : value;
}

export function cleanBody(type, body) {
  const out = clean(body) || {};
  // Lists the API requires even when empty.
  if (type === 'layout') out.sections = out.sections || [];
  if (type === 'page') out.blocks = out.blocks || [];
  if (type === 'navigation') out.tabs = out.tabs || [];
  if (type === 'survey') out.questions = out.questions || [];
  if (type === 'walkthrough') out.steps = out.steps || [];
  return out;
}

export function emptyBody(type) {
  if (type === 'theme') return { light: {}, dark: {} };
  if (type === 'layout') return { sections: Object.keys(LABELS.native).map((id) => ({ id: `${id}-1`, type: `native.${id}` })) };
  if (type === 'navigation') return { tabs: Object.keys(LABELS.tabs).map((id) => ({ id })) };
  if (type === 'page') return { title: {}, blocks: [] };
  if (type === 'survey') return { title: {}, questions: [] };
  if (type === 'walkthrough') return { placement: 'home', steps: [] };
  if (type === 'campaign') return { format: 'banner', title: {}, actionLabel: {} };
  if (type === 'message') return { format: 'popup', placement: 'app_open', title: {}, actions: [], dismissible: true };
  return {};
}

const SAMPLE_HOME = ['exam_hero', 'mission', 'tests_practice'].map((id) => ({ id: `s-${id}`, type: `native.${id}` }));

export const anchorLabel = (id = '') => {
  if (id.startsWith('home.')) return `Home: ${LABELS.native[id.slice(5)] || id.slice(5)}`;
  if (id.startsWith('tab_')) return `Bottom tab: ${LABELS.tabs[id.slice(4)] || id.slice(4)}`;
  return { btn_theme: 'Light and dark button', btn_notifications: 'Notifications bell', btn_profile: 'Profile picture' }[id] || id;
};

// Components that use the theme's colours, so a theme can be judged.
const both = (text) => ({ en: text, hi: text });
const SAMPLE_THEME = [
  { id: 's-count', type: 'countdown', props: { title: both('Sample countdown'), until: new Date(Date.now() + 30 * 86400000).toISOString() } },
  { id: 's-card', type: 'feature_card', props: { title: both('Sample card'), subtitle: both('Icons and buttons take the main colour'), icon: 'flame' } },
  { id: 's-button', type: 'button', props: { label: both('Sample button'), action: { type: 'dismiss' } } },
  { id: 's-outline', type: 'button', props: { label: both('Second button'), style: 'secondary', action: { type: 'dismiss' } } },
];

/** What the phone preview draws for the draft being edited. */
export function previewPayload(type, body, { language = 'en', dark = false } = {}) {
  const b = cleanBody(type, body);
  const config = { schema: 1, revision: 0, home: SAMPLE_HOME };
  let page = null;
  if (type === 'theme') Object.assign(config, { theme: b, home: SAMPLE_THEME });
  if (type === 'layout') config.home = b.sections;
  if (type === 'navigation') config.nav = b.tabs;
  if (type === 'page') page = b;
  if (type === 'survey') return { type: 'experience-preview', config, survey: b, language, dark };
  // The preview has none of the app's buttons to point at, so it lists the steps.
  if (type === 'walkthrough') {
    page = {
      title: { en: `Walkthrough on ${b.placement}`, hi: `Walkthrough on ${b.placement}` },
      blocks: (b.steps || []).map((s, i) => ({
        id: `w-${i}`, type: 'feature_card',
        props: { title: s.title, subtitle: s.body || { en: anchorLabel(s.anchor), hi: anchorLabel(s.anchor) } },
      })),
    };
  }
  if (type === 'campaign') {
    page = {
      title: b.title,
      blocks: [
        ...(b.image ? [{ id: 'c-image', type: 'image', props: { image: b.image } }] : []),
        ...(b.body ? [{ id: 'c-body', type: 'text', props: { body: b.body } }] : []),
        ...(b.actionLabel ? [{ id: 'c-action', type: 'button', props: { label: b.actionLabel, action: b.action || { type: 'dismiss' } } }] : []),
      ],
    };
  }
  if (type === 'message') {
    // The preview has no popup; show the message as the page it would interrupt with.
    page = {
      title: b.title,
      blocks: [
        ...(b.image ? [{ id: 'm-image', type: 'image', props: { image: b.image } }] : []),
        ...(b.body ? [{ id: 'm-body', type: 'text', props: { body: b.body } }] : []),
        ...(b.actions || []).map((a, i) => ({ id: `m-action-${i}`, type: 'button', props: { label: a.label, action: a.action, style: i ? 'secondary' : 'primary' } })),
      ],
    };
  }
  return { type: 'experience-preview', config, page, language, dark };
}

/** A lighter or darker shade, for suggesting dark-mode colours from light ones. */
export function mix(hex, toward, amount) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return undefined;
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(toward.slice(i, i + 2), 16));
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export const darkFromLight = (light = {}) => clean({
  primary: mix(light.primary, '#FFFFFF', 0.35),
  secondary: mix(light.secondary, '#FFFFFF', 0.35),
}) || {};

// <input type="datetime-local"> holds India time; the API wants the offset spelled out.
export const toIso = (local) => (local ? `${local}:00+05:30` : null);
export function toLocal(iso) {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return new Date(t + 5.5 * 3600000).toISOString().slice(0, 16);
}

// ── Surveys and campaigns ────────────────────────────────────────────────────
export const QUESTION_LABELS = { single: 'One choice', multi: 'Several choices', rating: 'Star rating', text: 'Written answer', dropdown: 'Dropdown' };
export const hasChoices = (type) => ['single', 'multi', 'dropdown'].includes(type);

const freeId = (used, stem) => {
  let i = 1;
  while (used.includes(`${stem}${i}`)) i += 1;
  return `${stem}${i}`;
};

export function newQuestion(questions, type) {
  const id = freeId(questions.map((q) => q.id), 'q');
  return { id, type, text: {}, required: true, ...(hasChoices(type) ? { options: [{ id: 'a1', label: {} }, { id: 'a2', label: {} }] } : {}) };
}

export const newOption = (options) => ({ id: freeId(options.map((o) => o.id), 'a'), label: {} });

/** A condition must point at an earlier question and name answers it still has. */
export function pruneConditions(questions) {
  const earlier = new Map();
  return questions.map((q) => {
    let next = q;
    if (q.showIf) {
      const source = earlier.get(q.showIf.question);
      const allowed = !source || source.type === 'text' ? [] : source.type === 'rating' ? [1, 2, 3, 4, 5] : source.options.map((o) => o.id);
      const equals = (q.showIf.equals || []).filter((v) => allowed.includes(v));
      next = { ...q };
      if (!allowed.length) delete next.showIf;
      else next.showIf = { question: q.showIf.question, equals };
    }
    earlier.set(q.id, next);
    return next;
  });
}

const t = (en, hi) => ({ en, hi });

// Starting points for a campaign. Everything in them can be changed before publishing.
export const TEMPLATES = {
  revision_marathon: { label: '7-day revision marathon', body: { format: 'banner', title: t('7-day revision marathon', '7 दिन का रिवीज़न'), body: t('One chapter a day for seven days.', 'सात दिन, रोज़ एक अध्याय।'), actionLabel: t('Start', 'शुरू करें'), action: { type: 'route', target: 'revise' } } },
  festival_quiz: { label: 'Festival quiz', body: { format: 'popup', title: t('Festival quiz is live', 'त्योहार क्विज़ शुरू है'), body: t('Ten quick questions. See where you stand.', 'दस सवाल। देखिए आप कहाँ हैं।'), actionLabel: t('Play', 'खेलें'), action: { type: 'route', target: 'live_quiz' } } },
  daily_maths: { label: 'Daily maths challenge', body: { format: 'banner', title: t('Daily maths challenge', 'रोज़ का गणित चैलेंज'), body: t('Ten questions a day.', 'रोज़ दस सवाल।'), actionLabel: t('Practise', 'अभ्यास करें'), action: { type: 'route', target: 'adaptive' } } },
  countdown: { label: 'Board exam countdown', body: { format: 'banner', title: t('Board exams are close', 'बोर्ड परीक्षा पास है'), body: t('Take one full test this week.', 'इस हफ्ते एक पूरा टेस्ट दें।'), actionLabel: t('Take a test', 'टेस्ट दें'), action: { type: 'route', target: 'full_syllabus' } } },
  announcement: { label: 'Feature announcement', body: { format: 'popup', title: t('New in PrepOne', 'PrepOne में नया'), actionLabel: t('See it', 'देखें'), action: { type: 'route', target: 'home' } } },
  referral: { label: 'Referral programme', body: { format: 'banner', title: t('Invite a friend', 'दोस्त को बुलाएँ'), body: t('You both get free Premium days.', 'दोनों को Premium के मुफ़्त दिन।'), actionLabel: t('Invite', 'बुलाएँ'), action: { type: 'route', target: 'referral' } } },
  model_paper: { label: 'Model paper launch', body: { format: 'popup', title: t('New model papers', 'नए मॉडल पेपर'), body: t('Try them before the board does.', 'बोर्ड से पहले इन्हें हल करें।'), actionLabel: t('Open', 'खोलें'), action: { type: 'route', target: 'full_syllabus' } } },
  pyq: { label: 'Previous year challenge', body: { format: 'banner', title: t('Previous year challenge', 'पिछले साल का चैलेंज'), body: t('Solve one past paper this week.', 'इस हफ्ते एक पुराना पेपर हल करें।'), actionLabel: t('Start', 'शुरू करें'), action: { type: 'route', target: 'pyq' } } },
  survey: { label: 'Ask for feedback', body: { format: 'banner', title: t('Tell us what you think', 'अपनी राय दें'), body: t('It takes a minute.', 'बस एक मिनट।'), actionLabel: t('Answer', 'जवाब दें'), action: { type: 'survey' } } },
};

/** Results as spreadsheet rows: one line per response, one column per question. */
export function surveyRows(results) {
  const label = (q, value) => (q.choices?.find((c) => c.id === value)?.label.en ?? value);
  const header = ['Date', 'Board', 'Class', 'Language', ...results.questions.map((q) => q.text.en)];
  const rows = results.rows.map((r) => [
    r.createdAt, r.board || '', r.studentClass || '', r.language || '',
    ...results.questions.map((q) => {
      const v = r.answers[q.id];
      if (v === undefined) return '';
      if (q.type === 'rating' || q.type === 'text') return v;
      return (Array.isArray(v) ? v : [v]).map((x) => label(q, x)).join('; ');
    }),
  ]);
  return [header, ...rows];
}

// ── Festival themes ──────────────────────────────────────────────────────────
// Ready-made starting points. Their pictures are in public/festivals (scripts/make_festival_art.mjs)
// and are copied into the media library when a theme is created. Dates are India time; the lunar
// ones are for 2027 and need new dates each year.
const day = (date) => `${date}T00:00:00+05:30`;

// `yearly` marks a fixed date; the others move each year. `still` has no animation.
const festival = (label, art, greeting, light, dark, from, to, yearly = false, extra = {}) => ({ label, art, greeting, light, dark, from, to, yearly, ...extra });
const c = (primary, secondary, background) => ({ primary, secondary, ...(background ? { background } : {}) });

export const FESTIVALS = {
  new_year: festival('New Year', 'newyear', t('Happy New Year', 'नया साल मुबारक'),
    { primary: '#4338CA', secondary: '#B45309', background: '#F7F7FF' }, { primary: '#A5B4FC', secondary: '#FCD34D' }, '2026-12-31', '2027-01-03', true),
  holi: festival('Holi', 'holi', t('Happy Holi', 'होली की शुभकामनाएँ'),
    { primary: '#BE185D', secondary: '#6D28D9', background: '#FEF7FC' }, { primary: '#F9A8D4', secondary: '#C4B5FD' }, '2027-03-20', '2027-03-24'),
  diwali: festival('Diwali', 'diwali', t('Happy Diwali', 'शुभ दीपावली'),
    { primary: '#B45309', secondary: '#7E22CE', background: '#FFF9EF' }, { primary: '#FCD34D', secondary: '#D8B4FE' }, '2027-10-26', '2027-11-01'),
  chhath: festival('Chhath Puja', 'chhath', t('Happy Chhath Puja', 'छठ पूजा की शुभकामनाएँ'),
    { primary: '#C2410C', secondary: '#4D7C0F', background: '#FFF8EE' }, { primary: '#FDBA74', secondary: '#BEF264' }, '2027-11-02', '2027-11-07'),
  christmas: festival('Christmas', 'christmas', t('Merry Christmas', 'क्रिसमस की शुभकामनाएँ'),
    { primary: '#B91C1C', secondary: '#166534', background: '#F8FCFD' }, { primary: '#FCA5A5', secondary: '#86EFAC' }, '2027-12-22', '2027-12-27', true),
  sankranti: festival('Makar Sankranti', 'sankranti', t('Happy Sankranti', 'मकर संक्रांति की शुभकामनाएँ'),
    c('#1D4ED8', '#B45309', '#F5FAFF'), c('#93C5FD', '#FCD34D'), '2027-01-14', '2027-01-16'),
  republic_day: festival('Republic Day', 'republic', t('Happy 26 January', '26 जनवरी मुबारक'),
    c('#C2410C', '#166534', '#FFFBF5'), c('#FDBA74', '#86EFAC'), '2027-01-25', '2027-01-27', true),
  // Under every festival, so that one falling inside the exams still shows.
  exam_season: festival('Exam season', 'exams', t('All the best', 'शुभकामनाएँ'),
    c('#1D4ED8', '#0F766E', '#F7FAFF'), c('#93C5FD', '#5EEAD4'), '2027-02-01', '2027-03-01', false, { still: true, priority: 10 }),
  saraswati_puja: festival('Saraswati Puja', 'saraswati', t('Happy Basant', 'सरस्वती पूजा की शुभकामनाएँ'),
    c('#A16207', '#BE123C', '#FFFCEB'), c('#FDE047', '#FDA4AF'), '2027-02-10', '2027-02-12'),
  eid_al_fitr: festival('Eid al-Fitr', 'eidfitr', t('Eid Mubarak', 'ईद मुबारक'),
    c('#0F766E', '#B45309', '#F5FCFA'), c('#5EEAD4', '#FCD34D'), '2027-03-09', '2027-03-12'),
  // Below Holi, whose days it falls within in some years.
  bihar_diwas: festival('Bihar Diwas', 'bihar', t('Happy Bihar Diwas', 'बिहार दिवस की शुभकामनाएँ'),
    c('#C2410C', '#1D4ED8', '#FFF9F0'), c('#FDBA74', '#93C5FD'), '2027-03-22', '2027-03-23', true, { priority: 40 }),
  mahavir_jayanti: festival('Mahavir Jayanti', 'mahavir', t('Mahavir Jayanti', 'महावीर जयंती'),
    c('#C2410C', '#0F766E', '#FFFAF4'), c('#FDBA74', '#5EEAD4'), '2027-04-18', '2027-04-20'),
  eid_al_adha: festival('Eid al-Adha', 'eidadha', t('Eid Mubarak', 'ईद मुबारक'),
    c('#9A3412', '#166534', '#FFF9F1'), c('#FDBA74', '#86EFAC'), '2027-05-16', '2027-05-19'),
  buddha_purnima: festival('Buddha Purnima', 'buddha', t('Buddha Purnima', 'बुद्ध पूर्णिमा'),
    c('#4338CA', '#4D7C0F', '#FAF9FF'), c('#A5B4FC', '#BEF264'), '2027-05-20', '2027-05-21'),
  independence_day: festival('Independence Day', 'independence', t('Jai Hind', 'जय हिंद'),
    c('#C2410C', '#15803D', '#FFFBF4'), c('#FDBA74', '#86EFAC'), '2027-08-14', '2027-08-16', true),
  raksha_bandhan: festival('Raksha Bandhan', 'rakhi', t('Happy Rakhi', 'राखी की शुभकामनाएँ'),
    c('#BE185D', '#B45309', '#FFF7F9'), c('#F9A8D4', '#FCD34D'), '2027-08-16', '2027-08-18'),
  janmashtami: festival('Janmashtami', 'janmashtami', t('Happy Janmashtami', 'जन्माष्टमी की शुभकामनाएँ'),
    c('#1E40AF', '#0F766E', '#F6F8FF'), c('#93C5FD', '#5EEAD4'), '2027-08-24', '2027-08-26'),
  teachers_day: festival("Teachers' Day", 'teachers', t("Teachers' Day", 'शिक्षक दिवस'),
    c('#166534', '#B91C1C', '#F7FDF9'), c('#86EFAC', '#FCA5A5'), '2027-09-05', '2027-09-06', true),
  gandhi_jayanti: festival('Gandhi Jayanti', 'gandhi', t('Namaste', 'नमस्ते'),
    c('#7C5A32', '#4D7C0F', '#FBF8F0'), c('#E7CFA5', '#BEF264'), '2027-10-02', '2027-10-03', true, { still: true }),
  dussehra: festival('Dussehra', 'dussehra', t('Happy Dussehra', 'शुभ दशहरा'),
    c('#B91C1C', '#B45309', '#FFF9F0'), c('#FCA5A5', '#FCD34D'), '2027-10-08', '2027-10-10'),
  gurpurab: festival('Gurpurab', 'gurpurab', t('Happy Gurpurab', 'गुरुपर्व की बधाई'),
    c('#C2410C', '#1E40AF', '#FFF9EE'), c('#FDBA74', '#93C5FD'), '2027-11-13', '2027-11-15'),
  // No date until the board announces one.
  result_day: festival('Result day', 'result', t('Results are out', 'रिज़ल्ट आ गया'),
    c('#A16207', '#6D28D9', '#FFFBEF'), c('#FDE047', '#C4B5FD'), null, null),
};

/** The dates to start a theme with. A fixed-date festival that has passed moves to next year. */
export function festivalDates(preset, now = new Date()) {
  let { from, to } = preset;
  if (!from) return { startsAt: null, endsAt: null };
  const next = (d) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;
  while (Date.parse(day(to)) <= now.getTime()) {
    // A lunar festival cannot be guessed: leave the dates for the admin.
    if (!preset.yearly) return { startsAt: null, endsAt: null };
    from = next(from);
    to = next(to);
  }
  return { startsAt: day(from), endsAt: day(to) };
}

// Where the ready-made art lives (uploaded by the API's scripts/upload_festival_art.js).
export const FESTIVAL_ART = 'https://api.solviq.in/api/v1/revision-notes/file/experience/festivals/v1';
export const festivalAssets = (preset) => ({
  homeBackground: `${FESTIVAL_ART}/${preset.art}.webp`,
  ...(preset.still ? {} : { animation: `${FESTIVAL_ART}/${preset.art}.json` }),
});

export const festivalDraft = (preset, assets, now) => ({
  body: { light: preset.light, dark: preset.dark, greeting: preset.greeting, ...(Object.keys(assets).length ? { assets } : {}) },
  ...festivalDates(preset, now),
  priority: preset.priority ?? 50,
});
