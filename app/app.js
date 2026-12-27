/* app.js — SH.MD application shell. Plain ES module, no dependencies. */

import { renderMarkdown, codeText } from './md.js';

/* ── platform ─────────────────────────────────────────────── */

const TA = window.__TAURI__;
const HAS_TA = !!(TA && TA.core && typeof TA.core.invoke === 'function');
const inv = (cmd, args) => (HAS_TA ? TA.core.invoke(cmd, args) : Promise.reject(new Error('desktop only')));
const getWin = () => (TA && TA.window ? TA.window.getCurrentWindow() : null);

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const base = (p) => (p ? p.split(/[\\/]/).pop() : 'untitled.md');
const clamp = (n, a, b) => (n < a ? a : n > b ? b : n);

/* 32-bit FNV-1a — only used to notice that a file changed underneath us. */
function hashText(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/* ── themes ───────────────────────────────────────────────── */

const THEMES = {
  matrix: {
    name: 'matrix', light: false,
    bg: '#000000', bg2: '#060a08', bg3: '#0c1410', bd: '#16301f', bd2: '#1f4a30',
    tx: '#c8f5d4', tx2: '#6fbf8a', tx3: '#3a7050', tx4: '#004400',
    ac: '#00e676', acd: '#062b16', link: '#4fd6ff',
    k: '#00e676', s: '#b8e986', n: '#79d1ff', c: '#3a7050',
  },
  amber: {
    name: 'amber', light: false,
    bg: '#050403', bg2: '#0b0905', bg3: '#141008', bd: '#33270f', bd2: '#4a3a17',
    tx: '#ffe9c0', tx2: '#c9a05a', tx3: '#6b5228', tx4: '#443300',
    ac: '#ffb000', acd: '#2a1d00', link: '#ffb000',
    k: '#ffb000', s: '#ffd479', n: '#ff8f4d', c: '#6b5228',
  },
  mocha: {
    name: 'mocha', light: false,
    bg: '#11111b', bg2: '#181825', bg3: '#1e1e2e', bd: '#313244', bd2: '#45475a',
    tx: '#cdd6f4', tx2: '#a6adc8', tx3: '#6c7086', tx4: '#45475a',
    ac: '#89b4fa', acd: '#182338', link: '#89dceb',
    k: '#f5c2e7', s: '#a6e3a1', n: '#fab387', c: '#585b70',
  },
  tokyo: {
    name: 'tokyo', light: false,
    bg: '#16161e', bg2: '#1a1b26', bg3: '#24283b', bd: '#2f334d', bd2: '#3b4261',
    tx: '#c0caf5', tx2: '#a9b1d6', tx3: '#565f89', tx4: '#3b4261',
    ac: '#7aa2f7', acd: '#1b2440', link: '#7dcfff',
    k: '#bb9af7', s: '#9ece6a', n: '#ff9e64', c: '#565f89',
  },
  gruvbox: {
    name: 'gruvbox', light: false,
    bg: '#1d2021', bg2: '#282828', bg3: '#32302f', bd: '#3c3836', bd2: '#504945',
    tx: '#ebdbb2', tx2: '#bdae93', tx3: '#7c6f64', tx4: '#665c54',
    ac: '#b8bb26', acd: '#2a2f16', link: '#83a598',
    k: '#fb4934', s: '#b8bb26', n: '#d3869b', c: '#665c54',
  },
  latte: {
    name: 'latte', light: true,
    bg: '#eff1f5', bg2: '#e6e9ef', bg3: '#dce0e8', bd: '#ccd0da', bd2: '#bcc0cc',
    tx: '#4c4f69', tx2: '#5c5f77', tx3: '#8c8fa1', tx4: '#bcc0cc',
    ac: '#1e66f5', acd: '#dbe5fb', link: '#1e66f5',
    k: '#8839ef', s: '#40a02b', n: '#fe640b', c: '#9ca0b0',
  },

  /* ── restored from the previous build ─────────────────── */
  frost: {
    name: 'frost', light: false,
    bg: '#11111b', bg2: '#181825', bg3: '#1e1e2e', bd: '#313244', bd2: '#45475a',
    tx: '#cdd6f4', tx2: '#a6adc8', tx3: '#585b70', tx4: '#313244',
    ac: '#89b4fa', acd: '#1e2a3a', link: '#89dceb',
    k: '#cba6f7', s: '#a6e3a1', n: '#fab387', c: '#6c7086',
  },
  dracula: {
    name: 'dracula', light: false,
    bg: '#282a36', bg2: '#21222c', bg3: '#343746', bd: '#44475a', bd2: '#6272a4',
    tx: '#f8f8f2', tx2: '#6272a4', tx3: '#4c516b', tx4: '#3f4255',
    ac: '#bd93f9', acd: '#2a2040', link: '#8be9fd',
    k: '#ff79c6', s: '#f1fa8c', n: '#bd93f9', c: '#6272a4',
  },
  nord: {
    name: 'nord', light: false,
    bg: '#2e3440', bg2: '#2a303c', bg3: '#3b4252', bd: '#3b4252', bd2: '#434c5e',
    tx: '#eceff4', tx2: '#a3b1bf', tx3: '#4c566a', tx4: '#434c5e',
    ac: '#88c0d0', acd: '#2a3a40', link: '#8fbcbb',
    k: '#81a1c1', s: '#a3be8c', n: '#b48ead', c: '#616e88',
  },
  cyberpunk: {
    name: 'cyberpunk', light: false,
    bg: '#0a0a0f', bg2: '#0f0f18', bg3: '#161625', bd: '#2a1a40', bd2: '#4a1a6a',
    tx: '#e0e0ff', tx2: '#8888cc', tx3: '#4a3a6a', tx4: '#39285a',
    ac: '#f72585', acd: '#2a0a20', link: '#4cc9f0',
    k: '#f72585', s: '#4cc9f0', n: '#ffd166', c: '#6a4a8a',
  },
  rose: {
    name: 'rose', light: false,
    bg: '#191724', bg2: '#1f1d2e', bg3: '#26233a', bd: '#2a283e', bd2: '#3e3a56',
    tx: '#e0def4', tx2: '#908caa', tx3: '#56526e', tx4: '#43405a',
    ac: '#eb6f92', acd: '#2a1a28', link: '#9ccfd8',
    k: '#c4a7e7', s: '#9ccfd8', n: '#f6c177', c: '#6e6a8a',
  },
  frappe: {
    name: 'frappe', light: false,
    bg: '#303446', bg2: '#292c3c', bg3: '#414559', bd: '#414559', bd2: '#51576d',
    tx: '#c6d0f5', tx2: '#a5adce', tx3: '#51576d', tx4: '#454a5f',
    ac: '#f4b8e4', acd: '#2a1a30', link: '#99d1db',
    k: '#ca9ee6', s: '#a6d189', n: '#ef9f76', c: '#737a96',
  },
  macchiato: {
    name: 'macchiato', light: false,
    bg: '#24273a', bg2: '#1e2030', bg3: '#363a4f', bd: '#363a4f', bd2: '#494d64',
    tx: '#cad3f5', tx2: '#a5adcb', tx3: '#494d64', tx4: '#3d4159',
    ac: '#f5bde6', acd: '#2a1a30', link: '#91d7e3',
    k: '#c6a0f6', s: '#a6da95', n: '#f5a97f', c: '#6e738d',
  },
  everforest: {
    name: 'everforest', light: false,
    bg: '#2d353b', bg2: '#272e33', bg3: '#343f44', bd: '#3d484d', bd2: '#4f5b58',
    tx: '#d3c6aa', tx2: '#9da9a0', tx3: '#7a8478', tx4: '#5c6a72',
    ac: '#a7c080', acd: '#2f3d34', link: '#7fbbb3',
    k: '#e67e80', s: '#a7c080', n: '#d699b6', c: '#7a8478',
  },
  kanagawa: {
    name: 'kanagawa', light: false,
    bg: '#1f1f28', bg2: '#181820', bg3: '#2a2a37', bd: '#363646', bd2: '#54546d',
    tx: '#dcd7ba', tx2: '#c8c093', tx3: '#727169', tx4: '#54546d',
    ac: '#7e9cd8', acd: '#22303f', link: '#7fb4ca',
    k: '#957fb8', s: '#98bb6c', n: '#ffa066', c: '#727169',
  },
  solarized: {
    name: 'solarized', light: true,
    bg: '#fdf6e3', bg2: '#eee8d5', bg3: '#e4ddc8', bd: '#d9d2bd', bd2: '#c5bea8',
    tx: '#586e75', tx2: '#657b83', tx3: '#93a1a1', tx4: '#c5bea8',
    ac: '#268bd2', acd: '#dce9f7', link: '#2aa198',
    k: '#859900', s: '#2aa198', n: '#cb4b16', c: '#93a1a1',
  },
};

/* classic order: this is the Ctrl+T cycle and the settings grid */
const THEME_KEYS = [
  'matrix', 'amber', 'frost', 'dracula', 'nord', 'gruvbox', 'cyberpunk',
  'tokyo', 'rose', 'mocha', 'latte', 'frappe', 'macchiato',
  'everforest', 'kanagawa', 'solarized',
];

/* the colour fields the theme editor edits */
const THEME_FIELDS = [
  ['bg', 'background'], ['bg2', 'background 2'], ['bg3', 'background 3'],
  ['bd', 'border'], ['bd2', 'border 2'],
  ['tx', 'text'], ['tx2', 'text 2'], ['tx3', 'text 3'], ['tx4', 'text 4'],
  ['ac', 'accent'], ['link', 'link'],
  ['k', 'code keyword'], ['s', 'code string'], ['n', 'code number'], ['c', 'code comment'],
];

/* a built-in theme plus the user's edits, if any */
function themeOf(key) {
  const base = THEMES[key] || THEMES.matrix;
  const extra = prefs.custom && prefs.custom[key];
  return extra ? { ...base, ...extra } : base;
}

function normHex(v) {
  v = String(v == null ? '' : v).trim();
  if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
}

/* ── prefs ────────────────────────────────────────────────── */

const PREFS_KEY = 'shmd.prefs';
const DEFAULTS = { theme: 'matrix', fontSize: 14, mode: 'split', sidebar: true, lines: true, scan: true, autosave: true, custom: {} };
let prefs = { ...DEFAULTS, custom: {} };

try {
  const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    prefs = { ...DEFAULTS, ...saved, custom: (saved.custom && typeof saved.custom === 'object') ? saved.custom : {} };
  }
  if (!['edit', 'view', 'split'].includes(prefs.mode)) prefs.mode = DEFAULTS.mode;
} catch {}
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {} };

/* ── state ────────────────────────────────────────────────── */

let tabs = [];
let groups = [];
let groupSeq = 0;
let activeId = 0;
let seq = 0;
let FS = prefs.fontSize;
let LH = Math.round(FS * 1.6);
let mode = prefs.mode;
let appInfo = { version: '2.0.3' };
let dragging = null;
let persistTimer = 0;
let activateSeq = 0;

