/* md.js — zero-dependency Markdown renderer + code highlighter.
   No network, no npm, no bundler. Roughly 9 KB.

   Supported: ATX + setext headings, fenced code (with highlighting),
   blockquotes, nested ordered/unordered lists, task lists, GFM tables,
   hr, inline code, bold/italic/strike, links, images, autolinks.
   Raw HTML is escaped on purpose: a prompt file should never execute. */

const CODE = [];

/** Raw text of the i-th fenced code block from the last render. */
export function codeText(i) { return CODE[i] ?? ''; }

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;');
}

/* ── inline ─────────────────────────────────────────────── */

function safeUrl(u) {
  const s = String(u).trim();
  return /^(?:javascript|vbscript):/i.test(s) ? '#' : esc(s);
}
function safeImg(u) {
  const s = String(u).trim();
  return /^(?:javascript|vbscript):/i.test(s) ? '' : esc(s);
}

function inline(raw) {
  if (!raw) return '';
  const stash = [];
  const keep = (html) => '\u0000' + (stash.push(html) - 1) + '\u0001';

  let s = String(raw);

  // code spans win over everything else
  s = s.replace(/(`+)([\s\S]*?)\1/g, (m, t, body) => keep('<code>' + esc(body.trim()) + '</code>'));

  // images, then links (images first so ![x](y) is not eaten by [x](y))
  s = s.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (m, alt, url, title) =>
    keep('<img src="' + safeImg(url) + '" alt="' + esc(alt) + '"' + (title ? ' title="' + esc(title) + '"' : '') +
      ' loading="lazy" decoding="async">'));
  s = s.replace(/\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (m, text, url, title) =>
    keep('<a href="' + safeUrl(url) + '"' + (title ? ' title="' + esc(title) + '"' : '') +
      ' rel="noreferrer noopener">' + inline(text) + '</a>'));
  s = s.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/gi, (m, url) =>
    keep('<a href="' + safeUrl(url) + '" rel="noreferrer noopener">' + esc(url) + '</a>'));

  s = esc(s);

  // bare urls (after escaping so href is attribute-safe)
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)\u0000\u0001]+)/g, (m, pre, url) =>
    pre + keep('<a href="' + url + '" rel="noreferrer noopener">' + url + '</a>'));

  // emphasis (escaped text only — placeholders contain no markers)
  s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<em><strong>$1</strong></em>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^_\w])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>');

  // hard breaks: two spaces or a backslash, otherwise a soft space
  s = s.replace(/(?: {2,}|\\)\n/g, '<br>');
  s = s.replace(/\n/g, ' ');

  return s.replace(/\u0000(\d+)\u0001/g, (m, i) => stash[+i] ?? '');
}

/* ── blocks ─────────────────────────────────────────────── */

const RE_FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
const RE_CLOSE = /^ {0,3}(?:`{3,}|~{3,})[ \t]*$/;
const RE_ATX = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/;
const RE_HR = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const RE_QUOTE = /^ {0,3}>[ \t]?/;
const RE_ITEM = /^(\s*)([-+*]|\d{1,9}[.)])([ \t]+)([\s\S]*)$/;
const RE_SETEXT = /^ {0,3}(=+|-+)[ \t]*$/;
const RE_TABLE_SEP = /^ {0,3}\|?[ \t]*:?-{1,}:?[ \t]*(?:\|[ \t]*:?-{1,}:?[ \t]*)*\|?[ \t]*$/;

function startsBlock(line, next) {
  return RE_FENCE.test(line) || RE_ATX.test(line) || RE_HR.test(line) ||
    RE_QUOTE.test(line) || RE_ITEM.test(line) ||
    (line.includes('|') && next !== undefined && RE_TABLE_SEP.test(next));
}

function codeHtml(code, lang) {
  const idx = CODE.push(code) - 1;
  const label = lang || 'text';
  return '<div class="cb"><div class="cb-h"><span class="cb-l">' + esc(label) +
    '</span><button type="button" class="cb-c" data-cb="' + idx + '">copy</button></div><pre><code>' +
    highlight(code, lang) + '</code></pre></div>';
}

function splitCells(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim());
}

