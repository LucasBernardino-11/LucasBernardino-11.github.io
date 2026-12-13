import type { Ctx, PageRef, RouteKey } from '../lib/context.js';
import { attrs, esc, when } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { LOCALES } from '../lib/content.js';

export interface PageMeta {
  ref: PageRef;
  title: string;
  description: string;
  /** Título curto exibido no <title> já completo? Se false, adiciona o sufixo do nome. */
  fullTitle?: boolean;
  ogImage?: string;
  ogImageAlt?: string;
  ogType?: 'website' | 'article' | 'profile';
  jsonLd?: object[];
  noindex?: boolean;
  hasMermaid?: boolean;
  hasLightbox?: boolean;
  /** Página existe nos dois idiomas (default true) */
  alternates?: boolean;
  publishedTime?: string;
  body: string;
}

/** URL da mesma página no outro idioma. */
export function pageUrl(ctx: Ctx, ref: PageRef, locale = ctx.locale): string {
  if (ref.key === '404') return ctx.url('home', undefined, locale);
  return ctx.url(ref.key, ref.slug, locale);
}

function header(ctx: Ctx, ref: PageRef): string {
  const { c, t, d } = ctx;
  const navKeys: RouteKey[] = ['projects', 'about', 'skills', 'experience', 'education', ...(c.articles.length ? (['articles'] as RouteKey[]) : []), 'contact'];
  const current = ref.key;
  const links = navKeys
    .map((k) => {
      const active = current === k;
      return `<li><a${attrs({ href: ctx.url(k), class: 'nav-link', 'aria-current': active ? 'page' : '' })}>${esc(d.nav[k])}</a></li>`;
    })
    .join('');

  const lang = LOCALES.map((l) => {
    const isCur = l === ctx.locale;
    const label = c.dict[l].short;
    return isCur
      ? `<span class="lang-current" aria-current="true" title="${esc(c.dict[l].label)}">${label}</span>`
      : `<a${attrs({ href: pageUrl(ctx, ref, l), hreflang: c.dict[l].htmlLang, lang: c.dict[l].htmlLang, 'data-lang-switch': l, title: c.dict[l].label })}>${label}</a>`;
  }).join('<span class="lang-sep" aria-hidden="true">/</span>');

  return `
<header class="site-header" data-header>
  <div class="container header-inner">
    <a class="brand" href="${ctx.url('home')}" aria-label="${esc(c.site.person.displayName)} — ${esc(d.nav.home)}">
      <span class="brand-mark" aria-hidden="true">${esc(c.site.person.initials)}</span>
      <span class="brand-name">${esc(c.site.person.displayName)}</span>
    </a>
    <nav class="main-nav" id="main-nav" aria-label="${esc(t('mainNav'))}" data-nav>
      <ul class="nav-list">${links}</ul>
      <div class="nav-mobile-extra">
        <a class="btn btn-primary btn-block" href="mailto:${esc(c.site.person.email)}">${icon('mail', 16)} ${esc(c.site.person.email)}</a>
      </div>
    </nav>
    <div class="header-tools">
      <div class="lang-switch" role="group" aria-label="${esc(t('languageSwitch'))}">${lang}</div>
      <button type="button" class="icon-btn" data-theme-toggle aria-label="${esc(t('themeToggle'))}" title="${esc(t('themeToggle'))}">
        <span class="theme-icon-light">${icon('moon', 18)}</span><span class="theme-icon-dark">${icon('sun', 18)}</span>
      </button>
      <button type="button" class="icon-btn menu-toggle" data-menu-toggle aria-controls="main-nav" aria-expanded="false" aria-label="${esc(t('openMenu'))}" data-label-open="${esc(t('openMenu'))}" data-label-close="${esc(t('closeMenu'))}">
        <span class="menu-icon-open">${icon('menu', 20)}</span><span class="menu-icon-close">${icon('x', 20)}</span>
      </button>
    </div>
  </div>
</header>`;
}

