import type { Ctx } from '../lib/context.js';
import type { Project } from '../lib/content.js';
import { attrs, esc, when } from '../lib/html.js';
import { icon, techIcon, hasTechIcon } from '../lib/icons.js';
import {
  articleRow,
  projectGrid,
  resumeHref,
  sectionHead,
  socialLinks,
  techTags,
  textLink,
} from './components.js';

/* =================================================================== HERO */
export function hero(ctx: Ctx): string {
  const { c, S, t } = ctx;
  const h = c.profile.hero;
  const p = c.site.person;
  const resume = resumeHref(ctx);
  const title = S(h.title).replace(/\.$/, '');
  const photo = p.photo
    ? `<figure class="hero-photo" data-reveal><img${attrs({
        src: ctx.asset(p.photo),
        alt: S(p.photoAlt),
        width: 800,
        height: 1000,
        loading: 'eager',
        fetchpriority: 'high',
        decoding: 'async',
      })}></figure>`
    : '';
  return `
<section class="hero${p.photo ? ' hero--photo' : ''}" aria-labelledby="hero-title">
  <div class="container hero-grid">
    <div class="hero-main">
      <p class="hero-eyebrow" data-reveal><span class="hero-rule" aria-hidden="true"></span>${esc(S(h.eyebrow))}</p>
      <h1 class="hero-title" id="hero-title" data-reveal>${esc(title)}<span class="accent-dot">.</span></h1>
      <p class="hero-tagline" data-reveal>${esc(S(h.tagline))}</p>
    </div>
    ${photo}
    <div class="hero-lower" data-reveal>
      <div class="hero-copy">
        <p class="hero-desc">${esc(S(h.description))}</p>
        <p class="hero-specialties" aria-label="${esc(ctx.locale === 'pt' ? 'Especialidades' : 'Specialties')}">${(h.specialties as string[])
          .map((s) => `<span>${esc(s)}</span>`)
          .join('<span class="slash" aria-hidden="true">/</span>')}</p>
      </div>
      <div class="hero-actions">
        <div class="btn-row">
          <a class="btn btn-primary" href="${ctx.url('projects')}">${esc(S(h.ctaProjects))}${icon('arrow-right', 16)}</a>
          ${when(resume, () => `<a class="btn btn-secondary" href="${resume}" download>${icon('download', 16)}${esc(t('downloadResume'))}</a>`)}
        </div>
        ${socialLinks(ctx, 'hero-social')}
      </div>
    </div>
    <dl class="hero-facts" data-reveal>
      ${(h.facts as any[]).map((f) => `<div><dt>${icon(f.icon, 14)}<span class="sr-only">${esc(S(f.label))}</span></dt><dd>${esc(S(f.value))}</dd></div>`).join('')}
    </dl>
  </div>
</section>`;
}

/* =============================================================== PROJETOS */
function projectsEmpty(ctx: Ctx): string {
  const { c, S } = ctx;
  const s = c.profile.sections.projects;
  const focus = ctx.L<string[]>(c.categories.observabilityFocus) || [];
  return `
<div class="empty-projects" data-reveal>
  <div class="empty-projects-copy">
    <span class="empty-icon" aria-hidden="true">${icon('activity', 22)}</span>
    <h3>${esc(S(s.emptyTitle))}</h3>
    <p>${esc(S(s.emptyText))}</p>
  </div>
  <div class="empty-projects-focus">
    <p class="mini-label">${esc(S(s.emptyFocus))}</p>
    <ul class="focus-list">${focus.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
  </div>
</div>`;
}

export function projectsHome(ctx: Ctx): string {
  const { c, S, t } = ctx;
  const s = c.profile.sections.projects;
  const featured = c.projects.filter((p) => p.featured);
  const obs = featured.filter((p) => p.category === 'observabilidade');
  const others = featured.filter((p) => p.category !== 'observabilidade');
  const action = c.projects.length ? textLink(ctx.url('projects'), t('viewAllProjects')) : '';
  let body = '';
  if (!c.projects.length) body = projectsEmpty(ctx);
  else {
    if (obs.length)
      body += `<div class="project-group"><p class="group-label">${icon('activity', 14)}${esc(S(s.observabilityLabel))}</p>${projectGrid(ctx, obs)}</div>`;
    if (others.length)
      body += `<div class="project-group"><p class="group-label">${esc(S(s.otherLabel))}</p>${projectGrid(ctx, others, { firstWide: false })}</div>`;
    if (!obs.length && !others.length) body = projectGrid(ctx, c.projects.slice(0, 5));
  }
  return `
<section class="section section-projects" id="projetos" aria-labelledby="projects-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), subtitle: S(s.subtitle), id: 'projects-title', action })}
    ${body}
  </div>
</section>`;
}