const WELCOME = `# SH.MD

A **fast, offline** markdown editor. Everything on this machine, nothing on the network.

## What's here

- \`Ctrl+O\` open · \`Ctrl+S\` save · \`Ctrl+Shift+S\` save as
- Tabs with session restore — reopen and your files come back
- Edit, view and split modes (\`Ctrl+E\`)
- Find & replace with regex (\`Ctrl+F\`)
- Sixteen themes (\`Ctrl+T\`), adjustable text size (\`Ctrl+- / Ctrl+=\`)
- Export the rendered document to standalone HTML

## Markdown

> Quotes, **bold**, *italic*, ~~strikethrough~~, \`inline code\`, [links](https://example.com)

\`\`\`js
// fenced code is highlighted, with a copy button
const greet = (name) => \`hello, \${name}\`;
\`\`\`

| shortcut | action |
|----------|--------|
| Ctrl+N | new tab |
| Ctrl+W | close tab |
| Ctrl+B | sidebar |
| Ctrl+, | settings |

- [x] plain text files stay plain text
- [ ] the last line is a task

Press \`F1\` for the full cheat sheet.
`;

/* ── dom ──────────────────────────────────────────────────── */

const ta = $('#ta');
const hlIn = $('#hlIn');
const gutter = $('#gutter');
const gutterIn = $('#gutterIn');
const curLine = $('#curLine');
const pv = $('#pv');
const tablist = $('#tablist');
const tabCount = $('#tabCount');
const findbar = $('#findbar');
const fFind = $('#fFind');
const fRep = $('#fRep');
const fCount = $('#fCount');
const menu = $('#menu');
const ctx = $('#ctx');
const modalRoot = $('#modalRoot');
const toastEl = $('#toast');

/* ── toast ────────────────────────────────────────────────── */

let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 1900);
}

/* ── tabs ─────────────────────────────────────────────────── */

const active = () => tabs.find((t) => t.id === activeId) || null;

function addTab(data = {}, push = true) {
  const t = {
    id: ++seq,
    name: data.name || (data.path ? base(data.path) : 'untitled.md'),
    path: data.path || null,
    // null = clean file-backed tab whose text is not in memory (reloaded on demand)
    content: data.content === null ? null : data.content ?? '',
    modified: !!data.modified,
    diskHash: data.diskHash ?? null,
    groupId: data.groupId || null,
    scroll: 0,
    sel: 0,
  };
  if (push) tabs.push(t);
  return t;
}

function flush() {
  const t = active();
  if (!t) return;
  t.content = ta.value;
  t.scroll = ta.scrollTop;
  t.sel = ta.selectionStart;
}

async function activate(id, restoreScroll = true) {
  if (id === activeId && tabs.some((t) => t.id === id)) return true;

  const seqNo = ++activateSeq;
  const prevId = activeId;

  flush();
  const prev = active();
  // a clean file tab can always be re-read, so drop its copy: memory stays
  // proportional to the documents you are touching, not the ones you opened
  if (prev && prev.id !== id && prev.path && !prev.modified) prev.content = null;

  const t = tabs.find((x) => x.id === id);
  if (!t) return false;

  if (t.content === null) {
    try {
      const disk = await inv('read_file', { path: t.path });
      if (seqNo !== activateSeq) return false;
      t.content = disk;
      t.diskHash = hashText(disk);
    } catch {
      if (seqNo !== activateSeq) return false;
      toast('cannot read ' + t.name);
      activeId = prevId;
      return false;
    }
  }

  activeId = id;
  const text = t.content ?? '';
  const wantScroll = t.scroll || 0;

  ta.value = text;
  ta.scrollTop = restoreScroll ? wantScroll : 0;
  ta.selectionStart = ta.selectionEnd = clamp(t.sel || 0, 0, text.length);
  ta.scrollLeft = 0;
  lineCache.clear();

  refreshAll();
  if (!findbar.hasAttribute('hidden')) buildMatches(false);
  markActive();
  updateTitle();

  requestAnimationFrame(() => {
    if (activeId !== id) return;
    ta.scrollTop = restoreScroll ? wantScroll : 0;
    syncScroll();
  });
  return true;
}

function cycleTab(delta) {
  if (tabs.length < 2) return;
  const i = tabs.findIndex((t) => t.id === activeId);
  activate(tabs[(i + delta + tabs.length) % tabs.length].id);
}

async function closeTab(id) {
  const idx = tabs.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const t = tabs[idx];

  if (t.modified) {
    if (activeId !== id) await activate(id);
    const choice = await askSave(t);
    if (choice === 'cancel') return;
    if (choice === 'save' && !(await saveTab(t))) return;
  }

  tabs.splice(idx, 1);
  if (!tabs.length) {
    const nt = addTab({ name: 'untitled.md', content: '' });
    await activate(nt.id, false);
  } else if (activeId === id) {
    await activate(tabs[Math.min(idx, tabs.length - 1)].id);
  }
  renderTabs();
  updateTitle();
  schedulePersist(200);
  ta.focus();
}

/* ── tab groups ──────────────────────────────────────────── */

const GROUP_COLORS = [
  '#ff5f56', '#ff9f43', '#ffd23f', '#00e676', '#2ee6c5', '#4fd6ff',
  '#7c8cff', '#c77dff', '#ff6ec7', '#ff8899', '#9ef01a', '#e8e8e8',
];

const groupOf = (t) => (t && t.groupId ? groups.find((g) => g.id === t.groupId) || null : null);
const groupTabs = (id) => tabs.filter((t) => t.groupId === id);
const looseTabs = () => tabs.filter((t) => !groupOf(t));
const groupNames = () => new Set(groups.map((g) => g.name));

function suggestGroupName() {
  const used = groupNames();
  let n = 1;
  while (used.has(n === 1 ? 'new group' : 'new group ' + n)) n++;
  return n === 1 ? 'new group' : 'new group ' + n;
}

function tabRow(t, num) {
  const g = groupOf(t);
  const row = el('div', 'trow' + (t.id === activeId ? ' on' : '') + (g ? ' grp' : ''));
  row.dataset.id = String(t.id);
  row.draggable = true;
  row.title = (t.path || t.name) + (g ? '\n· ' + g.name : '');
  if (g && g.color) row.style.setProperty('--gc', g.color);

  const numEl = el('span', 'num', String(num));
  const nm = el('span', 'nm', t.name);
  const dt = el('span', 'dt', '●');
  dt.hidden = !t.modified;
  const x = el('button', 'x', '×');
  x.title = 'Close tab';
  x.onclick = (e) => { e.stopPropagation(); closeTab(t.id); };

  row.append(numEl, nm, dt, x);
  row.onclick = () => activate(t.id);

  row.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    tabMenu(e, t.id);
  });
  row.addEventListener('dragstart', (e) => {
    dragging = t.id;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', String(t.id)); } catch {}
  });
  row.addEventListener('dragover', (e) => {
    if (dragging == null || dragging === t.id) return;
    e.preventDefault();
    row.classList.add('drop');
  });
  row.addEventListener('dragleave', () => row.classList.remove('drop'));
  row.addEventListener('drop', (e) => {
    e.preventDefault();
    row.classList.remove('drop');
    moveTab(dragging, t.id);
    dragging = null;
  });
  row.addEventListener('dragend', () => {
    dragging = null;
    tablist.querySelectorAll('.drop').forEach((r) => r.classList.remove('drop'));
  });

  return row;
}

function groupRow(g) {
  const cnt = groupTabs(g.id).length;
  const row = el('div', 'grow-row' + (g.open === false ? ' closed' : ''));
  row.dataset.gid = g.id;
  row.title = g.name + ' · ' + cnt + (cnt === 1 ? ' tab' : ' tabs');
  if (g.color) row.style.borderLeftColor = g.color;

  const caret = el('span', 'gcaret', g.open === false ? '▸' : '▾');
  const dot = el('span', 'gdot');
  if (g.color) dot.style.background = g.color;
  const nm = el('span', 'gnm', g.name);
  const count = el('span', 'gcnt', String(cnt));

  row.append(caret, dot, nm, count);

  row.onclick = (e) => {
    if (e.target === dot) return;
    g.open = g.open === false;
    renderTabs();
    schedulePersist(200);
  };
  dot.onclick = (e) => {
    e.stopPropagation();
    pickColor((c) => { g.color = c; renderTabs(); schedulePersist(200); });
  };
  row.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    groupMenu(e, g.id);
  });
  row.addEventListener('dragover', (e) => {
    if (dragging == null) return;
    e.preventDefault();
    row.classList.add('drop');
  });
  row.addEventListener('dragleave', () => row.classList.remove('drop'));
  row.addEventListener('drop', (e) => {
    e.preventDefault();
    row.classList.remove('drop');
    const id = dragging;
    dragging = null;
    if (id != null) moveTabToGroup(id, g.id);
  });

  return row;
}

function renderTabs() {
  tablist.textContent = '';
  const frag = document.createDocumentFragment();
  const num = new Map(tabs.map((t, i) => [t.id, i + 1]));

  for (const g of groups) {
    frag.append(groupRow(g));
    if (g.open !== false) for (const t of groupTabs(g.id)) frag.append(tabRow(t, num.get(t.id)));
  }

  const loose = looseTabs();
  if (groups.length && loose.length) frag.append(el('div', 'ghead', 'ungrouped'));
  for (const t of loose) frag.append(tabRow(t, num.get(t.id)));

  tablist.append(frag);
  tabCount.textContent = String(tabs.length);
}

function moveTab(fromId, toId) {
  const from = tabs.findIndex((t) => t.id === fromId);
  const to = tabs.findIndex((t) => t.id === toId);
  if (from < 0 || to < 0 || from === to) return;
  const [moved] = tabs.splice(from, 1);
  const target = tabs[to > from ? to - 1 : to];
  moved.groupId = target && target.groupId ? target.groupId : null;
  if (moved.groupId) {
    const g = groups.find((x) => x.id === moved.groupId);
    if (g) g.open = true;
  }
  tabs.splice(to, 0, moved);
  renderTabs();
  schedulePersist(200);
}

function moveTabToGroup(id, gid) {
  const t = tabs.find((x) => x.id === id);
  if (!t) return;
  t.groupId = gid || null;
  const g = gid ? groups.find((x) => x.id === gid) : null;
  if (g) {
    g.open = true;
    // grouped tabs sit next to their siblings in the flat order
    tabs.splice(tabs.indexOf(t), 1);
    const sibs = groupTabs(gid);
    const at = sibs.length ? tabs.indexOf(sibs[sibs.length - 1]) + 1 : tabs.length;
    tabs.splice(at, 0, t);
  }
  renderTabs();
  schedulePersist(200);
}

function groupInsertIdxForTab(id) {
  const g = groupOf(tabs.find((x) => x.id === id));
  return g ? groups.indexOf(g) + 1 : groups.length;
}