function footer(ctx: Ctx): string {
  const { c, t, d } = ctx;
  const p = c.site.person;
  const year = new Date().getFullYear();
  const social = [
    c.site.social.linkedin && `<a href="${esc(c.site.social.linkedin)}" target="_blank" rel="noopener noreferrer me">LinkedIn</a>`,
    c.site.social.github && `<a href="${esc(c.site.social.github)}" target="_blank" rel="noopener noreferrer me">GitHub</a>`,
    `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`,
  ].filter(Boolean);
  return `
<footer class="site-footer">
  <div class="container footer-inner">
    <div class="footer-id">
      <p class="footer-name">${esc(p.displayName)}</p>
      <p class="footer-role">${esc(ctx.S(c.profile.hero.eyebrow))} · ${esc(ctx.S(p.location))}</p>
    </div>
    <nav class="footer-links" aria-label="Footer">
      ${social.join('')}
    </nav>
    <div class="footer-meta">
      <p>© ${year} ${esc(p.fullName)}. ${esc(t('footerRights'))}</p>
      <a class="back-top" href="#top">${icon('arrow-up', 14)} ${esc(t('backToTop'))}</a>
    </div>
  </div>
</footer>`;
}

export function layout(ctx: Ctx, page: PageMeta): string {
  const { c, d, opts } = ctx;
  const p = c.site.person;
  const title = page.fullTitle ? page.title : `${page.title} — ${p.displayName}`;
  const selfPath = pageUrl(ctx, page.ref);
  const canonical = opts.siteUrl && page.ref.key !== '404' ? ctx.abs(selfPath) : '';
  const ogImage = page.ogImage || ctx.asset('og-default.png');
  const ogAbs = opts.siteUrl ? ctx.abs(ogImage) : ogImage;
  const noindex = page.noindex || opts.drafts;

  const alternates =
    page.alternates !== false && opts.siteUrl && page.ref.key !== '404'
      ? LOCALES.map((l) => `<link rel="alternate" hreflang="${c.dict[l].htmlLang}" href="${ctx.abs(pageUrl(ctx, page.ref, l))}">`).join('\n  ') +
        `\n  <link rel="alternate" hreflang="x-default" href="${ctx.abs(pageUrl(ctx, page.ref, 'pt'))}">`
      : '';

  const jsonLd = (page.jsonLd || [])
    .map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`)
    .join('\n  ');

  const isHome = page.ref.key === 'home';
  const cfToken = c.site.analytics?.cloudflareToken;

  return `<!doctype html>
<html lang="${d.htmlLang}" data-locale="${ctx.locale}"${attrs({ 'data-home': isHome && ctx.locale === 'pt' ? 'pt' : '', 'data-base': opts.basePath })}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(page.description)}">
  <meta name="author" content="${esc(p.fullName)}">
  ${noindex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
  ${when(canonical, () => `<link rel="canonical" href="${canonical}">`)}
  ${alternates}
  <meta name="theme-color" content="#FAFAFA" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0B0F17" media="(prefers-color-scheme: dark)">
  <meta name="color-scheme" content="light dark">
  <script>(function(){try{var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.dataset.theme='dark';}catch(e){}document.documentElement.classList.add('js');})();</script>
  ${when(isHome && ctx.locale === 'pt', () => `<script>(function(){try{if(localStorage.getItem('lang')==='en'&&!/[?&]lang=pt/.test(location.search)&&!(document.referrer&&document.referrer.indexOf(location.origin)===0)){location.replace(${JSON.stringify(ctx.url('home', undefined, 'en'))});}}catch(e){}})();</script>`)}
  <link rel="icon" href="${ctx.asset('favicon.svg')}" type="image/svg+xml">
  <link rel="icon" href="${ctx.asset('favicon-32.png')}" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="${ctx.asset('apple-touch-icon.png')}">
  <link rel="manifest" href="${ctx.asset('site.webmanifest')}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@500;600;700;800&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@500;600;700;800&display=swap"></noscript>
  <link rel="stylesheet" href="${ctx.assets.css}">
  <meta property="og:type" content="${page.ogType || 'website'}">
  <meta property="og:site_name" content="${esc(p.displayName)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(page.description)}">
  ${when(canonical, () => `<meta property="og:url" content="${canonical}">`)}
  <meta property="og:image" content="${esc(ogAbs)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(page.ogImageAlt || title)}">
  <meta property="og:locale" content="${d.ogLocale}">
  <meta property="og:locale:alternate" content="${c.dict[ctx.other].ogLocale}">
  ${when(page.publishedTime, () => `<meta property="article:published_time" content="${esc(page.publishedTime)}">`)}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(page.description)}">
  <meta name="twitter:image" content="${esc(ogAbs)}">
  ${jsonLd}
  <script type="module" src="${ctx.assets.js}"></script>