export function projectsIndex(ctx: Ctx): string {
  const { c, S, t } = ctx;
  const s = c.profile.sections.projects;
  const cats = [...new Set(c.projects.map((p) => p.category))];
  const filters =
    cats.length > 1
      ? `<div class="filters" role="group" aria-label="${esc(t('filterByCategory'))}" data-filters>
          <button type="button" class="filter is-active" aria-pressed="true" data-filter="*">${esc(t('allCategories'))}</button>
          ${cats.map((k) => `<button type="button" class="filter" aria-pressed="false" data-filter="${esc(k)}">${esc(S(c.categories.projects[k]) || k)}</button>`).join('')}
        </div>`
      : '';
  // Observabilidade primeiro
  const sorted: Project[] = [...c.projects].sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      Number(b.category === 'observabilidade') - Number(a.category === 'observabilidade') ||
      a.order - b.order,
  );
  return `
<section class="section page-top" aria-labelledby="page-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), subtitle: S(s.subtitle), id: 'page-title', level: 1 })}
    ${filters}
    ${c.projects.length ? `<div data-filter-target>${projectGrid(ctx, sorted, { headingLevel: 2 })}</div>` : projectsEmpty(ctx)}
  </div>
</section>`;
}

/* =================================================================== SOBRE */
export function aboutSection(ctx: Ctx, full = false): string {
  const { c, S, L, t } = ctx;
  const a = c.profile.about;
  const s = c.profile.sections.about;
  const paragraphs = full ? (L<string[]>(a.full) || []).slice(1) : L<string[]>(a.summary) || [];
  const principles = L<Array<{ title: string; text: string }>>(a.principles) || [];
  const facts = L<Array<{ label: string; value: string }>>(a.facts) || [];
  const photo = full && c.site.person.photo
    ? `<figure class="about-photo"><img src="${ctx.asset(c.site.person.photo)}" alt="${esc(S(c.site.person.photoAlt))}" width="800" height="1000" loading="lazy" decoding="async"></figure>`
    : '';
  return `
<section class="section section-about${full ? ' page-top' : ''}" id="sobre" aria-labelledby="about-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), id: 'about-title', level: full ? 1 : 2 })}
    <div class="about-grid">
      <div class="about-text" data-reveal>
        <p class="lead">${esc(S(a.lead))}</p>
        ${paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
        ${when(!full, () => textLink(ctx.url('about'), t('readMore')))}
      </div>
      <aside class="about-aside" data-reveal>
        ${photo}
        <dl class="facts">${facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>
        ${when(full, () => `<div class="growth-note"><p class="mini-label">${esc(S(a.growth.title))}</p><p>${esc(S(a.growth.text))}</p></div>`)}
      </aside>
    </div>
    <ol class="principles" data-reveal>
      ${principles.map((p, i) => `<li><span class="principle-num">0${i + 1}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('')}
    </ol>
  </div>
</section>`;
}

/* ============================================================ COMPETÊNCIAS */
function techRow(ctx: Ctx, techs: Array<{ name: string; icon?: string }>): string {
  return `<ul class="tech-row">${techs
    .map((tc) => `<li>${hasTechIcon(tc.icon) ? techIcon(tc.icon!, 16) : ''}<span>${esc(tc.name)}</span></li>`)
    .join('')}</ul>`;
}

function relatedCases(ctx: Ctx, area: any): string {
  const list = ctx.c.projects.filter((p) => p.category === area.projectCategory);
  if (!list.length) return '';
  return `<div class="related-cases"><p class="mini-label">${esc(ctx.S(ctx.c.profile.sections.skills.relatedCases))}</p><ul>${list
    .map((p) => `<li><a href="${ctx.url('projects', p.slug)}">${esc(ctx.S(p.title))}${icon('arrow-up-right', 14)}</a></li>`)
    .join('')}</ul></div>`;
}

function featuredArea(ctx: Ctx, area: any, full: boolean): string {
  const { S, L } = ctx;
  const s = ctx.c.profile.sections.skills;
  const groups = (area.groups || []) as any[];
  const groupsHtml = full
    ? `<div class="skill-groups">${groups
        .map((g) => `<div class="skill-group"><h4>${esc(S(g.title))}</h4><ul class="check-list">${(L<string[]>(g.items) || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`)
        .join('')}</div>`
    : `<ul class="check-list check-list--cols">${groups
        .flatMap((g) => (L<string[]>(g.items) || []).slice(0, 2))
        .map((i) => `<li>${esc(i)}</li>`)
        .join('')}</ul>`;
  return `
