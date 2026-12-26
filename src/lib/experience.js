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
  return out;
}

export function emptyBody(type) {
  if (type === 'theme') return { light: {}, dark: {} };
  if (type === 'layout') return { sections: Object.keys(LABELS.native).map((id) => ({ id: `${id}-1`, type: `native.${id}` })) };
  if (type === 'navigation') return { tabs: Object.keys(LABELS.tabs).map((id) => ({ id })) };
  if (type === 'page') return { title: {}, blocks: [] };
  if (type === 'survey') return { title: {}, questions: [] };
  if (type === 'campaign') return { format: 'banner', title: {}, actionLabel: {} };
  if (type === 'message') return { format: 'popup', placement: 'app_open', title: {}, actions: [], dismissible: true };
  return {};
}

const SAMPLE_HOME = ['exam_hero', 'mission', 'tests_practice'].map((id) => ({ id: `s-${id}`, type: `native.${id}` }));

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