function groupDialog({ title, initial, color, confirmLabel, onDone }) {
  const body = el('div', 'gform');
  const nm = el('input', 'gname');
  nm.type = 'text';
  nm.value = initial || '';
  nm.placeholder = 'group name';

  const sw = el('div', 'gswatches');
  const custom = el('input', 'gcustom');
  custom.type = 'color';
  let picked = color || GROUP_COLORS[3];

  const mark = () => {
    sw.querySelectorAll('.gsw').forEach((s) => s.classList.toggle('on', s.dataset.c === picked));
    if (/^#[0-9a-f]{6}$/i.test(picked)) custom.value = picked;
  };
  for (const c of GROUP_COLORS) {
    const s = el('button', 'gsw');
    s.type = 'button';
    s.dataset.c = c;
    s.style.background = c;
    s.title = c;
    s.onclick = () => { picked = c; mark(); };
    sw.append(s);
  }
  custom.oninput = () => { picked = custom.value; mark(); };
  mark();

  body.append(nm, sw, custom);

  openModal({
    title,
    body,
    actions: [
      { label: 'Cancel', value: 0 },
      { label: confirmLabel || 'Create', value: 1, kind: 'primary' },
    ],
    after: () => { setTimeout(() => { nm.focus(); nm.select(); }, 20); },
  }).then((ok) => {
    if (!ok) return;
    onDone(nm.value.trim() || initial || suggestGroupName(), picked);
  });
}

function pickColor(onPick) {
  const body = el('div', 'gform');
  const sw = el('div', 'gswatches');
  let done = () => {};
  for (const c of GROUP_COLORS) {
    const s = el('button', 'gsw');
    s.type = 'button';
    s.dataset.c = c;
    s.style.background = c;
    s.title = c;
    s.onclick = () => done(c);
    sw.append(s);
  }
  const custom = el('input', 'gcustom');
  custom.type = 'color';
  custom.value = '#00e676';
  const use = el('button', 'btn primary', 'use');
  use.onclick = () => done(custom.value);
  body.append(sw, custom, use);

  openModal({ title: 'group color', body, after: (d, b, finish) => { done = finish; } })
    .then((c) => { if (c) onPick(c); });
}

function newGroupDialog(gi) {
  groupDialog({
    title: 'new group',
    initial: suggestGroupName(),
    confirmLabel: 'Create',
    onDone: (name, color) => {
      const g = { id: 'g' + (++groupSeq), name, color: color || null, open: true };
      const at = Number.isInteger(gi) ? clamp(gi, 0, groups.length) : groups.length;
      groups.splice(at, 0, g);
      renderTabs();
      schedulePersist(200);
    },
  });
}

async function deleteGroup(g) {
  const n = groupTabs(g.id).length;
  const ok = await openModal({
    title: 'delete group',
    body: '<p style="color:var(--tx2)">Delete “' + escapeText(g.name) + '”? ' +
      (n ? 'Its ' + n + (n === 1 ? ' file moves' : ' files move') + ' out to ungrouped; nothing is closed.' : 'It is empty.') +
      '</p>',
    actions: [{ label: 'Cancel', value: 0 }, { label: 'Delete', value: 1, kind: 'danger' }],
  });
  if (!ok) return;
  groups = groups.filter((x) => x.id !== g.id);
  tabs.forEach((t) => { if (t.groupId === g.id) t.groupId = null; });
  renderTabs();
  schedulePersist(200);
}

async function copyText(s) {
  try { await navigator.clipboard.writeText(s); toast('copied · ' + s); }
  catch { toast('clipboard unavailable'); }
}

async function closeOthers(keep) {
  for (const t of tabs.filter((x) => x.id !== keep)) {
    if (tabs.some((x) => x.id === t.id)) await closeTab(t.id);
  }
}

async function closeAll() {
  for (const t of [...tabs]) {
    if (tabs.some((x) => x.id === t.id)) await closeTab(t.id);
  }
}

/* ── context menus ───────────────────────────────────────── */

function closeCtx() {
  ctx.hidden = true;
  ctx.textContent = '';
}

function openCtx(x, y, items) {
  closeCtx();
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { ctx.append(el('hr')); continue; }
    if (it.head) { ctx.append(el('div', 'chead', it.head)); continue; }
    const b = el('button', it.danger ? 'danger' : '');
    b.append(el('span', '', it.label));
    if (it.key) b.append(el('span', 'k', it.key));
    if (it.off) b.disabled = true;
    b.onclick = () => { closeCtx(); if (it.run) it.run(); };
    ctx.append(b);
  }
  ctx.hidden = false;
  ctx.style.left = '0px';
  ctx.style.top = '0px';
  const w = ctx.offsetWidth;
  const h = ctx.offsetHeight;
  ctx.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 4)) + 'px';
  ctx.style.top = Math.max(4, Math.min(y, window.innerHeight - h - 4)) + 'px';
}

function tabMenu(e, id) {
  const t = tabs.find((x) => x.id === id);
  if (!t) return;
  const moves = groups
    .filter((g) => g.id !== t.groupId)
    .map((g) => ({ label: g.name, run: () => moveTabToGroup(id, g.id) }));
  openCtx(e.clientX, e.clientY, [
    { label: 'New Group…', run: () => newGroupDialog(groupInsertIdxForTab(id)) },
    { sep: true },
    { label: 'Save', key: 'Ctrl+S', run: () => saveTab(t) },
    { label: 'Save As…', key: 'Ctrl+Shift+S', run: () => saveTab(t, true) },
    { label: 'Duplicate as New File…', run: () => duplicateTab(t) },
    t.path ? { label: 'Revert to Saved', run: () => revertTab(t) } : null,
    { sep: true },
    { label: 'Close', key: 'Ctrl+W', run: () => closeTab(id) },
    { label: 'Close Others', run: () => closeOthers(id) },
    { label: 'Close All', run: () => closeAll() },
    { sep: true },
    moves.length ? { head: 'move to group' } : null,
    ...moves,
    t.groupId ? { label: 'Remove from Group', run: () => moveTabToGroup(id, null) } : null,
    { sep: true },
    { label: 'Copy File Name', run: () => copyText(t.name) },
    t.path ? { label: 'Copy File Path', run: () => copyText(t.path) } : null,
  ]);
}

function groupMenu(e, id) {
  const g = groups.find((x) => x.id === id);
  if (!g) return;
  openCtx(e.clientX, e.clientY, [
    { label: 'New Group…', run: () => newGroupDialog(groups.indexOf(g) + 1) },
    { sep: true },
    { label: 'Rename…', run: () => groupDialog({
      title: 'rename group', initial: g.name, color: g.color, confirmLabel: 'Rename',
      onDone: (name) => { g.name = name; renderTabs(); schedulePersist(200); },
    }) },
    { label: 'Change Color…', run: () => pickColor((c) => { g.color = c; renderTabs(); schedulePersist(200); }) },
    { label: g.open === false ? 'Expand' : 'Collapse', run: () => { g.open = g.open === false; renderTabs(); schedulePersist(200); } },
    { sep: true },
    { label: 'New File Here', run: () => newTab(g.id) },
    { label: 'Ungroup All Tabs', run: () => {
      tabs.forEach((t) => { if (t.groupId === g.id) t.groupId = null; });
      renderTabs();
      schedulePersist(200);
    } },
    { sep: true },
    { label: 'Delete Group', danger: true, run: () => deleteGroup(g) },
  ]);
}

function appMenu(e) {
  openCtx(e.clientX, e.clientY, [
    { label: 'New', key: 'Ctrl+N', run: () => newTab() },
    { label: 'New Group…', run: () => newGroupDialog() },
    { label: 'Open…', key: 'Ctrl+O', run: () => openFiles() },
    { label: 'Save', key: 'Ctrl+S', run: () => saveTab(active()) },
    { label: 'Save As…', key: 'Ctrl+Shift+S', run: () => saveTab(active(), true) },
    { sep: true },
    { label: 'Find…', key: 'Ctrl+F', run: () => toggleFind(true) },
    { label: 'Outline…', key: 'Ctrl+Shift+O', run: openOutline },
    { label: 'Settings…', key: 'Ctrl+,', run: openSettings },
    { label: 'Theme editor…', run: openThemeEditor },
    { label: 'Cheat sheet', key: 'F1', run: openHelp },
    { sep: true },
    { label: 'Toggle Sidebar', key: 'Ctrl+B', run: toggleSidebar },
  ]);
}

function toggleSidebar() {
  prefs.sidebar = !prefs.sidebar;
  savePrefs();
  applyChrome();
}

document.addEventListener('mousedown', (e) => {
  if (!ctx.hidden && !ctx.contains(e.target)) closeCtx();
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !ctx.hidden) { e.stopPropagation(); closeCtx(); }
}, true);
window.addEventListener('blur', closeCtx);

function markActive() {
  tablist.querySelectorAll('.trow').forEach((r) => r.classList.toggle('on', Number(r.dataset.id) === activeId));
  refreshRow(active());
}

function refreshRow(t) {
  if (!t) return;
  const row = tablist.querySelector('.trow[data-id="' + t.id + '"]');
  if (!row) return;
  row.querySelector('.nm').textContent = t.name;
  row.querySelector('.dt').hidden = !t.modified;
}

function updateTitle() {
  const t = active();
  $('#tbName').textContent = t ? t.name : 'untitled.md';
  $('#tbDirty').hidden = !(t && t.modified);
  document.title = t ? t.name + ' — SH.MD' : 'SH.MD';
  $('#stPath').textContent = t && t.path ? t.path : 'no file';
}

/* ── editor view ──────────────────────────────────────────── */

function cursorPos() {
  const v = ta.value;
  const p = ta.selectionStart;
  let line = 1;
  let idx = -1;
  while ((idx = v.indexOf('\n', idx + 1)) !== -1 && idx < p) line++;
  const start = v.lastIndexOf('\n', p - 1) + 1;
  return { line, col: p - start + 1 };
}

function applyTransforms() {
  hlIn.style.transform = 'translate(' + -ta.scrollLeft + 'px,' + -ta.scrollTop + 'px)';
  gutterIn.style.transform = 'translateY(' + -ta.scrollTop + 'px)';
  updateCurLine();
}

function updateCurLine() {
  if (mode === 'view') { curLine.style.opacity = '0'; return; }
  const { line } = cursorPos();
  const y = 13 + (line - 1) * LH - ta.scrollTop;
  if (y < -LH || y > ta.clientHeight) { curLine.style.opacity = '0'; return; }
  curLine.style.opacity = '1';
  curLine.style.transform = 'translateY(' + y + 'px)';
}

const lineCache = new Map();

function inlineHL(s) {
  const re = /(`[^`]*`)|(\*\*[^*]+\*\*|__[^_]+__)|(\*[^*\n]+\*|_[^_\n]+_)|(~~[^~\n]+~~)|(!?\[[^\]]*\]\([^)]*\))|(<\/?[A-Za-z][^>]*>)/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    if (m.index > last) out += escText(s.slice(last, m.index));
    const tok = m[0];
    if (m[1]) out += '<span class="cd">' + escText(tok) + '</span>';
    else if (m[2]) out += '<span class="b">' + escText(tok) + '</span>';
    else if (m[3]) out += '<span class="it">' + escText(tok) + '</span>';
    else if (m[4]) out += '<span class="mk">' + escText(tok) + '</span>';
    else if (m[5]) out += '<span class="ln">' + escText(tok) + '</span>';
    else out += '<span class="tg">' + escText(tok) + '</span>';
    last = re.lastIndex;
  }
  return out + escText(s.slice(last));
}

function escText(s) {
  return s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
}

function mdLine(line) {
  const cached = lineCache.get(line);
  if (cached !== undefined) return cached;

  const src = line.replace(/\t/g, '  ');
  let m;
  let html;

  if ((m = /^(\s*)(`{3,}|~{3,})(.*)$/.exec(src))) {
    html = escText(m[1]) + '<span class="mk">' + escText(m[2]) + '</span><span class="tg">' + escText(m[3]) + '</span>';
  } else if ((m = /^(\s*)(#{1,6})(\s+)([\s\S]*)$/.exec(src))) {
    html = escText(m[1]) + '<span class="mk">' + m[2] + '</span>' + escText(m[3]) +
      '<span class="h">' + inlineHL(m[4]) + '</span>';
  } else if ((m = /^(\s*)(>)(\s?)([\s\S]*)$/.exec(src))) {
    html = escText(m[1]) + '<span class="mk">&gt;</span>' + escText(m[3]) +
      '<span class="q">' + inlineHL(m[4]) + '</span>';
  } else if ((m = /^(\s*)([-+*]|\d{1,9}[.)])(\s+)([\s\S]*)$/.exec(src))) {
    html = escText(m[1]) + '<span class="mk">' + escText(m[2]) + '</span>' + escText(m[3]) + inlineHL(m[4]);
  } else if ((m = /^(\s*)(-{3,}|\*{3,}|_{3,})\s*$/.exec(src))) {
    html = escText(m[1]) + '<span class="mk">' + escText(m[2]) + '</span>';
  } else {
    html = inlineHL(src);
  }

  if (lineCache.size > 3500) lineCache.clear();
  lineCache.set(line, html);
  return html;
}

