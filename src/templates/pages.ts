import type { Ctx } from '../lib/context.js';
import type { Article, Project } from '../lib/content.js';
import type { RenderedMarkdown } from '../lib/markdown.js';
import { attrs, esc, when } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { breadcrumbLd, layout, personLd, type PageMeta } from './layout.js';
import { breadcrumbs, categoryLabel, imgKey, projectCard, responsiveImg, shareButtons, techStrip, techTags } from './components.js';
import {
  aboutSection,
  articlesSection,
  contactSection,
  educationSection,
  experienceSection,
  hero,
  projectsHome,
  projectsIndex,
  skillsSection,
} from './sections.js';

const seoTitle = (ctx: Ctx) => ctx.S(ctx.c.profile.seo.title);
const seoDesc = (ctx: Ctx) => ctx.S(ctx.c.profile.seo.description);

export function homePage(ctx: Ctx, minutes: Map<string, number>): string {
  const websiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: ctx.c.site.person.displayName,
    url: ctx.opts.siteUrl ? ctx.abs(ctx.url('home')) : undefined,
    inLanguage: ctx.d.htmlLang,
  };
  return layout(ctx, {
    ref: { key: 'home' },
    title: seoTitle(ctx),
    fullTitle: true,
    description: seoDesc(ctx),
    ogType: 'profile',
    jsonLd: [personLd(ctx), websiteLd],
    hasLightbox: ctx.c.education.certifications.some((x: any) => x.certificateImage),
    body: [
      hero(ctx),
      techStrip(ctx),
      projectsHome(ctx),
      aboutSection(ctx),
      skillsSection(ctx),
      experienceSection(ctx),
      educationSection(ctx),
      ctx.c.articles.length ? articlesSection(ctx, minutes) : '',
      contactSection(ctx),
    ].join('\n'),
  });
}

type Simple = 'projects' | 'about' | 'skills' | 'experience' | 'education' | 'articles' | 'contact';

export function simplePage(ctx: Ctx, key: Simple, minutes: Map<string, number>): string {
  const { S, c } = ctx;
  const sec = c.profile.sections;
  const map: Record<Simple, { title: string; desc: string; body: string; ld?: object[] }> = {
    projects: { title: S(sec.projects.title).replace(/\.$/, ''), desc: S(sec.projects.subtitle), body: projectsIndex(ctx) },
    about: { title: ctx.d.nav.about, desc: S(c.profile.about.lead), body: aboutSection(ctx, true), ld: [personLd(ctx)] },
    skills: { title: ctx.d.nav.skills, desc: S(sec.skills.subtitle), body: skillsSection(ctx, true) },
    experience: { title: ctx.d.nav.experience, desc: S(sec.experience.subtitle), body: experienceSection(ctx, true) },
    education: {
      title: S(sec.education.title).replace(/\.$/, ''),
      desc: ctx.locale === 'pt'
        ? 'Tecnologia em Redes de Computadores (UNINOVE), certificação LPIC-1 em andamento e cursos complementares em Zabbix, Cisco e Windows Server.'
        : 'Technologist degree in Computer Networks (UNINOVE), LPIC-1 certification in progress and additional courses on Zabbix, Cisco and Windows Server.',
      body: educationSection(ctx, true),
    },
    articles: { title: S(sec.articles.title).replace(/\.$/, ''), desc: S(sec.articles.subtitle), body: articlesSection(ctx, minutes, true) },
    contact: { title: ctx.d.nav.contact, desc: S(sec.contact.text), body: contactSection(ctx, true) },
  };
  const p = map[key];
  const hasLightbox = key === 'education' && c.education.certifications.some((x: any) => x.certificateImage);
  return layout(ctx, { ref: { key }, title: p.title, description: p.desc, jsonLd: p.ld, body: p.body, hasLightbox });
}

