/**
 * Gerador estático do portfólio.
 *
 *   npm run build          → build de produção (somente conteúdo publicado) em dist/
 *   npm run build:preview  → inclui rascunhos (nunca publicar essa saída)
 *
 * Variáveis de ambiente opcionais: SITE_URL, BASE_PATH, OUT_DIR.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONTENT, DIST, PUBLIC, ROOT, SRC, normalizeBase, normalizeSiteUrl, type BuildOptions } from './lib/config.js';
import { LOCALES, loadContent, type Article, type Locale, type Project } from './lib/content.js';
import { makeCtx, type Ctx } from './lib/context.js';
import { findLocalImages, renderMarkdown, type RenderedMarkdown } from './lib/markdown.js';
import { hasSharp, processImage, SUPPORTED, type ImageInfo } from './lib/images.js';
import { articlePage, homePage, notFoundPage, projectPage, simplePage } from './templates/pages.js';
import { pageUrl } from './templates/layout.js';

export async function build(partial: Partial<BuildOptions> = {}): Promise<{ warnings: string[]; pages: number; ms: number }> {
  const t0 = Date.now();
  const warnings: string[] = [];
  const siteJson = JSON.parse(fs.readFileSync(path.join(CONTENT, 'site.json'), 'utf8'));
  const opts: BuildOptions = {
    drafts: !!partial.drafts,
    dev: !!partial.dev,
    siteUrl: normalizeSiteUrl(partial.siteUrl ?? process.env.SITE_URL ?? siteJson.siteUrl ?? ''),
    basePath: normalizeBase(partial.basePath ?? process.env.BASE_PATH ?? siteJson.basePath ?? ''),
  };
  if (opts.dev) opts.siteUrl = '';

  const c = loadContent({ drafts: opts.drafts }, warnings);

  /* ------------------------------------------------------------ limpeza */
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  /* ------------------------------------------------------ arquivos public */
  copyDir(PUBLIC, DIST, (rel) => !/(^|[\\/])(\.gitkeep|README\.md|\.DS_Store)$/.test(rel));

  /* ------------------------------------------------------------- assets */
  const assets = {
    css: emitAsset(path.join(SRC, 'styles', 'main.css'), 'main', '.css', opts.basePath, minifyCss),
    js: emitAsset(path.join(SRC, 'client', 'main.js'), 'main', '.js', opts.basePath),
    lightbox: emitAsset(path.join(SRC, 'client', 'lightbox.js'), 'lightbox', '.js', opts.basePath),
  };

  /* ------------------------------------------------------------- imagens */
  const images = new Map<string, ImageInfo>();
  const processEntry = async (kind: 'projects' | 'articles', item: Project | Article, files: Array<{ file: string; og?: boolean }>) => {
    for (const { file, og } of files) {
      const key = path.join(item.dir, file);
      if (images.has(key)) continue;
      const rel = `content/${kind}/${item.slug}/${file}`;
      if (!fs.existsSync(key)) {
        const msg = `${rel}: imagem não encontrada.`;
        if (item.status === 'published') throw new Error(msg);
        warnings.push(msg);
        continue;
      }
      if (!SUPPORTED.has(path.extname(key).toLowerCase())) {
        warnings.push(`${rel}: formato não suportado (use PNG, JPG, JPEG ou WebP).`);
        continue;
      }
      images.set(key, await processImage(key, `images/${kind}/${item.slug}`, opts.basePath, { og }));
    }
  };
  for (const p of c.projects) {
    const files: Array<{ file: string; og?: boolean }> = [];
    if (p.cover) files.push({ file: p.cover.file, og: true });
    p.gallery.forEach((g) => files.push({ file: g.file }));
    LOCALES.forEach((l) => p.body[l] && findLocalImages(p.body[l]!).forEach((f) => files.push({ file: f })));
    await processEntry('projects', p, files);
    // Arquivos de documentação locais
    [...p.documentation, ...p.links].forEach((l) => {
      if (!l.file) return;
      const src = path.join(p.dir, 'files', l.file);
      if (!fs.existsSync(src)) return warnings.push(`content/projects/${p.slug}/files/${l.file}: arquivo não encontrado.`);
      const dest = path.join(DIST, 'files', 'projects', p.slug, l.file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
    });
  }
  for (const a of c.articles) {
    const files: Array<{ file: string; og?: boolean }> = [];
    if (a.cover) files.push({ file: a.cover.file, og: true });
    LOCALES.forEach((l) => a.body[l] && findLocalImages(a.body[l]!).forEach((f) => files.push({ file: f })));
    await processEntry('articles', a, files);
  }

  /* --------------------------------------------------------------- páginas */
  let pages = 0;
  const write = (urlPath: string, html: string) => {
    const rel = urlPath.slice(opts.basePath.length).replace(/^\/+/, '');
    const file = path.join(DIST, rel, 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    pages++;
  };
  const sitemap: Array<{ key: Parameters<Ctx['url']>[0]; slug?: string; lastmod?: string }> = [];

  for (const locale of LOCALES) {
    const ctx = makeCtx(c, locale, opts, images, assets);
    const md = (item: Project | Article, gallery: string): RenderedMarkdown | null => {
      const src = item.body[locale] ?? item.body.pt;
      if (!src) return null;
      return renderMarkdown(src, {
        resolveImage: (href) => images.get(path.join(item.dir, href)),
        gallery,
        imageLabel: ctx.t('imageOpen'),
        copyLabel: ctx.t('copy'),
        newTabLabel: ctx.t('newTab'),
      });
    };
    const minutes = new Map<string, number>();
    const articleMd = new Map<string, RenderedMarkdown>();
    for (const a of c.articles) {
      const r = md(a, 'article');
      if (!r) continue;
      articleMd.set(a.slug, r);
      minutes.set(a.slug, Math.max(1, Math.round(r.words / 200)));
    }

    write(ctx.url('home'), homePage(ctx, minutes));
    for (const key of ['projects', 'about', 'skills', 'experience', 'education', 'articles', 'contact'] as const) {
      write(ctx.url(key), simplePage(ctx, key, minutes));
    }
    for (const p of c.projects) {
      const related = [
        ...c.projects.filter((o) => o.slug !== p.slug && o.category === p.category),
        ...c.projects.filter((o) => o.slug !== p.slug && o.category !== p.category),
      ].slice(0, 2);
      write(ctx.url('projects', p.slug), projectPage(ctx, p, md(p, 'project'), related));
    }
    for (const a of c.articles) {
      const r = articleMd.get(a.slug);
      if (r) write(ctx.url('articles', a.slug), articlePage(ctx, a, r, minutes.get(a.slug)!));
    }
    // 404
    const nf = notFoundPage(ctx);
    const nfFile = path.join(DIST, locale === 'pt' ? '' : locale, '404.html');
    fs.mkdirSync(path.dirname(nfFile), { recursive: true });
    fs.writeFileSync(nfFile, nf);
  }

  // Entradas do sitemap (somente conteúdo publicado)
  sitemap.push({ key: 'home' }, { key: 'projects' }, { key: 'about' }, { key: 'skills' }, { key: 'experience' }, { key: 'education' }, { key: 'contact' });
  if (c.articles.some((a) => a.status === 'published')) sitemap.push({ key: 'articles' });
  c.projects.filter((p) => p.status === 'published').forEach((p) => sitemap.push({ key: 'projects', slug: p.slug, lastmod: p.date }));
  c.articles.filter((a) => a.status === 'published').forEach((a) => sitemap.push({ key: 'articles', slug: a.slug, lastmod: a.date }));

  /* ----------------------------------------------------- SEO: sitemap/robots */
  const ctxPt = makeCtx(c, 'pt', opts, images, assets);
  const ctxEn = makeCtx(c, 'en', opts, images, assets);
  if (opts.siteUrl && !opts.drafts) {
    const urls = sitemap.flatMap((e) =>
      LOCALES.map((l) => {
        const ctx = l === 'pt' ? ctxPt : ctxEn;
        const loc = ctx.abs(pageUrl(ctx, { key: e.key, slug: e.slug }));
        const alts = LOCALES.map((al) => {
          const actx = al === 'pt' ? ctxPt : ctxEn;
          return `    <xhtml:link rel="alternate" hreflang="${c.dict[al].htmlLang}" href="${actx.abs(pageUrl(actx, { key: e.key, slug: e.slug }))}"/>`;
        }).join('\n');
        const lm = /^\d{4}-\d{2}(-\d{2})?$/.test(e.lastmod || '') ? `\n    <lastmod>${e.lastmod!.length === 7 ? e.lastmod + '-01' : e.lastmod}</lastmod>` : '';
        return `  <url>\n    <loc>${loc}</loc>${lm}\n${alts}\n  </url>`;
      }),
    );
    fs.writeFileSync(
      path.join(DIST, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
    );
  } else if (!opts.drafts && !opts.dev) {
    warnings.push('site.json: "siteUrl" vazio — sitemap.xml, URLs canônicas e Open Graph absolutos não foram gerados. Defina o domínio antes do deploy (ou use a variável SITE_URL).');
  }
  const robots = opts.drafts
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n${opts.siteUrl ? `\nSitemap: ${opts.siteUrl}${opts.basePath}/sitemap.xml\n` : ''}`;
  fs.writeFileSync(path.join(DIST, 'robots.txt'), robots);
  fs.writeFileSync(
    path.join(DIST, 'site.webmanifest'),
    JSON.stringify(
      {
        name: `${c.site.person.displayName} — Senior IT Infrastructure Analyst`,
        short_name: c.site.person.displayName,
        start_url: `${opts.basePath}/`,
        display: 'browser',
        background_color: '#FAFAFA',
        theme_color: '#172033',
        icons: [
          { src: `${opts.basePath}/icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${opts.basePath}/icon-512.png`, sizes: '512x512', type: 'image/png' },
        ],
      },
      null,
      2,
    ),
  );
  if (opts.drafts) fs.writeFileSync(path.join(DIST, '.preview-build'), 'Esta saída inclui rascunhos. Não publique.\n');

  /* ------------------------------------------------------------ verificações */
  privacyScan(warnings);
  const s = c.site;
  if (!s.social.linkedin) warnings.push('site.json: "social.linkedin" vazio — link do LinkedIn oculto.');
  if (!s.social.github) warnings.push('site.json: "social.github" vazio — link do GitHub oculto.');
  if (!s.person.photo) warnings.push('site.json: "person.photo" vazio — layout sem fotografia.');
  if (!s.resume.pt && !s.resume.en) warnings.push('site.json: "resume" vazio — botões de currículo ocultos.');
  for (const l of ['pt', 'en'] as Locale[]) {
    if (s.resume[l] && !fs.existsSync(path.join(PUBLIC, s.resume[l]))) warnings.push(`site.json: currículo "${s.resume[l]}" não encontrado em public/.`);
  }
  if (s.person.photo && !fs.existsSync(path.join(PUBLIC, s.person.photo))) warnings.push(`site.json: foto "${s.person.photo}" não encontrada em public/.`);
  if (!hasSharp()) warnings.push('sharp não instalado — imagens copiadas sem variantes otimizadas (execute npm install).');

  return { warnings, pages, ms: Date.now() - t0 };
}

/* =============================================================== utilidades */
function copyDir(from: string, to: string, filter: (rel: string) => boolean, base = from): void {
  if (!fs.existsSync(from)) return;
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, e.name);
    const rel = path.relative(base, src);
    if (!filter(rel)) continue;
    const dest = path.join(to, e.name);
    if (e.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyDir(src, dest, filter, base);
    } else fs.copyFileSync(src, dest);
  }
}

function emitAsset(file: string, name: string, ext: string, base: string, transform?: (s: string) => string): string {
  let src = fs.readFileSync(file, 'utf8');
  if (transform) src = transform(src);
  const hash = crypto.createHash('sha1').update(src).digest('hex').slice(0, 8);
  const out = path.join(DIST, 'assets', `${name}.${hash}${ext}`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, src);
  return `${base}/assets/${name}.${hash}${ext}`;
}

function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

/** Alerta sobre possíveis dados sensíveis no conteúdo textual. */
function privacyScan(warnings: string[]): void {
  const patterns: Array<[RegExp, string]> = [
    [/\b10\.(?:\d{1,3}\.){2}\d{1,3}\b/, 'IP privado (10.x.x.x)'],
    [/\b192\.168\.\d{1,3}\.\d{1,3}\b/, 'IP privado (192.168.x.x)'],
    [/\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b/, 'IP privado (172.16–31.x.x)'],
    [/\b(?:password|senha|passwd|secret|token)\s*[:=]\s*\S+/i, 'possível credencial'],
    [/\b[\w-]+\.(?:local|lan|corp|intra|internal)\b/i, 'possível hostname interno'],
  ];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!e.name.startsWith('_')) walk(f);
      } else if (/\.(md|mdx|json)$/i.test(e.name)) {
        const text = fs.readFileSync(f, 'utf8');
        for (const [re, label] of patterns) {
          if (re.test(text)) warnings.push(`PRIVACIDADE: ${path.relative(ROOT, f)} contém ${label}. Revise antes de publicar.`);
        }
      }
    }
  };
  walk(CONTENT);
}

/* ===================================================================== CLI */
const isMain = process.argv[1] && path.resolve(process.argv[1]).replace(/\.[jt]s$/, '') === path.resolve(SRC, 'build').replace(/\.[jt]s$/, '');
if (isMain) {
  const drafts = process.argv.includes('--drafts');
  build({ drafts })
    .then(({ warnings, pages, ms }) => {
      const tag = drafts ? ' (PRÉ-VISUALIZAÇÃO COM RASCUNHOS — não publicar)' : '';
      console.log(`\n✔ ${pages} páginas geradas em ${path.relative(process.cwd(), DIST) || DIST}/ em ${ms} ms${tag}`);
      if (warnings.length) {
        console.log(`\n⚠ ${warnings.length} aviso(s):`);
        for (const w of [...new Set(warnings)]) console.log('  - ' + w);
      }
      console.log('');
    })
    .catch((err) => {
      console.error('\n✖ Falha no build:\n ', err?.message || err);
      process.exit(1);
    });
}
