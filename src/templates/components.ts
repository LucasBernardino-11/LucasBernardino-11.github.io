import type { Ctx } from '../lib/context.js';
import type { Project, Article } from '../lib/content.js';
import { attrs, esc, when } from '../lib/html.js';
import { icon, techIcon } from '../lib/icons.js';
import path from 'node:path';

/** Cabeçalho editorial de seção. */
export function sectionHead(
  ctx: Ctx,
  o: { eyebrow: string; title: string; subtitle?: string; id?: string; level?: 1 | 2; action?: string; align?: 'split' | 'stack' },
): string {
  const h = o.level === 1 ? 'h1' : 'h2';
  return `
<div class="section-head">
  <${h} class="section-title"${attrs({ id: o.id })}>${esc(o.title)}</${h}>
  <div class="section-head-main">
    ${when(o.subtitle, () => `<p class="section-subtitle">${esc(o.subtitle)}</p>`)}
    ${o.action || ''}
  </div>
</div>`;
}

export function textLink(href: string, label: string, ic = ''): string {
  return `<a class="text-link" href="${esc(href)}">${ic ? icon(ic, 16) : ''}<span>${esc(label)}</span></a>`;
}

export function techTags(list: string[], cls = ''): string {
  if (!list?.length) return '';
  return `<ul class="tags ${cls}">${list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
}

export function categoryLabel(ctx: Ctx, key: string, kind: 'projects' | 'articles' = 'projects'): string {
  return ctx.S(ctx.c.categories[kind]?.[key]) || key;
}

/** Caminho-chave de uma imagem de conteúdo no mapa de imagens processadas. */
export const imgKey = (dir: string, file: string): string => path.join(dir, file);

/** <img> responsivo a partir de uma imagem processada. */
export function responsiveImg(
  ctx: Ctx,
  key: string,
  o: { alt: string; sizes: string; eager?: boolean; cls?: string; fit?: string },
): string {
  const info = ctx.images.get(key);
  if (!info) return '';
  return `<img${attrs({
    src: info.display,
    srcset: info.srcset,
    sizes: o.sizes,
    width: info.width,
    height: info.height,
    alt: o.alt,
    loading: o.eager ? 'eager' : 'lazy',
    fetchpriority: o.eager ? 'high' : '',
    decoding: 'async',
    class: [o.cls, o.fit === 'contain' ? 'fit-contain' : ''].filter(Boolean).join(' '),
  })}>`;
}

/** Card de projeto editorial. variant: wide (largura total) | half */
export function projectCard(ctx: Ctx, p: Project, variant: 'wide' | 'half' = 'half', headingLevel = 3): string {
  const href = ctx.url('projects', p.slug);
  const title = ctx.S(p.title);
  const cover = p.cover
    ? responsiveImg(ctx, imgKey(p.dir, p.cover.file), {
        alt: ctx.S(p.cover.alt) || title,
        sizes: variant === 'wide' ? '(min-width: 1280px) 1200px, 94vw' : '(min-width: 900px) 600px, 94vw',
        fit: p.cover.fit,
      })
    : `<div class="media-placeholder" aria-hidden="true">${icon('image', 28)}</div>`;
  const h = `h${headingLevel}`;
  return `
<article class="project-card project-card--${variant}" data-category="${esc(p.category)}">
  <a class="project-media" href="${href}" tabindex="-1" aria-hidden="true">
    ${cover}
  </a>
  <div class="project-body">
    <p class="project-meta">
      <span class="category${p.category === 'observabilidade' ? ' category--accent' : ''}">${esc(categoryLabel(ctx, p.category))}</span>
      ${when(p.date, () => `<span class="sep" aria-hidden="true"></span><time datetime="${esc(p.date)}">${esc(ctx.fmtMonth(p.date))}</time>`)}
      ${when(p.status === 'draft', () => `<span class="badge-draft">${esc(ctx.t('draft'))}</span>`)}
    </p>
    <${h} class="project-title"><a href="${href}">${esc(title)}</a></${h}>
    <p class="project-desc">${esc(ctx.S(p.description))}</p>
    ${techTags(p.technologies)}
    <a class="text-link project-cta" href="${href}" aria-label="${esc(ctx.t('viewProject'))}: ${esc(title)}"><span>${esc(ctx.t('viewProject'))}</span></a>
  </div>
</article>`;
}

/** Distribui projetos em layout editorial: 1 largo + pares lado a lado. */
export function projectGrid(ctx: Ctx, list: Project[], o: { firstWide?: boolean; headingLevel?: number } = {}): string {
  const out: string[] = [];
  let i = 0;
  const level = o.headingLevel ?? 3;
  if (o.firstWide !== false && list.length) {
    out.push(projectCard(ctx, list[0], 'wide', level));
    i = 1;
  }
  const rest = list.slice(i);
  let wideCount = out.length;
  rest.forEach((p, idx) => {
    const lastOdd = rest.length % 2 === 1 && idx === rest.length - 1;
    const card = projectCard(ctx, p, lastOdd ? 'wide' : 'half', level);
    // Cards largos consecutivos alternam o lado da imagem
    out.push(lastOdd && wideCount++ % 2 === 1 ? card.replace('project-card--wide', 'project-card--wide project-card--reverse') : card);
  });
  return `<div class="project-grid">${out.join('')}</div>`;
}

export function articleRow(ctx: Ctx, a: Article, minutes: number): string {
  const href = ctx.url('articles', a.slug);
  return `
<article class="article-row">
  <p class="article-meta">
    <span class="category">${esc(categoryLabel(ctx, a.category, 'articles'))}</span>
    ${when(a.date, () => `<span class="sep" aria-hidden="true"></span><time datetime="${esc(a.date)}">${esc(ctx.fmtDate(a.date))}</time>`)}
    <span class="sep" aria-hidden="true"></span><span>${minutes} ${esc(ctx.t('minRead'))}</span>
    ${when(a.status === 'draft', () => `<span class="badge-draft">${esc(ctx.t('draft'))}</span>`)}
  </p>
  <h3 class="article-title"><a href="${href}">${esc(ctx.S(a.title))}</a></h3>
  <p class="article-desc">${esc(ctx.S(a.description))}</p>
</article>`;
}

/** Diagrama de topologia: as tecnologias do dia a dia ligadas ao monitoramento. */
export function techStrip(ctx: Ctx): string {
  const t = ctx.c.topology;
  const nodes = t.nodes as Array<any>;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const hint = ctx.S(ctx.c.profile.sections.tech.hint);
  const hub = nodes.find((n) => n.hub);
  const links = (t.links as string[][])
    .map(([a, b]) => {
      const A = byId.get(a), B = byId.get(b);
      if (!A || !B) return '';
      const d = Math.round(Math.hypot((A.x + B.x) / 2 - hub.x, (A.y + B.y) / 2 - hub.y));
      const len = Math.ceil(Math.hypot(A.x - B.x, A.y - B.y));
      return `<line class="topo-link" data-a="${a}" data-b="${b}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" style="--len:${len};--delay:${d * 2}ms"/>`;
    })
    .join('');
  const nodeSvg = nodes
    .map((n) => {
      const r = n.hub ? 46 : 31;
      const s = n.hub ? 40 : 26;
      const ic = n.icon && techIcon(n.icon, s)
        ? techIcon(n.icon, s).replace('<svg ', `<svg x="${n.x - s / 2}" y="${n.y - s / 2}" `)
        : `<text class="topo-abbr" x="${n.x}" y="${n.y + 5}" text-anchor="middle">${esc(n.label.split(' ')[0])}</text>`;
      const desc = ctx.S(n.text);
      return `<g class="topo-node${n.hub ? ' topo-node--hub' : ''}" data-id="${n.id}" data-text="${esc(desc)}" tabindex="0" role="button" aria-label="${esc(n.label)}: ${esc(desc)}">
        <circle cx="${n.x}" cy="${n.y}" r="${r}"/>${ic}
        <text class="topo-label" x="${n.x}" y="${n.y + r + 20}" text-anchor="middle">${esc(n.label)}</text>
      </g>`;
    })
    .join('');
  const list = nodes
    .map((n) => `<li><span class="topo-li-name">${n.icon ? techIcon(n.icon, 18) : ''}${esc(n.label)}</span><span>${esc(ctx.S(n.text))}</span></li>`)
    .join('');
  return `
<section class="topo" aria-labelledby="topo-title">
  <div class="container topo-inner">
    <div class="topo-copy">
      <h2 class="topo-title" id="topo-title">${esc(ctx.S(ctx.c.profile.sections.tech.label))}</h2>
      <p class="topo-text" data-topo-text data-default="${esc(hint)}" aria-live="polite">${esc(hint)}</p>
    </div>
    <svg class="topo-svg" viewBox="0 0 1000 460" role="group" aria-label="${esc(ctx.S(ctx.c.profile.sections.tech.label))}" data-topo>
      <g class="topo-links">${links}</g>
      ${nodeSvg}
    </svg>
    <ul class="topo-list">${list}</ul>
  </div>
</section>`;
}

/** Botões de compartilhamento (LinkedIn + copiar link). */
export function shareButtons(ctx: Ctx, pagePath: string, title: string): string {
  const abs = ctx.opts.siteUrl ? ctx.abs(pagePath) : '';
  const li = abs ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(abs)}` : '';
  return `
<div class="share" role="group" aria-label="${esc(ctx.t('share'))}">
  <a class="btn btn-ghost btn-sm"${attrs({
    href: li || '#',
    target: '_blank',
    rel: 'noopener noreferrer',
    'data-share-linkedin': '',
    'data-share-url': abs,
  })}>${icon('linkedin', 16)}<span>${esc(ctx.t('shareLinkedIn'))}</span></a>
  <button type="button" class="btn btn-ghost btn-sm" data-copy-link data-copied="${esc(ctx.t('linkCopied'))}">${icon('link', 16)}<span>${esc(ctx.t('copyLink'))}</span></button>
</div>`;
}