/* Both the highlight layer and the gutter only paint the rows that can be
   seen (plus a small buffer), so a 100k-line file costs the same per keystroke
   as a 30-line one. Off-screen rows are skipped with a padding offset. */

const WINDOW_FULL = 1500;
let hlLines = null;
let hlPlain = false;
let hlStart = -1;
let hlEnd = -1;
let gutterCount = -1;
let gStart = -1;
let gEnd = -1;

function numbers(from, to) {
  let s = '';
  for (let i = from; i <= to; i++) s += i + '\n';
  return s;
}

function updateGutter(force) {
  const count = hlLines ? hlLines.length : 1;
  if (count !== gutterCount) {
    gutterCount = count;
    gutter.style.width = clamp(30 + String(count).length * 8, 40, 78) + 'px';
    gStart = gEnd = -1;
  }

  let first;
  let last;
  if (count <= WINDOW_FULL) { first = 1; last = count; }
  else {
    first = Math.max(1, Math.floor(ta.scrollTop / LH) - 2);
    last = Math.min(count, first + Math.ceil(ta.clientHeight / LH) + 8);
  }
  if (!force && first === gStart && last === gEnd) return;
  gStart = first;
  gEnd = last;
  gutterIn.style.paddingTop = 13 + (first - 1) * LH + 'px';
  gutterIn.textContent = numbers(first, last);
}

function updateHighlight(force) {
  if (!hlLines) return;
  const count = hlLines.length;
  let first;
  let last;
  if (count <= WINDOW_FULL) { first = 1; last = count; }
  else {
    first = Math.max(1, Math.floor(ta.scrollTop / LH) - 3);
    last = Math.min(count, first + Math.ceil(ta.clientHeight / LH) + 12);
  }
  if (!force && first === hlStart && last === hlEnd) return;
  hlStart = first;
  hlEnd = last;

  let out = '';
  for (let i = first; i <= last; i++) {
    const line = hlLines[i - 1] ?? '';
    out += (hlPlain ? escText(line) : mdLine(line)) + '\n';
  }
  hlIn.style.paddingTop = 13 + (first - 1) * LH + 'px';
  hlIn.innerHTML = out;
}

function refreshHL() {
  const text = ta.value;
  hlPlain = text.length > 600000;
  hlLines = text.split('\n');
  hlStart = hlEnd = gStart = gEnd = -1;
  updateGutter(true);
  updateHighlight(true);
  applyTransforms();
}

function syncScroll() {
  applyTransforms();
  if (gutterCount > WINDOW_FULL) updateGutter();
  if (hlLines && hlLines.length > WINDOW_FULL) updateHighlight();
}

let statsTimer = 0;
function refreshStats() {
  const v = ta.value;
  const words = v.trim() ? v.trim().split(/\s+/).length : 0;
  $('#stWords').textContent = words.toLocaleString() + (words === 1 ? ' word' : ' words');
  $('#stChars').textContent = v.length.toLocaleString() + ' chars';
  $('#stTokens').textContent = '~' + Math.ceil(v.length / 4).toLocaleString() + ' tok';
  const lines = v ? v.split('\n').length : 1;
  $('#stLines').textContent = lines.toLocaleString() + (lines === 1 ? ' line' : ' lines');
}

function refreshCursor() {
  const { line, col } = cursorPos();
  $('#stPos').textContent = 'ln ' + line + ', col ' + col;
  updateCurLine();
}

function refreshAll() {
  refreshHL();
  refreshStats();
  refreshCursor();
  syncScroll();
  if (mode !== 'edit') renderPreview();
  else previewDirty = true;
}

/* ── preview ──────────────────────────────────────────────── */

let previewDirty = true;
let previewTimer = 0;

const PREVIEW_LIMIT = 500000;

function renderPreview() {
  if (ta.value.length > PREVIEW_LIMIT) {
    pv.innerHTML = '<p class="mut">This document is too large for a live preview (over 500 KB). Switch to edit mode with Ctrl+E.</p>';
    previewDirty = false;
    return;
  }
  const y = pv.scrollTop;
  pv.innerHTML = renderMarkdown(ta.value);
  if (mode === 'split') pv.scrollTop = y;
  previewDirty = false;
}

function schedulePreview(delay) {
  if (mode === 'edit') { previewDirty = true; return; }
  const wait = delay ?? (ta.value.length > 120000 ? 380 : 110);
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => { previewTimer = 0; renderPreview(); }, wait);
}

/* Copying rendered text used to hand the clipboard a rich-text flavour that
   carried <br> tags and a trailing blank line. Build clean plain text instead. */
function selectionToText(range) {
  const box = document.createElement('div');
  box.append(range.cloneContents());
  box.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  box.querySelectorAll('p, div, li, tr, h1, h2, h3, h4, h5, h6, blockquote, pre, table, hr')
    .forEach((n) => n.append('\n'));
  return box.textContent
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '');
}

pv.addEventListener('copy', (e) => {
  const sel = window.getSelection();
  if (!e.clipboardData || !sel || sel.isCollapsed || !sel.rangeCount) return;
  const text = selectionToText(sel.getRangeAt(0));
  if (!text) return;
  e.clipboardData.setData('text/plain', text);
  e.preventDefault();
});

pv.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-cb]');
  if (btn) {
    try {
      const raw = codeText(Number(btn.dataset.cb)).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      await navigator.clipboard.writeText(raw);
      btn.textContent = 'copied';
      btn.classList.add('ok');
      setTimeout(() => { btn.textContent = 'copy'; btn.classList.remove('ok'); }, 1300);
    } catch { toast('clipboard unavailable'); }
    return;
  }
  const a = e.target.closest('a');
  if (a) {
    e.preventDefault();
    try { await navigator.clipboard.writeText(a.href); toast('link copied'); } catch {}
  }
});

/* ── modes, theme, font ───────────────────────────────────── */

function applyMode(m) {
  mode = m;
  document.body.classList.remove('mode-edit', 'mode-split', 'mode-view');
  document.body.classList.add('mode-' + m);
  document.querySelectorAll('.mb').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  $('#stMode').textContent = m;
  prefs.mode = m;
  savePrefs();
  if (HAS_TA && tabs.length) schedulePersist(250);
  if (m !== 'edit') renderPreview();
  else {
    // release the rendered document; it is rebuilt when you go back to split
    pv.textContent = '';
    previewDirty = true;
    updateCurLine();
  }
  syncScroll();
}

function applyTheme(key) {
  if (!THEMES[key]) key = 'matrix';
  const t = themeOf(key);
  const s = document.documentElement.style;
  const set = (name, v) => s.setProperty(name, v);
  set('--bg', t.bg); set('--bg2', t.bg2); set('--bg3', t.bg3);
  set('--bd', t.bd); set('--bd2', t.bd2);
  set('--tx', t.tx); set('--tx2', t.tx2); set('--tx3', t.tx3); set('--tx4', t.tx4 || t.tx3);
  set('--ac', t.ac); set('--acd', 'color-mix(in srgb, ' + t.ac + ' 18%, ' + t.bg + ')');
  set('--link', t.link);
  set('--tok-k', t.k); set('--tok-s', t.s); set('--tok-n', t.n); set('--tok-c', t.c);
  set('--sel', t.ac + '2e');
  document.documentElement.dataset.theme = key;
  document.body.classList.toggle('light', !!t.light);
  $('#stTheme').textContent = t.name;
  prefs.theme = key;
  savePrefs();
}

function setFontSize(n) {
  FS = clamp(Math.round(n), 11, 22);
  LH = Math.round(FS * 1.6);
  document.documentElement.style.setProperty('--fs', FS + 'px');
  document.documentElement.style.setProperty('--lh', LH + 'px');
  prefs.fontSize = FS;
  savePrefs();
  refreshHL();
  document.querySelectorAll('[data-fs]').forEach((b) => { b.textContent = FS + 'px'; });
}

function applyChrome() {
  const collapsed = prefs.sidebar === false;
  document.body.classList.toggle('scan', !!prefs.scan);
  document.body.classList.toggle('no-side', collapsed);
  gutter.style.display = prefs.lines === false ? 'none' : '';
  $('#stMode').textContent = mode;
  document.querySelectorAll('.mb').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));

  const side = $('#bSide');
  if (side) {
    side.textContent = collapsed ? '[>]' : '[<]';
    side.title = (collapsed ? 'show' : 'hide') + ' sidebar (Ctrl+B)';
    side.setAttribute('aria-expanded', String(!collapsed));
  }
}

/* ── files ────────────────────────────────────────────────── */

const FILTERS = [
  { name: 'Markdown', extensions: ['md', 'markdown', 'mdx', 'txt'] },
  { name: 'Text & code', extensions: ['txt', 'log', 'json', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'csv', 'html', 'css', 'js', 'ts', 'py', 'rs', 'go', 'sh', 'bat', 'ps1'] },
  { name: 'All files', extensions: ['*'] },
];

async function pickOpen() {
  const files = await inv('plugin:dialog|open', { options: { multiple: true, title: 'Open markdown files', filters: FILTERS } });
  return files == null ? [] : Array.isArray(files) ? files : [files];
}

async function pickSave(defaultPath, filters = FILTERS) {
  return inv('plugin:dialog|save', { options: { defaultPath, filters, title: 'Save' } });
}

async function openFiles(paths) {
  let list = paths;
  if (!list) {
    try { list = await pickOpen(); } catch (e) { toast('file dialog unavailable'); return; }
  }
  for (const path of list) {
    const existing = tabs.find((t) => t.path === path);
    if (existing) { activate(existing.id); continue; }
    try {
      const content = await inv('read_file', { path });
      const t = addTab({ path, content, diskHash: hashText(content) });
      renderTabs();
      await activate(t.id, false);
      toast('opened · ' + t.name);
    } catch (e) {
      toast('cannot read ' + base(path));
    }
  }
  schedulePersist(200);
}