</head>
<body id="top">
  <a class="skip-link" href="#content">${esc(ctx.t('skipToContent'))}</a>
  ${when(opts.drafts, () => `<div class="draft-banner" role="note">${icon('file-text', 14)} ${esc(ctx.t('draftNotice'))}</div>`)}
  ${header(ctx, page.ref)}
  <main id="content" tabindex="-1">
${page.body}
  </main>
  ${footer(ctx)}
  <div class="toast" role="status" aria-live="polite" data-toast></div>
  ${when(page.hasLightbox, () => `<div hidden id="lb-i18n"${attrs({ 'data-label': ctx.t('lightboxLabel'), 'data-close': ctx.t('lightboxClose'), 'data-prev': ctx.t('lightboxPrev'), 'data-next': ctx.t('lightboxNext'), 'data-zoom-in': ctx.t('lightboxZoomIn'), 'data-zoom-out': ctx.t('lightboxZoomOut'), 'data-reset': ctx.t('lightboxReset'), 'data-fullscreen': ctx.t('lightboxFullscreen'), 'data-original': ctx.t('lightboxOriginal'), 'data-of': ctx.t('imageOf') })}></div>
  <script type="module" src="${ctx.assets.lightbox}"></script>`)}
  ${when(page.hasMermaid, () => `<script type="module">const d=document.documentElement.dataset.theme==='dark';import('https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs').then(m=>{m.default.initialize({startOnLoad:false,theme:d?'dark':'neutral',fontFamily:'Inter, system-ui, sans-serif'});m.default.run({querySelector:'.mermaid'});}).catch(()=>{});</script>`)}
  ${when(cfToken, () => `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: cfToken })}'></script>`)}
  ${when(opts.dev, () => `<script>new EventSource('/__reload').onmessage=()=>location.reload();</script>`)}
</body>
</html>
`;
}

/** Dados estruturados (schema.org) da pessoa. */
export function personLd(ctx: Ctx): object {
  const { c } = ctx;
  const p = c.site.person;
  const sameAs = [c.site.social.linkedin, c.site.social.github].filter(Boolean);
  const skills = c.skills.areas.map((a: any) => ctx.S(a.title));
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': ctx.opts.siteUrl ? ctx.abs(ctx.url('home', undefined, 'pt')) + '#person' : undefined,
    name: p.fullName,
    alternateName: p.displayName,
    jobTitle: ctx.locale === 'pt' ? 'Analista de Infraestrutura Sênior' : 'Senior IT Infrastructure Analyst',
    email: `mailto:${p.email}`,
    url: ctx.opts.siteUrl ? ctx.abs(ctx.url('home')) : undefined,
    image: p.photo && ctx.opts.siteUrl ? ctx.abs(ctx.asset(p.photo)) : undefined,
    address: { '@type': 'PostalAddress', addressLocality: 'São Paulo', addressCountry: 'BR' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidade Nove de Julho — UNINOVE' },
    knowsAbout: ['Linux', 'Zabbix', 'Grafana', 'Observability', 'Proxmox', 'VMware', 'Networking', 'AWS', 'Ansible', 'Python', ...skills],
    sameAs: sameAs.length ? sameAs : undefined,
  };
}

export function breadcrumbLd(ctx: Ctx, items: Array<{ name: string; url: string }>): object | null {
  if (!ctx.opts.siteUrl) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: ctx.abs(it.url) })),
  };
}