function tableBlock(lines, start) {
  const head = splitCells(lines[start]);
  const sep = splitCells(lines[start + 1]);
  const align = sep.map((c) => {
    const l = c.startsWith(':'), r = c.endsWith(':');
    return l && r ? 'center' : r ? 'right' : l ? 'left' : '';
  });
  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
    rows.push(splitCells(lines[i]));
    i++;
  }
  const a = (j) => (align[j] ? ' style="text-align:' + align[j] + '"' : '');
  let html = '<div class="tw"><table><thead><tr>';
  for (let j = 0; j < head.length; j++) html += '<th' + a(j) + '>' + inline(head[j]) + '</th>';
  html += '</tr></thead><tbody>';
  for (const row of rows) {
    html += '<tr>';
    for (let j = 0; j < head.length; j++) html += '<td' + a(j) + '>' + inline(row[j] ?? '') + '</td>';
    html += '</tr>';
  }
  return [html + '</tbody></table></div>', i];
}

function listBlock(lines, start) {
  const first = RE_ITEM.exec(lines[start]);
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const startNum = ordered ? parseInt(first[2], 10) : 1;
  const items = [];
  let i = start;

  while (i < lines.length) {
    const m = RE_ITEM.exec(lines[i]);
    if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered) break;
    const markerW = m[1].length + m[2].length + m[3].length;
    const body = [m[4]];
    i++;

    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) {
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        const lead = j < lines.length ? (lines[j].match(/^\s*/)[0] || '').length : 0;
        if (j < lines.length && lead >= Math.min(markerW, indent + 2)) {
          for (let k = i; k < j; k++) body.push('');
          i = j;
          continue;
        }
        break;
      }
      const lead = (l.match(/^\s*/)[0] || '').length;
      if (lead >= markerW) { body.push(l.slice(markerW)); i++; continue; }
      if (lead > indent) { body.push(l.slice(Math.min(lead, indent + 2))); i++; continue; }
      break;
    }
    items.push(body);
  }

  let html = ordered ? '<ol' + (startNum !== 1 ? ' start="' + startNum + '"' : '') + '>' : '<ul>';
  for (const body of items) {
    let task = '';
    const tm = /^\[([ xX])\][ \t]+/.exec(body[0] || '');
    if (tm) {
      task = '<span class="task' + (tm[1] === ' ' ? '' : ' on') + '"></span>';
      body[0] = body[0].slice(tm[0].length);
    }
    let inner = blocks(body);
    // tight lists: drop the paragraph wrapper around the first block
    if (!/\n[ \t]*\n/.test(body.join('\n'))) inner = inner.replace(/^<p>([\s\S]*?)<\/p>/, '$1');
    html += '<li>' + task + inner + '</li>';
  }
  return [html + (ordered ? '</ol>' : '</ul>'), i];
}

function blocks(lines) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    let m;
    if ((m = RE_FENCE.exec(line))) {
      const fence = m[1][0];
      const lang = (m[2] || '').toLowerCase();
      const buf = [];
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (l.trim().startsWith(fence.repeat(3)) && RE_CLOSE.test(l)) { i++; break; }
        buf.push(l);
        i++;
      }
      out.push(codeHtml(buf.join('\n'), lang));
      continue;
    }

    if (RE_HR.test(line)) { out.push('<hr>'); i++; continue; }

    if ((m = RE_ATX.exec(line))) {
      const n = m[1].length;
      out.push('<h' + n + '>' + inline(m[2]) + '</h' + n + '>');
      i++;
      continue;
    }

    if (RE_QUOTE.test(line)) {
      const buf = [];
      while (i < lines.length && RE_QUOTE.test(lines[i])) {
        buf.push(lines[i].replace(RE_QUOTE, ''));
        i++;
      }
      out.push('<blockquote>' + blocks(buf) + '</blockquote>');
      continue;
    }

    if (RE_ITEM.test(line)) {
      const [html, next] = listBlock(lines, i);
      out.push(html);
      i = next;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && RE_TABLE_SEP.test(lines[i + 1])) {
      const [html, next] = tableBlock(lines, i);
      out.push(html);
      i = next;
      continue;
    }

    // setext heading
    if (i + 1 < lines.length && RE_SETEXT.test(lines[i + 1]) && line.trim()) {
      const n = lines[i + 1].trim()[0] === '=' ? 1 : 2;
      out.push('<h' + n + '>' + inline(line.trim()) + '</h' + n + '>');
      i += 2;
      continue;
    }

    // paragraph
    const buf = [];
    while (i < lines.length && lines[i].trim() && !(buf.length && startsBlock(lines[i], lines[i + 1]))) {
      buf.push(lines[i]);
      i++;
    }
    out.push('<p>' + inline(buf.join('\n')) + '</p>');
  }

  return out.join('\n');
}