async function saveTab(t = active(), forceAs = false) {
  if (!t) return false;

  let content = t.id === activeId ? ta.value : t.content;
  if (content == null) {
    try { content = await inv('read_file', { path: t.path }); } catch { content = ''; }
  }

  let path = t.path;
  if (!path || forceAs) {
    try {
      path = await pickSave(t.name || 'untitled.md');
    } catch { toast('file dialog unavailable'); return false; }
    if (!path) return false;
    if (!/\.[A-Za-z0-9]{1,8}$/.test(path)) path += '.md';
  }

  // someone else edited the file since we read it?
  if (!forceAs && t.diskHash != null) {
    let disk = null;
    try { disk = await inv('read_file', { path }); } catch {}
    if (disk != null && hashText(disk) !== t.diskHash) {
      const choice = await openModal({
        title: 'file changed on disk',
        body: '<p style="color:var(--tx2)">' + escapeText(t.name) +
          ' was changed by another program. Overwrite it with the editor copy, or reload it from disk?</p>',
        actions: [
          { label: 'Cancel', value: 'cancel' },
          { label: 'Reload', value: 'reload', kind: 'danger' },
          { label: 'Overwrite', value: 'overwrite', kind: 'primary' },
        ],
      });
      if (choice === 'reload') {
        t.content = disk;
        t.diskHash = hashText(disk);
        t.modified = false;
        if (t.id === activeId) { ta.value = disk; refreshAll(); }
        refreshRow(t);
        updateTitle();
        toast('reloaded from disk');
        return true;
      }
      if (choice !== 'overwrite') return false;
    }
  }

  try {
    await inv('write_file', { path, content });
  } catch (e) {
    toast('save failed');
    return false;
  }

  t.path = path;
  t.name = base(path);
  t.content = content;
  t.modified = false;
  t.diskHash = hashText(content);
  refreshRow(t);
  updateTitle();
  schedulePersist(200);
  toast('saved · ' + t.name);
  return true;
}

async function exportHtml() {
  const t = active();
  if (!t) return;
  const name = (t.name || 'document').replace(/\.(md|markdown|mdx|txt)$/i, '') || 'document';
  let path;
  try {
    path = await pickSave(name + '.html', [{ name: 'HTML', extensions: ['html'] }]);
  } catch { toast('file dialog unavailable'); return; }
  if (!path) return;
  if (!/\.html?$/i.test(path)) path += '.html';

  const th = themeOf(prefs.theme);
  const css = `:root{color-scheme:${th.light ? 'light' : 'dark'}}
html{background:${th.bg};color:${th.tx}}
body{margin:0 auto;padding:48px 24px;max-width:820px;font:16px/1.65 ui-monospace,"Cascadia Mono",Consolas,monospace;background:${th.bg};color:${th.tx}}
h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.6em 0 .55em;color:${th.tx}}
h1,h2{padding-bottom:.25em;border-bottom:1px solid ${th.bd}}
h3{color:${th.ac}}
a{color:${th.link};text-decoration:none;border-bottom:1px solid ${th.link}55}
p{margin:.8em 0}
code{font-size:.9em;padding:1px 5px;background:${th.bg2};border:1px solid ${th.bd};border-radius:3px;color:${th.s}}
pre{background:${th.bg2};border:1px solid ${th.bd};border-radius:6px;padding:14px 16px;overflow:auto}
pre code{background:none;border:0;padding:0;color:${th.tx}}
blockquote{margin:1em 0;padding:.4em 1em;border-left:2px solid ${th.ac};background:${th.bg2};color:${th.tx2}}
hr{border:0;border-top:1px solid ${th.bd};margin:1.6em 0}
table{border-collapse:collapse;width:100%}
th,td{border:1px solid ${th.bd};padding:6px 10px;text-align:left}
th{background:${th.bg2}}
img{max-width:100%}
.cb-h{display:none}
.t-k{color:${th.k}}.t-s{color:${th.s}}.t-n{color:${th.n}}.t-c{color:${th.c};font-style:italic}`;

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t.name.replace(/[<>&]/g, '')}</title><style>${css}</style></head>
<body>${renderMarkdown(ta.value)}</body></html>`;

  try {
    await inv('write_file', { path, content: html });
    toast('exported · ' + base(path));
  } catch { toast('export failed'); }
}

/* ── persistence ──────────────────────────────────────────── */

function schedulePersist(delay = 800) {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persist, delay);
}

async function persist() {
  persistTimer = 0;
  if (!HAS_TA) return;
  flush();

  let budget = 6 * 1024 * 1024;
  const data = {
    v: 2,
    mode,
    active: Math.max(0, tabs.findIndex((t) => t.id === activeId)),
    groups: groups.map((g) => ({ id: g.id, name: g.name, color: g.color, open: g.open !== false })),
    tabs: tabs.map((t) => {
      let content = null;
      if (t.modified || !t.path) {
        if (t.content.length <= budget) { content = t.content; budget -= t.content.length; }
        else content = null;
      }
      return { path: t.path, name: t.name, content, modified: !!t.modified, groupId: t.groupId || null };
    }),
  };

  try { await inv('save_state', { json: JSON.stringify(data) }); } catch {}
}

async function revertTab(t = active()) {
  if (!t || !t.path) {
    toast('nothing saved to revert to');
    return false;
  }
  if (t.modified) {
    const ok = await openModal({
      title: 'revert to saved',
      body: '<p style="color:var(--tx2)">Discard the editor copy of ' + escapeText(t.name) +
        ' and reload it from disk?</p>',
      actions: [{ label: 'Cancel', value: 0 }, { label: 'Revert', value: 1, kind: 'danger' }],
    });
    if (!ok) return false;
  }
  try {
    const disk = await inv('read_file', { path: t.path });
    t.content = disk;
    t.diskHash = hashText(disk);
    t.modified = false;
    if (t.id === activeId) {
      ta.value = disk;
      refreshAll();
    }
    refreshRow(t);
    updateTitle();
    schedulePersist(200);
    toast('reverted · ' + t.name);
    return true;
  } catch {
    toast('cannot read file');
    return false;
  }
}

/* The 1.x build keeps its tab list in session.json in this same app-data folder.
   On first run, adopt it so nothing has to be reopened by hand. */
async function importOldSession() {
  let dir = '';
  try { const info = await inv('app_info'); dir = (info && (info.dataDir || info.data_dir)) || ''; } catch {}
  if (!dir) return null;
  const sep = dir.includes('\\') ? '\\' : '/';
  try {
    const raw = await inv('read_file', { path: dir.replace(/[\\/]+$/, '') + sep + 'session.json' });
    const j = JSON.parse(raw);
    if (!j || j.v === 2 || !Array.isArray(j.tabs) || !j.tabs.length) return null;
    const list = j.tabs.filter((t) => t && t.path);
    if (!list.length) return null;
    return {
      v: 2,
      imported: true,
      active: Math.max(0, j.tabs.findIndex((t) => t && t.active)),
      groups: Array.isArray(j.groups) ? j.groups : [],
      tabs: list.map((t) => ({
        path: t.path, name: base(t.path), content: null, modified: false, groupId: t.groupId || null,
      })),
    };
  } catch {
    return null;
  }
}

async function restore() {
  let st = null;
  try {
    const raw = await inv('load_state');
    if (raw) st = JSON.parse(raw);
  } catch {}

  if (!st || !Array.isArray(st.tabs) || !st.tabs.length) {
    st = (await importOldSession()) || st;
  } else if (!Array.isArray(st.groups)) {
    // this session predates groups: take the tab groups from the 1.x session
    const legacy = await importOldSession();
    if (legacy && Array.isArray(legacy.groups) && legacy.groups.length) {
      const byPath = new Map();
      for (const s of legacy.tabs) if (s.path) byPath.set(s.path, s.groupId || null);
      st.groups = legacy.groups;
      for (const s of st.tabs) {
        if (s.path && byPath.has(s.path)) s.groupId = byPath.get(s.path);
      }
      st.grouped = true;
    }
  }

  if (st && ['edit', 'view', 'split'].includes(st.mode) && st.mode !== mode) {
    applyMode(st.mode);
  }

  if (st && Array.isArray(st.groups)) {
    groups = st.groups
      .filter((g) => g && g.id)
      .map((g) => ({
        id: String(g.id),
        name: String(g.name || 'group'),
        color: typeof g.color === 'string' ? g.color : null,
        open: g.open !== false,
      }));
    groupSeq = groups.reduce((m, g) => Math.max(m, parseInt(String(g.id).replace(/\D/g, ''), 10) || 0), 0);
  }

  if (st && Array.isArray(st.tabs)) {
    for (const s of st.tabs) {
      const dirty = !!s.modified || !s.path;
      // clean file tabs stay lazy: only their name is kept until you click them
      addTab({
        path: s.path || null,
        name: s.name,
        content: dirty ? s.content ?? '' : null,
        modified: !!s.modified,
        groupId: groups.some((g) => g.id === s.groupId) ? s.groupId : null,
      });
    }
  }

  if (!tabs.length) addTab({ name: 'welcome.md', content: WELCOME });

  renderTabs();
  const start = st && Number.isInteger(st.active) ? clamp(st.active, 0, tabs.length - 1) : 0;
  activeId = 0;
  for (let i = 0; i < tabs.length; i++) {
    if (await activate(tabs[(start + i) % tabs.length].id, false)) {
      if (st && (st.imported || st.grouped)) schedulePersist(400);
      return;
    }
  }
  // every remembered file is gone: start clean
  tabs = [];
  const nt = addTab({ name: 'untitled.md', content: '' });
  renderTabs();
  await activate(nt.id, false);
}

/* ── markdown insertion ───────────────────────────────────── */

function afterEdit() {
  const t = active();
  if (t) {
    t.content = ta.value;
    if (!t.modified) { t.modified = true; refreshRow(t); updateTitle(); }
  }
  refreshHL();
  refreshStats();
  refreshCursor();
  schedulePreview();
  if (prefs.autosave) schedulePersist(1200);
}

function wrap(before, after, placeholder) {
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const sel = ta.value.slice(s, e) || placeholder;
  ta.setRangeText(before + sel + after, s, e, 'end');
  ta.selectionStart = s + before.length;
  ta.selectionEnd = s + before.length + sel.length;
  ta.focus();
  afterEdit();
}

function prefixLines(prefix) {
  const v = ta.value;
  let s = v.lastIndexOf('\n', ta.selectionStart - 1) + 1;
  let e = v.indexOf('\n', ta.selectionEnd);
  if (e === -1) e = v.length;
  const block = v.slice(s, e);
  ta.setRangeText(block.split('\n').map((l) => prefix + l).join('\n'), s, e, 'end');
  ta.focus();
  afterEdit();
}

function insertMd(kind) {
  if (mode === 'view') applyMode('split');
  switch (kind) {
    case 'bold': return wrap('**', '**', 'bold');
    case 'italic': return wrap('*', '*', 'italic');
    case 'code': return wrap('`', '`', 'code');
    case 'fence': return wrap('```\n', '\n```', 'code');
    case 'heading': return prefixLines('## ');
    case 'list': return prefixLines('- ');
    case 'quote': return prefixLines('> ');
    case 'link': return wrap('[', '](https://)', 'text');
    case 'table': return wrap('', '', '| column | column |\n|--------|--------|\n| cell   | cell   |');
    case 'hr': return wrap('\n---\n', '', '');
  }
}

/* ── find & replace ───────────────────────────────────────── */

let matches = [];
let matchIdx = -1;

const flag = (elm) => elm.classList.contains('on');

function buildMatches(keepIdx = false) {
  const q = fFind.value;
  matches = [];
  const prev = matchIdx;

  if (q) {
    const src = ta.value;
    if (flag($('#fRegex'))) {
      let re;
      try { re = new RegExp(q, 'g' + (flag($('#fCase')) ? '' : 'i')); }
      catch { fCount.textContent = 'bad regex'; return; }
      let m;
      while ((m = re.exec(src))) {
        matches.push([m.index, m.index + m[0].length]);
        if (!m[0].length) re.lastIndex++;
        if (matches.length > 20000) break;
      }
    } else {
      const cs = flag($('#fCase'));
      const hay = cs ? src : src.toLowerCase();
      const needle = cs ? q : q.toLowerCase();
      let i = 0;
      while (needle && (i = hay.indexOf(needle, i)) !== -1) {
        matches.push([i, i + needle.length]);
        i += needle.length;
        if (matches.length > 20000) break;
      }
    }
  }

  matchIdx = keepIdx && prev >= 0 ? clamp(prev, 0, Math.max(0, matches.length - 1)) : matches.length ? 0 : -1;
  updateMatchCount();
}

function updateMatchCount() {
  fCount.textContent = matches.length ? (matchIdx + 1) + '/' + matches.length : '0';
}

function gotoMatch(i) {
  if (!matches.length) return;
  matchIdx = (i + matches.length) % matches.length;
  const [s, e] = matches[matchIdx];
  ta.focus();
  ta.setSelectionRange(s, e);
  const line = ta.value.slice(0, s).split('\n').length;
  ta.scrollTop = Math.max(0, (line - 1) * LH - ta.clientHeight / 2);
  syncScroll();
  refreshCursor();
  updateMatchCount();
}

function replaceOne() {
  if (matchIdx < 0 || !matches.length) return;
  const [s, e] = matches[matchIdx];
  ta.setRangeText(fRep.value, s, e, 'end');
  ta.focus();
  afterEdit();
  const at = matchIdx;
  buildMatches(false);
  gotoMatch(Math.min(at, matches.length - 1));
}

function replaceAll() {
  if (!matches.length) return;
  for (let i = matches.length - 1; i >= 0; i--) {
    const [s, e] = matches[i];
    ta.setRangeText(fRep.value, s, e, 'end');
  }
  ta.focus();
  afterEdit();
  buildMatches(false);
  toast('replaced ' + matches.length + ' occurrences');
}

function toggleFind(show) {
  const on = show == null ? findbar.hasAttribute('hidden') : show;
  if (on) {
    findbar.removeAttribute('hidden');
    fFind.focus();
    fFind.select();
    if (fFind.value) buildMatches(true);
  } else {
    findbar.setAttribute('hidden', '');
    ta.focus();
  }
}

/* ── popup menu ───────────────────────────────────────────── */

function closeMenu() { menu.setAttribute('hidden', ''); menu.textContent = ''; }

function showMenu(anchor, items) {
  closeMenu();
  for (const item of items) {
    if (item === '-') { menu.append(el('hr')); continue; }
    const b = el('button', item.danger ? 'danger' : '');
    b.append(el('span', '', item.label));
    if (item.key) b.append(el('span', 'k', item.key));
    b.onclick = () => { closeMenu(); item.run(); };
    menu.append(b);
  }
  menu.removeAttribute('hidden');
  const r = anchor.getBoundingClientRect();
  menu.style.left = Math.min(r.left, window.innerWidth - 230) + 'px';
  menu.style.top = r.bottom + 4 + 'px';
}

/* ── dialogs ──────────────────────────────────────────────── */

let modalDone = null;

function closeModal() {
  modalRoot.classList.remove('on');
  modalRoot.textContent = '';
  if (modalDone) { const d = modalDone; modalDone = null; d(null); }
}

function openModal(opts) {
  return new Promise((resolve) => {
    closeModal();
    modalDone = null;
    modalRoot.textContent = '';
    modalRoot.classList.add('on');

    const dlg = el('div', 'dlg');
    if (opts.width) dlg.style.width = opts.width;

    const head = el('div', 'dlg-h');
    head.append(el('span', '', opts.title || ''));
    const x = el('button', 'ib', '✕');
    x.onclick = () => finish(null);
    head.append(x);

    const body = el('div', 'dlg-b');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.append(opts.body);

    dlg.append(head, body);

    const actions = opts.actions || [];
    if (actions.length) {
      const foot = el('div', 'dlg-f');
      for (const a of actions) {
        const b = el('button', 'btn ' + (a.kind || ''), a.label);
        b.onclick = () => finish(a.value);
        foot.append(b);
      }
      dlg.append(foot);
    }

    const scrim = el('div', 'scrim');
    scrim.onclick = () => finish(null);

    modalRoot.append(scrim, dlg);
    modalDone = finish;
    opts.after?.(dlg, body, finish);
    setTimeout(() => { const f = dlg.querySelector('input,button.btn.primary,button.btn'); f?.focus(); }, 20);

    function finish(v) {
      modalDone = null;
      modalRoot.classList.remove('on');
      modalRoot.textContent = '';
      resolve(v);
    }
  });
}

function askSave(t) {
  return openModal({
    title: 'unsaved changes',
    body: `<p style="color:var(--tx2)">${escapeText(t.name)} has changes that are not on disk.</p>`,
    actions: [
      { label: 'Cancel', value: 'cancel' },
      { label: "Don't save", value: 'discard', kind: 'danger' },
      { label: 'Save', value: 'save', kind: 'primary' },
    ],
  }).then((v) => v || 'cancel');
}

function escapeText(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function toggleSwitch(on) {
  const s = el('button', 'switch' + (on ? ' on' : ''));
  s.type = 'button';
  s.setAttribute('role', 'switch');
  s.setAttribute('aria-checked', String(!!on));
  s.onclick = () => {
    const next = !s.classList.contains('on');
    s.classList.toggle('on', next);
    s.setAttribute('aria-checked', String(next));
    s.dispatchEvent(new CustomEvent('toggle', { detail: next }));
  };
  return s;
}

function row(label, hint, control) {
  const r = el('div', 'row');
  const l = el('div');
  l.append(el('div', 'lbl', label));
  if (hint) l.append(el('div', 'hint', hint));
  r.append(l, control);
  return r;
}

/* ── heading outline ─────────────────────────────────────── */

function docHeadings() {
  const out = [];
  const lines = ta.value.split('\n');
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) { fenced = !fenced; continue; }
    if (fenced) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(lines[i]);
    if (m) out.push({ level: m[1].length, text: m[2].replace(/[*_`~]/g, ''), line: i });
  }
  return out;
}

