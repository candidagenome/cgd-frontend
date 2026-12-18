#!/usr/bin/env node
/**
 * Build dist/help-index.json: the readable text of CGD's help and information pages, split into
 * sections, for the chat assistant's search_help lookup (cgd-backend chat_tools.py).
 *
 * Runs after `vite build` (npm "postbuild"). Pages are found through the routes in src/App.jsx:
 * every /help/... page plus the information pages in INFO_PATHS. Text comes straight from the JSX
 * (headings, paragraphs, lists) and from long text strings in the page code (e.g. FAQ entries),
 * so pages whose content is fetched from the API contribute only their static text.
 *
 * Usage: node scripts/build-help-index.mjs [output.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || path.join(ROOT, 'dist', 'help-index.json');
const CHUNK_CHARS = 1200;

const INFO_PATHS = new Set([
  '/help', '/about', '/faq', '/nomenclature', '/how-to-cite', '/community', '/download', '/download-datasets',
  '/download-repeat-te', '/strains', '/library-collections', '/tools', '/seq-tools', '/gene-registry',
  '/genome-wide-analysis', '/genome-version-history', '/pathogenic-yeast-comparison/species-comparisons',
  '/ai-annotations', '/pangenome', '/strain-variation', '/virulence-factor-browser', '/ortholog-converter',
  '/crispr', '/gene-list-workbench', '/batch-download',
]);

const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'",
  '&ndash;': '–', '&mdash;': '—', '&rarr;': '→', '&times;': '×', '&deg;': '°' };

function clean(text) {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\$\{[^}]*\}/g, '…')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e] ?? ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:)])/g, '$1')
    .trim();
}

/** JSX expressions: keep {'text'} literals and spaces, drop comments and other expressions. */
function flattenJsx(jsx) {
  let s = jsx.replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/\{\s*(['"`])([^'"`]*?)\1\s*\}/g, '$2');
  for (let i = 0; i < 12; i += 1) s = s.replace(/\{[^{}]*\}/g, ' ');
  return s;
}

function chunks(text) {
  if (text.length <= CHUNK_CHARS) return [text];
  const out = [];
  let rest = text;
  while (rest.length > CHUNK_CHARS) {
    const cut = rest.lastIndexOf('. ', CHUNK_CHARS);
    const at = cut > CHUNK_CHARS / 2 ? cut + 1 : CHUNK_CHARS;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at);
  }
  if (rest.trim()) out.push(rest.trim());
  return out;
}

/** Split a component file into its JSX blocks (each `return ( <...> )`) and the remaining code. */
function splitJsx(source) {
  const blocks = [];
  let code = '';
  let pos = 0;
  const startRe = /return\s*\(\s*(?=<)/g;
  let m;
  while ((m = startRe.exec(source)) !== null) {
    if (m.index < pos) continue;
    let depth = 1;
    let i = startRe.lastIndex;
    for (; i < source.length && depth > 0; i += 1) {
      if (source[i] === '(') depth += 1;
      else if (source[i] === ')') depth -= 1;
    }
    code += source.slice(pos, m.index);
    blocks.push(source.slice(startRe.lastIndex, i - 1));
    pos = i;
    startRe.lastIndex = i;
  }
  code += source.slice(pos);
  return { jsx: blocks.join('\n'), code };
}

function indexPage(route, source) {
  const { jsx, code } = splitJsx(source);
  const entries = [];
  let title = '';
  let section = '';
  let anchor = '';
  let buffer = '';
  const flush = () => {
    const text = clean(buffer);
    if (text.length > 40) {
      chunks(text).forEach((t) => entries.push({ section, anchor, text: t }));
    }
    buffer = '';
  };
  const flat = flattenJsx(jsx);
  const headingRe = /<h([1-4])([^>]*)>([\s\S]*?)<\/h\1>/g;
  let last = 0;
  let m;
  while ((m = headingRe.exec(flat)) !== null) {
    buffer += flat.slice(last, m.index);
    flush();
    const heading = clean(m[3]);
    if (m[1] === '1' && !title) {
      title = heading;
      section = '';
      anchor = '';
    } else if (heading && !/^contents$/i.test(heading)) {
      section = heading;
      anchor = (m[2].match(/id="([^"]+)"/) || [])[1] || '';
    }
    last = headingRe.lastIndex;
  }
  buffer += flat.slice(last);
  flush();

  // Long text strings in the page code: FAQ answers, tool descriptions kept in data arrays
  const strings = [...code.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.){60,}?)\1/g)]
    .map((s) => clean(s[2].replace(/\\(['"`])/g, '$1')))
    .filter((s) => s.split(' ').length >= 8 && !/^[\w./-]+$/.test(s));
  if (strings.length) {
    section = 'More on this page';
    anchor = '';
    buffer = strings.join(' ');
    flush();
  }
  return entries.map((e) => ({ path: route, title: title || route, ...e }));
}

const app = fs.readFileSync(path.join(ROOT, 'src', 'App.jsx'), 'utf8');
const imports = {};
for (const m of app.matchAll(/import\s+(\w+)\s+from\s+'\.\/(pages\/[^']+)'/g)) imports[m[1]] = m[2];
const routes = {};
for (const m of app.matchAll(/<Route\s+path="([^"]+)"\s+element=\{<(\w+)/g)) {
  const [, route, component] = m;
  if (route.includes(':') || !(route.startsWith('/help') || INFO_PATHS.has(route))) continue;
  if (!(component in routes) && imports[component]) routes[component] = route;
}

const index = [];
for (const [component, route] of Object.entries(routes)) {
  const base = path.join(ROOT, 'src', imports[component]);
  const file = [base, `${base}.jsx`, `${base}.js`].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file) continue;
  index.push(...indexPage(route, fs.readFileSync(file, 'utf8')));
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), sections: index }));
console.log(`help index: ${Object.keys(routes).length} pages, ${index.length} sections -> ${path.relative(ROOT, OUT)}`);