/* -------------------------------------------------------------- projeto */
function linkList(ctx: Ctx, items: Project['links'], dir: string): string {
  return `<ul class="link-list">${items
    .map((l) => {
      const href = l.url || ctx.asset(`files/projects/${dir}/${l.file}`);
      const ext = /^https?:/i.test(href);
      return `<li><a${attrs({ href, target: '_blank', rel: ext ? 'noopener noreferrer' : 'noopener' })}>${icon(l.file ? 'file-text' : 'external-link', 16)}<span>${esc(ctx.S(l.label))}</span></a></li>`;
    })
    .join('')}</ul>`;
}

export function projectPage(ctx: Ctx, p: Project, md: RenderedMarkdown | null, related: Project[]): string {
  const { S, t } = ctx;
  const title = S(p.title);
  const desc = S(p.seo?.description) || S(p.description);
  const self = ctx.url('projects', p.slug);
  const coverKey = p.cover ? imgKey(p.dir, p.cover.file) : '';
  const coverInfo = coverKey ? ctx.images.get(coverKey) : undefined;
  const crumbs = [
    { name: ctx.d.nav.home, url: ctx.url('home') },
    { name: ctx.d.nav.projects, url: ctx.url('projects') },
    { name: title, url: self },
  ];

  const coverHtml = coverInfo
    ? `<figure class="project-hero-media">
        <a class="zoomable"${attrs({ href: coverInfo.src, 'data-lightbox': 'project', 'data-caption': S(p.cover!.caption) || S(p.cover!.alt), 'data-width': coverInfo.width, 'data-height': coverInfo.height, 'aria-label': `${t('imageOpen')}: ${S(p.cover!.alt) || title}` })}>
          ${responsiveImg(ctx, coverKey, { alt: S(p.cover!.alt) || title, sizes: '(min-width: 1360px) 1280px, 96vw', eager: true })}
          <span class="zoom-hint" aria-hidden="true">${icon('zoom-in', 16)}</span>
        </a>
        ${when(p.cover!.caption, () => `<figcaption>${esc(S(p.cover!.caption))}</figcaption>`)}
      </figure>`
    : '';

  const gallery = p.gallery.length
    ? `<section class="project-gallery" aria-labelledby="gallery-title">
        <h2 id="gallery-title" class="mini-heading">${esc(t('gallery'))} <span class="muted">(${p.gallery.length})</span></h2>
        <div class="gallery-grid${p.gallery.length === 1 ? ' gallery-grid--single' : ''}">
          ${p.gallery
            .map((g) => {
              const k = imgKey(p.dir, g.file);
              const info = ctx.images.get(k);
              if (!info) return '';
              const alt = S(g.alt) || S(g.caption) || title;
              return `<figure class="gallery-item">
                <a class="zoomable"${attrs({ href: info.src, 'data-lightbox': 'project', 'data-caption': S(g.caption), 'data-width': info.width, 'data-height': info.height, 'aria-label': `${t('imageOpen')}: ${alt}` })}>
                  ${responsiveImg(ctx, k, { alt, sizes: '(min-width: 1100px) 620px, 94vw' })}
                  <span class="zoom-hint" aria-hidden="true">${icon('zoom-in', 16)}</span>
                </a>
                ${when(g.caption, () => `<figcaption>${esc(S(g.caption))}</figcaption>`)}
              </figure>`;
            })
            .join('')}
        </div>
      </section>`
    : '';

  const toc = md && md.toc.length > 1
    ? `<nav class="toc" aria-label="${esc(t('onThisPage'))}"><p class="mini-label">${esc(t('onThisPage'))}</p><ol>${md.toc.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol></nav>`
    : '';

  const aside = `
    <aside class="case-aside">
      <div class="case-facts">
        <div><p class="mini-label">${esc(t('category'))}</p><p>${esc(categoryLabel(ctx, p.category))}</p></div>
        ${when(p.date, () => `<div><p class="mini-label">${esc(t('date'))}</p><p><time datetime="${esc(p.date)}">${esc(ctx.fmtMonth(p.date, 'long'))}</time></p></div>`)}
        ${when(p.technologies.length, () => `<div><p class="mini-label">${esc(t('technologies'))}</p>${techTags(p.technologies, 'tags--sm')}</div>`)}
        ${when(p.github, () => `<div><p class="mini-label">${esc(t('repository'))}</p><a class="text-link" href="${esc(p.github)}" target="_blank" rel="noopener noreferrer">${icon('github', 16)}<span>${esc(t('viewRepository'))}</span></a></div>`)}
      </div>
      ${toc}
    </aside>`;

  const extra = [
    p.documentation.length && `<section class="case-extra"><h2 class="mini-heading">${esc(t('documentation'))}</h2>${linkList(ctx, p.documentation, p.slug)}</section>`,
    p.links.length && `<section class="case-extra"><h2 class="mini-heading">${esc(t('links'))}</h2>${linkList(ctx, p.links, p.slug)}</section>`,
  ].filter(Boolean).join('');

  const relatedHtml = related.length
    ? `<section class="related" aria-labelledby="related-title">
        <div class="container">
          <h2 id="related-title" class="mini-heading">${esc(t('relatedProjects'))}</h2>
          <div class="project-grid">${related.map((r) => projectCard(ctx, r, 'half', 3)).join('')}</div>
        </div>
      </section>`
    : '';

  const ld: object[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: title,
      description: desc,
      inLanguage: ctx.d.htmlLang,
      datePublished: p.date || undefined,
      image: coverInfo?.og && ctx.opts.siteUrl ? ctx.abs(coverInfo.og) : undefined,
      author: { '@type': 'Person', name: ctx.c.site.person.fullName },
      keywords: p.technologies.join(', '),
      url: ctx.opts.siteUrl ? ctx.abs(self) : undefined,
    },
  ];
  const bc = breadcrumbLd(ctx, crumbs);
  if (bc) ld.push(bc);

  const body = `
<article class="case">
  <header class="case-header">
    <div class="container">
      ${breadcrumbs(ctx, crumbs)}
      <p class="project-meta">
        <span class="category${p.category === 'observabilidade' ? ' category--accent' : ''}">${esc(categoryLabel(ctx, p.category))}</span>
        ${when(p.date, () => `<span class="dot" aria-hidden="true">·</span><time datetime="${esc(p.date)}">${esc(ctx.fmtMonth(p.date, 'long'))}</time>`)}
        ${when(p.status === 'draft', () => `<span class="badge-draft">${esc(t('draft'))}</span>`)}
      </p>
      <h1 class="case-title">${esc(title)}</h1>
      <p class="case-lead">${esc(S(p.description))}</p>
      <div class="case-header-foot">
        ${techTags(p.technologies)}
        ${shareButtons(ctx, self, title)}
      </div>
    </div>
  </header>
  <div class="container container--wide">${coverHtml}</div>
  <div class="container case-layout">
    ${aside}
    <div class="case-content">
      ${md ? `<div class="prose">${md.html}</div>` : ''}
      ${gallery}
      ${extra}
      <div class="case-end">
        <a class="text-link text-link--back" href="${ctx.url('projects')}">${icon('arrow-left', 16)}<span>${esc(t('backToProjects'))}</span></a>
        ${shareButtons(ctx, self, title)}
      </div>
    </div>
  </div>
</article>
${relatedHtml}`;

  const meta: PageMeta = {
    ref: { key: 'projects', slug: p.slug },
    title: S(p.seo?.title) || title,
    description: desc,
    ogType: 'article',
    ogImage: coverInfo?.og,
    ogImageAlt: S(p.cover?.alt) || title,
    jsonLd: ld,
    hasLightbox: true,
    hasMermaid: md?.hasMermaid,
    noindex: p.status === 'draft',
    publishedTime: p.date || undefined,
    body,
  };
  return layout(ctx, meta);
}