function jumpToLine(line) {
  if (mode === 'view') applyMode('split');
  const lines = ta.value.split('\n');
  let pos = 0;
  for (let i = 0; i < line && i < lines.length; i++) pos += lines[i].length + 1;
  ta.focus();
  ta.setSelectionRange(pos, pos);
  const lh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh')) || LH;
  ta.scrollTop = Math.max(0, line * lh - ta.clientHeight / 3);
  syncScroll();
  refreshCursor();
}

function openOutline() {
  const heads = docHeadings();
  const body = el('div', 'outline');
  const input = el('input', 'ofilter');
  input.type = 'text';
  input.placeholder = heads.length ? 'filter ' + heads.length + ' headings…' : 'no headings in this file';
  input.disabled = !heads.length;
  const list = el('div', 'olist');
  body.append(input, list);

  let jump = () => {};
  const render = () => {
    list.textContent = '';
    const q = input.value.trim().toLowerCase();
    const hits = heads.filter((h) => !q || h.text.toLowerCase().includes(q));
    if (!hits.length) { list.append(el('div', 'oempty', 'no match')); return; }
    for (const h of hits) {
      const b = el('button', 'oitem');
      b.style.paddingLeft = 6 + (h.level - 1) * 12 + 'px';
      b.append(el('span', 'olvl', '#'.repeat(h.level)), el('span', 'otxt', h.text), el('span', 'oln', 'ln ' + (h.line + 1)));
      b.onclick = () => jump(h.line);
      list.append(b);
    }
  };
  input.oninput = render;
  render();

  openModal({
    title: 'outline',
    body,
    width: '540px',
    actions: [{ label: 'Close', value: 0 }],
    after: (dlg, b, finish) => {
      jump = (line) => { finish(1); jumpToLine(line); };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const first = list.querySelector('.oitem');
          if (first) first.click();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(null);
        }
      });
    },
  });
}

/* ── duplicate a tab as a new file ───────────────────────── */

async function duplicateTab(t) {
  if (!t) return;
  let content = t.id === activeId ? ta.value : t.content;
  if (content == null && t.path) {
    try { content = await inv('read_file', { path: t.path }); } catch {}
  }
  content = content ?? '';

  const stem = (t.name || 'untitled.md').replace(/\.(md|markdown|mdx|txt)$/i, '');
  let path;
  try { path = await pickSave(stem + ' copy.md'); } catch { toast('file dialog unavailable'); return; }
  if (!path) return;
  if (!/\.[A-Za-z0-9]{1,8}$/.test(path)) path += '.md';

  try { await inv('write_file', { path, content }); } catch { toast('save failed'); return; }

  const nt = addTab({ path, content, diskHash: hashText(content), groupId: t.groupId || null });
  renderTabs();
  await activate(nt.id, false);
  toast('duplicated · ' + nt.name);
  schedulePersist(200);
}