<article class="skill-feature" id="skill-${area.id}" data-reveal>
  <header class="skill-feature-head">
    <span class="skill-icon" aria-hidden="true">${icon(area.icon, 22)}</span>
    ${when(area.kicker, () => `<p class="mini-label">${esc(S(area.kicker))}</p>`)}
    <h3>${esc(S(area.title))}</h3>
    <p class="skill-desc">${esc(S(area.description))}</p>
  </header>
  <div class="skill-feature-body">
    <p class="mini-label">${esc(S(s.technologies))}</p>
    ${techRow(ctx, area.technologies)}
    <p class="mini-label">${esc(S(s.competencies))}</p>
    ${groupsHtml}
    ${relatedCases(ctx, area)}
  </div>
</article>`;
}

function compactArea(ctx: Ctx, area: any, full: boolean): string {
  const { S, L } = ctx;
  const items = L<string[]>(area.items) || [];
  return `
<article class="skill-row" id="skill-${area.id}" data-reveal>
  <div class="skill-row-head">
    <span class="skill-icon skill-icon--sm" aria-hidden="true">${icon(area.icon, 18)}</span>
    <div>
      ${when(area.kicker, () => `<p class="mini-label">${esc(S(area.kicker))}</p>`)}
      <h3>${esc(S(area.title))}</h3>
    </div>
  </div>
  <p class="skill-desc">${esc(S(area.description))}</p>
  ${techRow(ctx, area.technologies)}
  ${when(full, () => `<ul class="check-list check-list--cols">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`)}
  ${when(area.note, () => `<p class="skill-note">${icon('circle-dashed', 14)}${esc(S(area.note))}</p>`)}
  ${when(full, () => relatedCases(ctx, area))}
</article>`;
}

export function skillsSection(ctx: Ctx, full = false): string {
  const { c, S, t } = ctx;
  const s = c.profile.sections.skills;
  const areas = c.skills.areas as any[];
  const featured = areas.filter((a) => a.featured);
  const rest = areas.filter((a) => !a.featured);
  return `
<section class="section section-skills${full ? ' page-top' : ''}" id="competencias" aria-labelledby="skills-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), subtitle: S(s.subtitle), id: 'skills-title', level: full ? 1 : 2, action: full ? '' : textLink(ctx.url('skills'), t('viewAll')) })}
    <div class="skill-features">${featured.map((a) => featuredArea(ctx, a, full)).join('')}</div>
    <div class="skill-rows${full ? ' skill-rows--full' : ''}">${rest.map((a) => compactArea(ctx, a, full)).join('')}</div>
  </div>