/* --------------------------------------------------------------- artigo */
export function articlePage(ctx: Ctx, a: Article, md: RenderedMarkdown, minutes: number): string {
  const { S, t } = ctx;
  const title = S(a.title);
  const self = ctx.url('articles', a.slug);
  const coverKey = a.cover ? imgKey(a.dir, a.cover.file) : '';
  const coverInfo = coverKey ? ctx.images.get(coverKey) : undefined;
  const crumbs = [
    { name: ctx.d.nav.home, url: ctx.url('home') },
    { name: ctx.d.nav.articles, url: ctx.url('articles') },
    { name: title, url: self },
  ];
  const ld: object[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: title,
      description: S(a.description),
      datePublished: a.date || undefined,
      inLanguage: ctx.d.htmlLang,
      author: { '@type': 'Person', name: ctx.c.site.person.fullName },
      url: ctx.opts.siteUrl ? ctx.abs(self) : undefined,
    },
  ];
  const bc = breadcrumbLd(ctx, crumbs);
  if (bc) ld.push(bc);
  const body = `
<article class="case article">
  <header class="case-header">
    <div class="container container--narrow">
      ${breadcrumbs(ctx, crumbs)}
      <p class="project-meta">
        <span class="category">${esc(categoryLabel(ctx, a.category, 'articles'))}</span>
        ${when(a.date, () => `<span class="dot" aria-hidden="true">·</span><time datetime="${esc(a.date)}">${esc(ctx.fmtDate(a.date))}</time>`)}
        <span class="dot" aria-hidden="true">·</span><span>${minutes} ${esc(t('minRead'))}</span>
        ${when(a.status === 'draft', () => `<span class="badge-draft">${esc(t('draft'))}</span>`)}
      </p>
      <h1 class="case-title">${esc(title)}</h1>
      <p class="case-lead">${esc(S(a.description))}</p>
      ${shareButtons(ctx, self, title)}
    </div>
  </header>
  ${when(coverInfo, () => `<div class="container container--narrow"><figure class="project-hero-media">${responsiveImg(ctx, coverKey, { alt: S(a.cover!.alt) || title, sizes: '(min-width: 900px) 820px, 94vw', eager: true })}</figure></div>`)}
  <div class="container container--narrow">
    <div class="prose">${md.html}</div>
    <div class="case-end">
      <a class="text-link text-link--back" href="${ctx.url('articles')}">${icon('arrow-left', 16)}<span>${esc(t('backToArticles'))}</span></a>
      ${shareButtons(ctx, self, title)}
    </div>
  </div>
</article>`;
  return layout(ctx, {
    ref: { key: 'articles', slug: a.slug },
    title,
    description: S(a.description),
    ogType: 'article',
    ogImage: coverInfo?.og,
    jsonLd: ld,
    hasLightbox: true,
    hasMermaid: md.hasMermaid,
    noindex: a.status === 'draft',
    publishedTime: a.date || undefined,
    body,
  });
}

export function notFoundPage(ctx: Ctx): string {
  return layout(ctx, {
    ref: { key: '404' },
    title: ctx.t('notFoundTitle'),
    description: ctx.t('notFoundText'),
    noindex: true,
    alternates: false,
    body: `
<section class="section page-top not-found">
  <div class="container">
    <p class="eyebrow">404</p>
    <h1 class="section-title">${esc(ctx.t('notFoundTitle'))}</h1>
    <p class="section-subtitle">${esc(ctx.t('notFoundText'))}</p>
    <div class="btn-row"><a class="btn btn-primary" href="${ctx.url('home')}">${icon('arrow-left', 16)}${esc(ctx.t('goHome'))}</a>
    <a class="btn btn-secondary" href="${ctx.url('home', undefined, ctx.other)}">${esc(ctx.c.dict[ctx.other].nav.home)} (${ctx.c.dict[ctx.other].short})</a></div>
  </div>
</section>`,
  });
}