export function renderMarkdown(src) {
  CODE.length = 0;
  return blocks(String(src).replace(/\r\n?/g, '\n').split('\n'));
}

/* ── code highlighting ──────────────────────────────────── */

const JS_KW = 'as async await break case catch class const continue debugger default delete do else export extends false finally for from function get if implements import in instanceof interface let new null of private protected public return set static super switch this throw true try typeof undefined var void while with yield';
const PY_KW = 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self';
const RS_KW = 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while';
const GO_KW = 'break case chan const continue default defer else fallthrough false for func go goto if import interface map nil package range return select struct switch true type var';
const C_KW = 'auto bool break case catch char class const continue default delete do double else enum extern false float for friend if inline int long namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while';
const SH_KW = 'case do done elif else esac fi for function if in local return select then until while export set echo cd exit';
const SQL_KW = 'add all alter and as asc begin between by case column commit constraint create database default delete desc distinct drop else end exists foreign from group having if in index inner insert into is join key left like limit not null on or order outer primary references right rollback select set table then union unique update values view when where';
const CSS_KW = 'important inherit initial unset auto none block flex grid inline relative absolute fixed sticky';
const YAML_KW = 'true false null yes no on off';

const LANGS = {
  js: ['slash', JS_KW], jsx: ['slash', JS_KW], ts: ['slash', JS_KW], tsx: ['slash', JS_KW],
  json: ['none', 'true false null'], jsonc: ['slash', 'true false null'],
  py: ['hash', PY_KW], python: ['hash', PY_KW],
  rs: ['slash', RS_KW], rust: ['slash', RS_KW],
  go: ['slash', GO_KW], golang: ['slash', GO_KW],
  c: ['slash', C_KW], h: ['slash', C_KW], cpp: ['slash', C_KW], 'c++': ['slash', C_KW],
  cs: ['slash', C_KW], java: ['slash', C_KW], kt: ['slash', C_KW], swift: ['slash', C_KW],
  sh: ['hash', SH_KW], bash: ['hash', SH_KW], zsh: ['hash', SH_KW], shell: ['hash', SH_KW],
  ps1: ['hash', ''], console: ['hash', ''],
  sql: ['dash', SQL_KW],
  css: ['css', CSS_KW], scss: ['slash', CSS_KW], less: ['slash', CSS_KW],
  yaml: ['hash', YAML_KW], yml: ['hash', YAML_KW], toml: ['hash', YAML_KW], ini: ['hash', YAML_KW],
  html: ['html', ''], xml: ['html', ''], svg: ['html', ''],
  md: ['none', ''], markdown: ['none', ''], text: ['none', ''], txt: ['none', ''],
};

const RE_CACHE = new Map();

function buildRE(style, keywords) {
  const key = style + '|' + keywords;
  let re = RE_CACHE.get(key);
  if (re) return re;

  let comment = '(?!)';
  if (style === 'slash') comment = '\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*';
  else if (style === 'hash') comment = '#[^\\n]*';
  else if (style === 'dash') comment = '--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
  else if (style === 'css') comment = '\\/\\*[\\s\\S]*?\\*\\/';
  else if (style === 'html') comment = '<!--[\\s\\S]*?-->';

  // fixed group order: 1 comment, 2 string, 3 number, 4 identifier
  re = new RegExp(
    '(' + comment + ')' +
    '|("(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\'|`(?:[^`\\\\]|\\\\.)*`)' +
    '|(\\b(?:0[xXbB][0-9a-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b)' +
    '|([A-Za-z_$][\\w$]*)',
    'g');
  const set = new Set(keywords.split(' ').filter(Boolean));
  RE_CACHE.set(key, [re, set]);
  return [re, set];
}

export function highlight(code, lang) {
  const [style, keywords] = LANGS[(lang || '').toLowerCase()] || ['none', ''];
  if (style === 'none' && !keywords) return esc(code);

  const [re, set] = buildRE(style, keywords);
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m;

  while ((m = re.exec(code))) {
    if (m.index > last) out += esc(code.slice(last, m.index));
    last = re.lastIndex;
    const tok = m[0];
    if (m[1]) out += '<span class="t-c">' + esc(tok) + '</span>';
    else if (m[2]) out += '<span class="t-s">' + esc(tok) + '</span>';
    else if (m[3]) out += '<span class="t-n">' + esc(tok) + '</span>';
    else if (set.has(tok)) out += '<span class="t-k">' + esc(tok) + '</span>';
    else out += esc(tok);
  }
  if (last < code.length) out += esc(code.slice(last));
  return out;
}