function openSettings() {
  const body = el('div');

  const sw = el('div', 'swatches');
  for (const key of THEME_KEYS) {
    const t = themeOf(key);
    const b = el('button', 'sw' + (prefs.theme === key ? ' on' : ''));
    const chip = el('i');
    chip.style.background = t.ac;
    chip.style.boxShadow = 'inset 0 0 0 1px ' + t.bd2;
    b.append(chip, el('span', '', t.name));
    b.onclick = () => {
      sw.querySelectorAll('.sw').forEach((n) => n.classList.remove('on'));
      b.classList.add('on');
      applyTheme(key);
      if (mode !== 'edit') renderPreview();
    };
    sw.append(b);
  }
  body.append(row('Theme', 'Ctrl+T cycles', sw));

  const editBtn = el('button', 'btn', 'Open…');
  editBtn.onclick = openThemeEditor;
  body.append(row('Theme editor', 'edit the colours of the selected theme', editBtn));

  const stepper = el('div', 'stepper');
  const minus = el('button', 'btn', '−');
  const val = el('b', '', FS + 'px');
  val.dataset.fs = '1';
  const plus = el('button', 'btn', '+');
  minus.onclick = () => { setFontSize(FS - 1); val.textContent = FS + 'px'; };
  plus.onclick = () => { setFontSize(FS + 1); val.textContent = FS + 'px'; };
  stepper.append(minus, val, plus);
  body.append(row('Text size', 'Ctrl+- / Ctrl+= / Ctrl+0', stepper));

  const linesSw = toggleSwitch(prefs.lines !== false);
  linesSw.addEventListener('toggle', (e) => { prefs.lines = e.detail; savePrefs(); applyChrome(); });

  const scanSw = toggleSwitch(!!prefs.scan);
  scanSw.addEventListener('toggle', (e) => { prefs.scan = e.detail; savePrefs(); applyChrome(); });

  const autoSw = toggleSwitch(!!prefs.autosave);
  autoSw.addEventListener('toggle', (e) => { prefs.autosave = e.detail; savePrefs(); if (e.detail) schedulePersist(200); });

  body.append(
    row('Line numbers', null, linesSw),
    row('CRT scanlines', 'the retro look', scanSw),
    row('Autosave session', 'restore tabs and unsaved text on launch', autoSw),
  );

  const grid = el('dl', 'kv');
  const add = (k, v) => { grid.append(el('dt', '', k), el('dd', '', v)); };
  add('version', appInfo.version || '2.0.3');
  add('runtime', HAS_TA ? 'Tauri ' + (appInfo.tauri || 'v2') : 'browser');
  add('state dir', appInfo.dataDir || appInfo.data_dir || '—');
  add('offline', 'no network requests, no telemetry');
  body.append(el('div', 'dlg-h', 'about'), grid);

  const support = el('p', 'support-line', 'Free, offline, no ads. ');
  const tip = el('a', '', 'Buy me a coffee');
  tip.href = 'https://ko-fi.com/chaoscodify';
  tip.target = '_blank';
  tip.rel = 'noopener noreferrer';
  tip.addEventListener('click', (e) => {
    if (!HAS_TA) return;
    e.preventDefault();
    inv('plugin:opener|open_url', { url: tip.href, openWith: null }).catch(() => {
      window.open(tip.href, '_blank', 'noopener');
    });
  });
  support.append(tip);
  body.append(support);

  openModal({ title: 'settings', body, width: '600px', actions: [{ label: 'Done', value: 1, kind: 'primary' }] });
}

/* ── theme editor ─────────────────────────────────────────── */

function exportThemeData(key, colors) {
  const out = {};
  for (const [f] of THEME_FIELDS) out[f] = colors[f];
  return { name: (THEMES[key]?.name || key) + ' (custom)', theme: key, colors: out };
}

async function saveThemeFile(data) {
  const text = JSON.stringify(data, null, 2) + '\n';
  const name = (data.theme || 'custom') + '-theme.json';
  if (!HAS_TA) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('theme exported');
    return;
  }
  let path;
  try { path = await pickSave(name, [{ name: 'Theme', extensions: ['json'] }]); }
  catch { toast('file dialog unavailable'); return; }
  if (!path) return;
  if (!/\.json$/i.test(path)) path += '.json';
  try {
    await inv('write_file', { path, content: text });
    toast('theme exported · ' + base(path));
  } catch { toast('export failed'); }
}

function readBrowserFile(accept) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = async () => {
      try { resolve(await inp.files[0].text()); } catch { resolve(null); }
    };
    inp.click();
  });
}

async function loadThemeFile() {
  if (HAS_TA) {
    let files;
    try {
      files = await inv('plugin:dialog|open', { options: { multiple: false, title: 'Import theme', filters: [{ name: 'Theme', extensions: ['json'] }] } });
    } catch { toast('file dialog unavailable'); return null; }
    const path = Array.isArray(files) ? files[0] : files;
    if (!path) return null;
    try { return await inv('read_file', { path }); } catch { toast('cannot read file'); return null; }
  }
  return readBrowserFile('.json');
}

function openThemeEditor() {
  const key = THEMES[prefs.theme] ? prefs.theme : 'matrix';
  const base = THEMES[key];
  let cur = { ...base, ...((prefs.custom && prefs.custom[key]) || {}) };

  const wrap = el('div');
  const note = el('p', 'tnote', 'Editing “' + base.name + '”. Changes apply at once and are saved with your settings.');
  const grid = el('div', 'tform');
  const rows = {};

  const sections = [
    ['base', ['bg', 'bg2', 'bg3', 'bd', 'bd2']],
    ['text', ['tx', 'tx2', 'tx3', 'tx4', 'ac', 'link']],
    ['code', ['k', 's', 'n', 'c']],
  ];
  const fieldLabel = Object.fromEntries(THEME_FIELDS);
  for (const [sec, fields] of sections) {
    grid.append(el('div', 'tsec', sec));
    for (const f of fields) {
      const label = el('label', '', fieldLabel[f]);
      const picker = el('input', 'tpick');
      picker.type = 'color';
      picker.value = normHex(cur[f]) || '#000000';
      picker.setAttribute('aria-label', fieldLabel[f] + ' colour');
      const hex = el('input', 'thex');
      hex.type = 'text';
      hex.spellcheck = false;
      hex.maxLength = 7;
      hex.value = cur[f];
      hex.setAttribute('aria-label', fieldLabel[f] + ' hex value');
      rows[f] = { picker, hex };

      picker.oninput = () => {
        hex.value = picker.value;
        hex.classList.remove('bad');
        setColor(f, picker.value);
      };
      hex.oninput = () => {
        const v = normHex(hex.value);
        if (!v) { hex.classList.add('bad'); return; }
        hex.classList.remove('bad');
        picker.value = v;
        setColor(f, v);
      };
      hex.addEventListener('blur', () => {
        const v = normHex(hex.value);
        hex.classList.toggle('bad', !v);
        if (v) hex.value = v;
      });
      grid.append(label, picker, hex);
    }
  }

  function setColor(field, value) {
    cur[field] = value;
    if (value === base[field]) {
      if (prefs.custom[key]) {
        delete prefs.custom[key][field];
        if (!Object.keys(prefs.custom[key]).length) delete prefs.custom[key];
      }
    } else {
      prefs.custom[key] = { ...(prefs.custom[key] || {}), [field]: value };
    }
    savePrefs();
    applyTheme(key);
  }

  function refresh() {
    for (const f of Object.keys(rows)) {
      rows[f].picker.value = normHex(cur[f]) || '#000000';
      rows[f].hex.value = cur[f];
      rows[f].hex.classList.remove('bad');
    }
  }

  const bar = el('div', 'tbar');
  const reset = el('button', 'btn', 'Reset');
  reset.title = 'back to the built-in ' + base.name;
  reset.onclick = () => {
    delete prefs.custom[key];
    cur = { ...base };
    refresh();
    savePrefs();
    applyTheme(key);
    toast('reset to ' + base.name);
  };
  const exp = el('button', 'btn', 'Export…');
  exp.onclick = () => saveThemeFile(exportThemeData(key, cur));
  const imp = el('button', 'btn', 'Import…');
  imp.onclick = async () => {
    const text = await loadThemeFile();
    if (text == null) return;
    let data;
    try { data = JSON.parse(text); } catch { toast('not a valid theme file'); return; }
    if (!data || typeof data !== 'object') { toast('not a valid theme file'); return; }
    const src = data.colors && typeof data.colors === 'object' ? data.colors : data;
    const alias = { border: 'bd', border2: 'bd2', text: 'tx', text2: 'tx2', text3: 'tx3', text4: 'tx4', accent: 'ac' };
    const next = { ...cur };
    let n = 0;
    for (const [raw, val] of Object.entries(src)) {
      const f = alias[raw] || raw;
      if (!Object.prototype.hasOwnProperty.call(fieldLabel, f)) continue;
      const v = normHex(val);
      if (!v) continue;
      next[f] = v;
      n++;
    }
    if (!n) { toast('no colours in that file'); return; }
    for (const [f] of THEME_FIELDS) {
      if (next[f] !== cur[f]) setColor(f, next[f]);
    }
    cur = next;
    refresh();
    toast('theme imported · ' + n + (n === 1 ? ' colour' : ' colours'));
  };
  bar.append(reset, exp, imp, el('span', 'grow'));

  wrap.append(note, bar, grid);
  openModal({
    title: 'theme editor',
    body: wrap,
    width: '440px',
    actions: [{ label: 'Done', value: 1, kind: 'primary' }],
  });
}

function openHelp() {
  const body = el('div', 'help');
  body.innerHTML = `
    <div>
      <h4>editor</h4>
      <dl>
        <dt>Ctrl+N</dt><dd>new tab</dd>
        <dt>Ctrl+O</dt><dd>open files</dd>
        <dt>Ctrl+S</dt><dd>save</dd>
        <dt>Ctrl+Shift+S</dt><dd>save as</dd>
        <dt>Ctrl+W</dt><dd>close tab</dd>
        <dt>Ctrl+Tab</dt><dd>next tab</dd>
        <dt>Ctrl+E</dt><dd>cycle edit / view / split</dd>
        <dt>Ctrl+F</dt><dd>find &amp; replace</dd>
        <dt>Ctrl+Shift+O</dt><dd>heading outline</dd>
        <dt>Ctrl+T</dt><dd>next theme</dd>
        <dt>Ctrl+B</dt><dd>sidebar</dd>
        <dt>Ctrl+,</dt><dd>settings</dd>
        <dt>F1</dt><dd>this sheet</dd>
      </dl>
      <h4>formatting</h4>
      <dl>
        <dt>Ctrl+Shift+B</dt><dd>bold</dd>
        <dt>Ctrl+I</dt><dd>italic</dd>
        <dt>Ctrl+K</dt><dd>link</dd>
        <dt>Ctrl+Shift+K</dt><dd>code block</dd>
        <dt>Tab</dt><dd>indent selection</dd>
        <dt>Shift+Tab</dt><dd>outdent</dd>
      </dl>
    </div>
    <div>
      <h4>markdown</h4>
      <dl>
        <dt><code># title</code></dt><dd>heading 1-6</dd>
        <dt><code>**bold**</code></dt><dd>bold</dd>
        <dt><code>*italic*</code></dt><dd>italic</dd>
        <dt><code>~~gone~~</code></dt><dd>strikethrough</dd>
        <dt><code>\`code\`</code></dt><dd>inline code</dd>
        <dt><code>- item</code></dt><dd>list</dd>
        <dt><code>1. item</code></dt><dd>numbered list</dd>
        <dt><code>- [x] done</code></dt><dd>task list</dd>
        <dt><code>&gt; quote</code></dt><dd>blockquote</dd>
        <dt><code>[text](url)</code></dt><dd>link</dd>
        <dt><code>![alt](img)</code></dt><dd>image</dd>
        <dt><code>| a | b |</code></dt><dd>table</dd>
        <dt><code>---</code></dt><dd>divider</dd>
        <dt><code>\`\`\`lang</code></dt><dd>code block</dd>
      </dl>
    </div>`;
  openModal({ title: 'cheat sheet', body, width: '640px', actions: [{ label: 'Close', value: 1, kind: 'primary' }] });
}

/* ── key handling ─────────────────────────────────────────── */

ta.addEventListener('input', () => {
  lineCache.clear();
  const t = active();
  if (t) {
    t.content = ta.value;
    if (!t.modified) { t.modified = true; refreshRow(t); updateTitle(); }
  }

  refreshHL();
  refreshCursor();
  if (!findbar.hasAttribute('hidden') && ta.value.length < 300000) buildMatches(true);
  clearTimeout(statsTimer);
  statsTimer = setTimeout(refreshStats, 200);
  schedulePreview();
  if (prefs.autosave) schedulePersist(1200);
});

