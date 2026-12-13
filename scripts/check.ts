/**
 * Verificação da saída em dist/: links internos, âncoras, imagens, alt, títulos,
 * metadados e ausência de rascunhos no build de produção.
 * Uso: npm run build && npm run check
 */
import fs from 'node:fs';
import path from 'node:path';
import { DIST } from '../src/lib/config.js';

const base = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const errors: string[] = [];
const warn: string[] = [];
const files: string[] = [];
(function walk(d: string) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    e.isDirectory() ? walk(f) : files.push(f);
  }
})(DIST);

const html = files.filter((f) => f.endsWith('.html'));
const isPreview = fs.existsSync(path.join(DIST, '.preview-build'));
const ids = new Map<string, Set<string>>();
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8');
  ids.set(f, new Set([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
}

function resolve(from: string, href: string): string | null {
  let p = href.split('#')[0].split('?')[0];
  if (!p) return from;
  if (base && p.startsWith(base)) p = p.slice(base.length);
  const abs = p.startsWith('/') ? path.join(DIST, p) : path.join(path.dirname(from), p);
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) return path.join(abs, 'index.html');
  return fs.existsSync(abs) ? abs : null;
}

for (const f of html) {
  const rel = path.relative(DIST, f);
  const s = fs.readFileSync(f, 'utf8');
  if (!/<title>[^<]+<\/title>/.test(s)) errors.push(`${rel}: sem <title>`);
  if (!/<meta name="description" content="[^"]+"/.test(s)) errors.push(`${rel}: sem meta description`);
  if ((s.match(/<h1[\s>]/g) || []).length !== 1) errors.push(`${rel}: deve ter exatamente um <h1>`);
  if (!isPreview && /badge-draft|draft-banner/.test(s)) errors.push(`${rel}: contém rascunho no build de produção`);
  for (const m of s.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) errors.push(`${rel}: <img> sem alt`);
  for (const m of s.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:)/.test(href)) continue;
    const target = resolve(f, href);
    if (!target) { errors.push(`${rel}: link quebrado → ${href}`); continue; }
    const hash = href.split('#')[1];
    if (hash && target.endsWith('.html') && !ids.get(target)?.has(decodeURIComponent(hash))) errors.push(`${rel}: âncora inexistente → ${href}`);
  }
  for (const m of s.matchAll(/\ssrcset="([^"]+)"/g)) {
    for (const part of m[1].split(',')) {
      const u = part.trim().split(/\s+/)[0];
      if (u && !resolve(f, u)) errors.push(`${rel}: srcset quebrado → ${u}`);
    }
  }
}
if (!isPreview) {
  const leaked = files.filter((f) => /images[\\/]projects[\\/]/.test(f)).map((f) => f.split(path.sep).slice(-2, -1)[0]);
  const pages = new Set(html.filter((f) => /projetos[\\/][^\\/]+[\\/]index\.html$/.test(f)).map((f) => path.basename(path.dirname(f))));
  for (const slug of new Set(leaked)) if (!pages.has(slug)) errors.push(`imagens do projeto "${slug}" no dist sem página publicada (rascunho vazado?)`);
  if (!fs.existsSync(path.join(DIST, 'sitemap.xml'))) warn.push('sitemap.xml ausente (defina siteUrl).');
}

console.log(`${html.length} páginas HTML verificadas${isPreview ? ' (pré-visualização)' : ''}.`);
warn.forEach((w) => console.log('⚠ ' + w));
if (errors.length) {
  console.error(`✖ ${errors.length} problema(s):`);
  [...new Set(errors)].forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
console.log('✔ Nenhum problema encontrado.');