export function resumeHref(ctx: Ctx): string {
  const r = ctx.c.site.resume;
  const file = r[ctx.locale] || r.pt;
  return file ? ctx.asset(file) : '';
}

export function socialLinks(ctx: Ctx, cls = 'social-links'): string {
  const { site } = ctx.c;
  const items = [
    site.social.linkedin && `<a href="${esc(site.social.linkedin)}" target="_blank" rel="noopener noreferrer me">${icon('linkedin', 16)}<span>LinkedIn</span></a>`,
    site.social.github && `<a href="${esc(site.social.github)}" target="_blank" rel="noopener noreferrer me">${icon('github', 16)}<span>GitHub</span></a>`,
    `<a href="mailto:${esc(site.person.email)}">${icon('mail', 16)}<span>${esc(ctx.locale === 'pt' ? 'E-mail' : 'Email')}</span></a>`,
  ].filter(Boolean);
  return `<div class="${cls}">${items.join('')}</div>`;
}

export function breadcrumbs(ctx: Ctx, items: Array<{ name: string; url?: string }>): string {
  return `<nav class="breadcrumbs" aria-label="${esc(ctx.t('breadcrumb'))}"><ol>${items
    .map((it, i) =>
      it.url && i < items.length - 1
        ? `<li><a href="${esc(it.url)}">${esc(it.name)}</a></li>`
        : `<li aria-current="page">${esc(it.name)}</li>`,
    )
    .join('')}</ol></nav>`;
}