ta.addEventListener('scroll', () => requestAnimationFrame(syncScroll), { passive: true });
ta.addEventListener('click', refreshCursor);
ta.addEventListener('keyup', (e) => {
  if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key === 'PageUp' || e.key === 'PageDown' || e.shiftKey) refreshCursor();
});
ta.addEventListener('select', refreshCursor);
ta.addEventListener('compositionstart', () => document.body.classList.add('composing'));
ta.addEventListener('compositionend', () => {
  document.body.classList.remove('composing');
  ta.dispatchEvent(new Event('input'));
});

ta.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const v = ta.value;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;

    if (s !== en && v.slice(s, en).includes('\n')) {
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      const le = v.indexOf('\n', en);
      const end = le === -1 ? v.length : le;
      const block = v.slice(ls, end);
      const lines = block.split('\n');
      const out = e.shiftKey
        ? lines.map((l) => l.replace(/^ {1,2}/, '')).join('\n')
        : lines.map((l) => '  ' + l).join('\n');
      ta.setRangeText(out, ls, end, 'end');
      ta.selectionStart = ls;
      ta.selectionEnd = ls + out.length;
    } else if (e.shiftKey) {
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      const head = v.slice(ls, s);
      const cut = head.length - head.replace(/^ {1,2}/, '').length;
      if (cut) {
        ta.setRangeText('', ls, ls + cut, 'end');
        ta.selectionStart = ta.selectionEnd = Math.max(ls, s - cut);
      }
    } else {
      ta.setRangeText('  ', s, en, 'end');
    }
    ta.focus();
    afterEdit();
    return;
  }

  if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
    const v = ta.value;
    const s = ta.selectionStart;
    if (s !== ta.selectionEnd) return;
    const ls = v.lastIndexOf('\n', s - 1) + 1;
    const line = v.slice(ls, s);

    let m;
    if ((m = /^(\s*)([-+*]|\d{1,9}[.)])(\s+)(\[[ xX]\]\s+)?(.*)$/.exec(line))) {
      if (!m[5].trim()) {
        e.preventDefault();
        ta.setRangeText('\n' + m[1].slice(0, Math.max(0, m[1].length)), s, s, 'end');
        // empty item: clear the marker
        ta.setRangeText('', ls, s + 1, 'end');
        ta.focus();
        afterEdit();
        return;
      }
      const next = m[2].replace(/\d+/, (n) => String(Number(n) + 1));
      const mark = m[1] + next + m[3] + (m[4] ? '[ ] ' : '');
      e.preventDefault();
      ta.setRangeText('\n' + mark, s, s, 'end');
      ta.focus();
      afterEdit();
      return;
    }
    if ((m = /^(\s*>\s?)(.*)$/.exec(line))) {
      e.preventDefault();
      ta.setRangeText('\n' + (m[2].trim() ? m[1] : ''), s, s, 'end');
      ta.focus();
      afterEdit();
      return;
    }
  }
});

/* ── shortcuts ────────────────────────────────────────────── */

document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key;

  if (key === 'Escape') {
    if (modalRoot.classList.contains('on')) { closeModal(); e.preventDefault(); return; }
    if (!menu.hasAttribute('hidden')) { closeMenu(); e.preventDefault(); return; }
    if (!findbar.hasAttribute('hidden')) { toggleFind(false); e.preventDefault(); }
    return;
  }

  if (key === 'F1') { e.preventDefault(); openHelp(); return; }
  if (!mod) return;

  if (key === 'Tab') {
    e.preventDefault();
    cycleTab(e.shiftKey ? -1 : 1);
    return;
  }

  switch (key.toLowerCase()) {
    case 'n': e.preventDefault(); newTab(); break;
    case 'o': e.preventDefault(); if (e.shiftKey) openOutline(); else openFiles(); break;
    case 's': e.preventDefault(); saveTab(active(), e.shiftKey); break;
    case 'w': e.preventDefault(); if (active()) closeTab(activeId); break;
    case 'e': e.preventDefault(); applyMode(mode === 'edit' ? 'view' : mode === 'view' ? 'split' : 'edit'); break;
    case 'f': e.preventDefault(); toggleFind(); break;
    case 'b':
      e.preventDefault();
      if (e.shiftKey) insertMd('bold');
      else { prefs.sidebar = !prefs.sidebar; savePrefs(); applyChrome(); }
      break;
    case 'i': e.preventDefault(); insertMd('italic'); break;
    case 'k':
      e.preventDefault();
      insertMd(e.shiftKey ? 'fence' : 'link');
      break;
    case 't': e.preventDefault(); applyTheme(THEME_KEYS[(THEME_KEYS.indexOf(prefs.theme) + 1) % THEME_KEYS.length]); toast('theme · ' + prefs.theme); break;
    case ',': e.preventDefault(); openSettings(); break;
    case '/': e.preventDefault(); openHelp(); break;
    case '=': case '+': e.preventDefault(); setFontSize(FS + 1); break;
    case '-': e.preventDefault(); setFontSize(FS - 1); break;
    case '0': e.preventDefault(); setFontSize(DEFAULTS.fontSize); break;
  }
});

fFind.addEventListener('input', () => buildMatches(false));
fFind.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); e.shiftKey ? gotoMatch(matchIdx - 1) : gotoMatch(matchIdx + 1); }
  if (e.key === 'Escape') { toggleFind(false); }
});
fRep.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); replaceOne(); }
  if (e.key === 'Escape') { toggleFind(false); }
});
$('#fNext').onclick = () => gotoMatch(matchIdx + 1);
$('#fPrev').onclick = () => gotoMatch(matchIdx - 1);
$('#fRepOne').onclick = replaceOne;
$('#fRepAll').onclick = replaceAll;
$('#fClose').onclick = () => toggleFind(false);
$('#fCase').onclick = (e) => { e.currentTarget.classList.toggle('on'); buildMatches(false); };
$('#fRegex').onclick = (e) => { e.currentTarget.classList.toggle('on'); buildMatches(false); };

/* ── toolbar wiring ───────────────────────────────────────── */

$('#bFile').onclick = (e) => {
  e.stopPropagation();
  showMenu(e.currentTarget, [
    { label: 'New tab', key: 'Ctrl+N', run: newTab },
    { label: 'Open…', key: 'Ctrl+O', run: () => openFiles() },
    '-',
    { label: 'Save', key: 'Ctrl+S', run: () => saveTab(active()) },
    { label: 'Save as…', key: 'Ctrl+Shift+S', run: () => saveTab(active(), true) },
    { label: 'Revert to saved', run: () => revertTab(active()) },
    { label: 'Export to HTML…', run: exportHtml },
    { label: 'Close tab', key: 'Ctrl+W', run: () => closeTab(activeId) },
    '-',
    { label: 'Settings', key: 'Ctrl+,', run: openSettings },
    { label: 'Theme editor…', run: openThemeEditor },
    { label: 'Cheat sheet', key: 'F1', run: openHelp },
  ]);
};

document.querySelectorAll('.fmt').forEach((b) => { b.onclick = () => insertMd(b.dataset.md); });
document.querySelectorAll('.mb').forEach((b) => { b.onclick = () => applyMode(b.dataset.mode); });
$('#bFind').onclick = () => toggleFind();
$('#bSettings').onclick = openSettings;
$('#bNew').onclick = () => newTab();
$('#bOpen').onclick = () => openFiles();
$('#bSide').onclick = () => { prefs.sidebar = !prefs.sidebar; savePrefs(); applyChrome(); };

function newTab(groupId = null) {
  const g = groupId ? groups.find((x) => x.id === groupId) : null;
  if (g) g.open = true;
  const t = addTab({ name: 'untitled.md', content: '', groupId: g ? g.id : null });
  renderTabs();
  activate(t.id, false);
  ta.focus();
  schedulePersist(200);
}

document.addEventListener('click', (e) => {
  if (!menu.hasAttribute('hidden') && !menu.contains(e.target)) closeMenu();
});
window.addEventListener('resize', () => { closeMenu(); syncScroll(); });

/* ── right-click wiring ──────────────────────────────────── */

$('#toolbar').addEventListener('contextmenu', (e) => { e.preventDefault(); appMenu(e); });
$('#statusbar').addEventListener('contextmenu', (e) => { e.preventDefault(); appMenu(e); });
$('#titlebar').addEventListener('contextmenu', (e) => e.preventDefault());
$('#sidebar').addEventListener('contextmenu', (e) => {
  if (e.target.closest('.trow') || e.target.closest('.grow-row')) return;
  e.preventDefault();
  appMenu(e);
});

ta.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const sel = ta.selectionStart !== ta.selectionEnd;
  openCtx(e.clientX, e.clientY, [
    { label: 'Undo', key: 'Ctrl+Z', run: () => execEdit('undo') },
    { label: 'Redo', key: 'Ctrl+Shift+Z', run: () => execEdit('redo') },
    { sep: true },
    { label: 'Cut', key: 'Ctrl+X', off: !sel, run: () => execEdit('cut') },
    { label: 'Copy', key: 'Ctrl+C', off: !sel, run: () => execEdit('copy') },
    { label: 'Paste', key: 'Ctrl+V', run: pasteIntoEditor },
    { sep: true },
    { label: 'Select All', key: 'Ctrl+A', run: () => { ta.focus(); ta.select(); } },
  ]);
});

function execEdit(cmd) {
  ta.focus();
  try { document.execCommand(cmd); } catch {}
}

async function pasteIntoEditor() {
  try {
    const txt = (await navigator.clipboard.readText()).replace(/\r\n?/g, '\n');
    ta.focus();
    ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  } catch {
    toast('paste blocked — use Ctrl+V');
  }
}

pv.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  openCtx(e.clientX, e.clientY, [
    { label: 'Copy', key: 'Ctrl+C', run: () => { try { document.execCommand('copy'); } catch {} } },
    { label: 'Select All', key: 'Ctrl+A', run: () => {
      const r = document.createRange();
      r.selectNodeContents(pv);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    } },
  ]);
});

/* ── window chrome ────────────────────────────────────────── */

const win = getWin();

if (win) {
  $('#wMin').onclick = () => win.minimize();
  $('#wMax').onclick = () => win.toggleMaximize();
  $('#wClose').onclick = () => win.close();

  const bar = $('#titlebar');
  bar.addEventListener('mousedown', async (e) => {
    if (e.button !== 0 || e.target.closest('.wctl')) return;
    try { await win.startDragging(); } catch {}
  });
  bar.addEventListener('dblclick', (e) => {
    if (e.target.closest('.wctl')) return;
    win.toggleMaximize();
  });
} else {
  $('#wMin').hidden = true;
  $('#wMax').hidden = true;
  $('#wClose').hidden = true;
}

/* ── init ─────────────────────────────────────────────────── */

async function init() {
  setFontSize(prefs.fontSize);
  applyTheme(prefs.theme);
  applyChrome();
  applyMode(prefs.mode);

  if (HAS_TA) {
    try {
      TA.event.listen('shutdown', async () => {
        await persist();
        try { await inv('finish_close'); } catch {}
      });
    } catch {}
    try { appInfo = (await inv('app_info')) || appInfo; } catch {}
  }

  await restore();
  applyChrome();
  if (prefs.mode === 'edit') previewDirty = true;
  else renderPreview();

  window.addEventListener('beforeunload', () => { flush(); persist(); });
  ta.focus();
}

init();