</section>`;
}

/* ============================================================== EXPERIÊNCIA */
function period(ctx: Ctx, start: string | null, end: string | null): string {
  const s = start ? ctx.fmtMonth(start) : ctx.t('startToConfirm');
  const e = end ? ctx.fmtMonth(end) : ctx.t('current');
  if (!start && !end) return ctx.t('current');
  return `${s} — ${e}`;
}

export function experienceSection(ctx: Ctx, full = false): string {
  const { c, S, L, t } = ctx;
  const s = c.profile.sections.experience;
  const companies = c.experience.companies as any[];

  const roleHtml = (co: any, r: any, isFirstRole: boolean) => {
    const current = !r.end;
    const items = full
      ? r.groups
        ? `<div class="exp-groups">${r.groups
            .map((g: any) => `<div class="exp-group"><h5>${esc(S(g.title))}</h5><ul class="exp-list">${(L<string[]>(g.items) || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`)
            .join('')}</div>`
        : (L<string[]>(r.items) || []).length
          ? `<ul class="exp-list">${(L<string[]>(r.items) || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
          : ''
      : (L<string[]>(r.highlights) || []).length
        ? `<ul class="exp-list">${(L<string[]>(r.highlights) || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
        : '';
    return `
    <div class="exp-role${current ? ' is-current' : ''}">
      <p class="exp-period">${when(current, () => `<span class="current-pill">${esc(t('current'))}</span>`)}${current && !r.start ? `<span class="muted">${esc(t('startToConfirm'))}</span>` : esc(period(ctx, r.start, r.end))}</p>
      <h4 class="exp-title">${esc(S(r.title))}</h4>
      ${when(r.summary, () => `<p class="exp-summary">${esc(S(r.summary))}</p>`)}
      ${items}
      ${when(full, () => techTags(r.tags, 'tags--sm'))}
    </div>`;
  };

  const blocks = companies
    .map((co) => {
      const roles = co.roles as any[];
      const rolesHtml = roles
        .map((r, i) => {
          const promo =
            co.promotion && i < roles.length - 1
              ? `<div class="promotion" role="note">${icon('arrow-up', 14)}<span>${esc(t('promotion'))}: ${esc(S(roles[i + 1].title))} → ${esc(S(roles[i].title))}</span></div>`
              : '';
          return roleHtml(co, r, i === 0) + promo;
        })
        .join('');
      return `
  <li class="exp-item${co.featured ? ' exp-item--featured' : ''}" data-reveal>
    <div class="exp-company">
      <h3>${esc(co.company)}</h3>
      <p class="muted">${esc(S(co.sector))}</p>
    </div>
    <div class="exp-roles">${rolesHtml}</div>
  </li>`;
    })
    .join('');

  return `
<section class="section section-experience${full ? ' page-top' : ''}" id="experiencia" aria-labelledby="exp-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), subtitle: S(s.subtitle), id: 'exp-title', level: full ? 1 : 2, action: full ? '' : textLink(ctx.url('experience'), t('viewAll')) })}
    <ol class="timeline">${blocks}</ol>
  </div>
</section>`;
}

/* ================================================================ FORMAÇÃO */
export function educationSection(ctx: Ctx, full = false): string {
  const { c, S, t } = ctx;
  const s = c.profile.sections.education;
  const e = c.education;

  const degrees = (e.degrees as any[])
    .map(
      (d) => `
    <article class="edu-degree" data-reveal>
      <span class="skill-icon" aria-hidden="true">${icon('graduation-cap', 20)}</span>
      <p class="mini-label">${esc(S(s.degree))}</p>
      <h3>${esc(S(d.title))}</h3>
      <p>${esc(d.institution)}</p>
      <p class="muted">${esc(S(d.type))} · ${esc(ctx.locale === 'pt' ? 'Conclusão' : 'Completed')}: ${esc(ctx.fmtMonth(d.end, 'long'))}</p>
    </article>`,
    )
    .join('');

  const certs = (e.certifications as any[])
    .map((cert) => {
      const steps = (cert.steps as any[])
        .map(
          (st, i) => `
        <li class="step step--${esc(st.status)}">
          <span class="step-marker" aria-hidden="true">${st.status === 'passed' ? icon('check', 14) : `<span>${i + 1}</span>`}</span>
          <div><p class="step-label">${esc(S(st.label))}</p><p class="step-status">${esc(S(st.statusLabel))}${st.date ? ` · ${esc(ctx.fmtDate(st.date))}` : ''}</p></div>
        </li>`,
        )
        .join('');
      const extras = [
        cert.verificationUrl && `<a class="text-link" href="${esc(cert.verificationUrl)}" target="_blank" rel="noopener noreferrer"><span>${esc(ctx.locale === 'pt' ? 'Validar certificação' : 'Verify certification')}</span>${icon('external-link', 14)}</a>`,
        cert.proofUrl && `<a class="text-link" href="${esc(ctx.asset(cert.proofUrl))}" target="_blank" rel="noopener"><span>${esc(ctx.locale === 'pt' ? 'Comprovante' : 'Proof')}</span>${icon('file-text', 14)}</a>`,
      ].filter(Boolean);
      const passed = (cert.steps as any[]).filter((x) => x.status === 'passed').length;
      return `
    <article class="cert${cert.featured ? ' cert--featured' : ''}" data-reveal>
      <div class="cert-head">
        <div>
          <p class="mini-label">${esc(S(s.certifications))} · ${esc(cert.issuer)}</p>
          <h3>${esc(S(cert.fullName))}</h3>
        </div>
        <span class="status-pill status-pill--${esc(cert.status)}">${esc(S(cert.statusLabel))}</span>
      </div>
      <p class="cert-desc">${esc(S(cert.description))}</p>
      ${when(cert.steps.length, () => `<ol class="steps" aria-label="${passed}/${cert.steps.length}">${steps}</ol>`)}
      ${when(cert.credentialId, () => `<p class="muted">ID: ${esc(cert.credentialId)}</p>`)}
      ${when(cert.earnedDate, () => `<p class="muted">${esc(ctx.fmtDate(cert.earnedDate))}</p>`)}
      ${when(cert.certificateImage, () => `<a class="cert-image zoomable" href="${esc(ctx.asset(cert.certificateImage))}" data-lightbox="cert"><img src="${esc(ctx.asset(cert.certificateImage))}" alt="${esc(S(cert.fullName))}" loading="lazy"></a>`)}
      ${when(extras.length, () => `<div class="cert-links">${extras.join('')}</div>`)}
    </article>`;
    })
    .join('');

  const courses = (e.courses as any[])
    .map(
      (co) => `
      <li>
        <div><p class="course-title">${esc(S(co.title))}</p>${when(co.note, () => `<p class="course-note">${esc(S(co.note))}</p>`)}</div>
        <p class="course-meta">${esc(co.provider)} · <time datetime="${esc(co.date)}">${esc(ctx.fmtMonth(co.date))}</time></p>
      </li>`,
    )
    .join('');

  return `
<section class="section section-education${full ? ' page-top' : ''}" id="formacao" aria-labelledby="edu-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), id: 'edu-title', level: full ? 1 : 2 })}
    <div class="edu-grid">
      ${certs}
      ${degrees}
    </div>
    <div class="courses" data-reveal>
      <h3 class="mini-heading">${esc(S(s.courses))}</h3>
      <ul class="course-list">${courses}</ul>
    </div>
  </div>
</section>`;
}

/* ================================================================= ARTIGOS */
export function articlesSection(ctx: Ctx, minutes: Map<string, number>, full = false): string {
  const { c, S } = ctx;
  const s = c.profile.sections.articles;
  const list = full ? c.articles : c.articles.slice(0, 3);
  const body = list.length
    ? `<div class="article-list">${list.map((a) => articleRow(ctx, a, minutes.get(a.slug) || 1)).join('')}</div>`
    : `<div class="empty-state" data-reveal>${icon('book-open', 20)}<p>${esc(S(s.emptyText))}</p></div>`;
  return `
<section class="section section-articles${full ? ' page-top' : ''}" id="artigos" aria-labelledby="articles-title">
  <div class="container">
    ${sectionHead(ctx, { eyebrow: S(s.eyebrow), title: S(s.title), subtitle: S(s.subtitle), id: 'articles-title', level: full ? 1 : 2, action: !full && c.articles.length > 3 ? textLink(ctx.url('articles'), ctx.t('viewAll')) : '' })}
    ${body}
  </div>
</section>`;
}

/* ================================================================= CONTATO */
export function contactSection(ctx: Ctx, full = false): string {
  const { c, S, t } = ctx;
  const s = c.profile.sections.contact;
  const p = c.site.person;
  const resume = resumeHref(ctx);
  const H = full ? 'h1' : 'h2';
  return `
<section class="section section-contact${full ? ' page-top' : ''}" id="contato" aria-labelledby="contact-title">
  <div class="container">
    <div class="contact-card" data-reveal>
      <p class="eyebrow">${esc(S(s.eyebrow))}</p>
      <${H} class="contact-title" id="contact-title">${esc(S(s.title))}</${H}>
      <p class="contact-text">${esc(S(s.text))}</p>
      <div class="contact-email">
        <a class="email-link" href="mailto:${esc(p.email)}">${esc(p.email)}</a>
        <button type="button" class="btn btn-ghost btn-sm" data-copy="${esc(p.email)}" data-copied="${esc(t('emailCopied'))}">${icon('copy', 16)}<span>${esc(t('copyEmail'))}</span></button>
      </div>
      <div class="contact-actions">
        <a class="btn btn-primary" href="mailto:${esc(p.email)}">${icon('mail', 16)}${esc(S(s.emailLabel))}</a>
        ${when(c.site.social.linkedin, () => `<a class="btn btn-secondary" href="${esc(c.site.social.linkedin)}" target="_blank" rel="noopener noreferrer me">${icon('linkedin', 16)}LinkedIn</a>`)}
        ${when(c.site.social.github, () => `<a class="btn btn-secondary" href="${esc(c.site.social.github)}" target="_blank" rel="noopener noreferrer me">${icon('github', 16)}GitHub</a>`)}
        ${when(resume, () => `<a class="btn btn-secondary" href="${resume}" download>${icon('download', 16)}${esc(t('downloadResume'))}</a>`)}
      </div>
      <p class="contact-location">${icon('map-pin', 14)}${esc(S(p.location))}</p>
    </div>
  </div>
</section>`;
}
