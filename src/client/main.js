// Interações gerais do site (sem dependências).
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } },
};

/* ---------------------------------------------------------------- toast */
const toastEl = $('[data-toast]');
let toastTimer;
export function toast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/* ------------------------------------------------------------ cabeçalho */
const header = $('[data-header]');
const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ----------------------------------------------------------- menu mobile */
const menuBtn = $('[data-menu-toggle]');
const nav = $('[data-nav]');
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? menuBtn.dataset.labelClose : menuBtn.dataset.labelOpen);
  if (open) $('a', nav)?.focus();
}
if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
  });
  matchMedia('(min-width: 1024px)').addEventListener('change', (m) => m.matches && setMenu(false));
}

/* ------------------------------------------------------------------ tema */
$('[data-theme-toggle]')?.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  if (dark) root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  store.set('theme', dark ? 'dark' : 'light');
});

/* ---------------------------------------------------------------- idioma */
$$('[data-lang-switch]').forEach((a) => a.addEventListener('click', () => store.set('lang', a.dataset.langSwitch)));
if (!store.get('lang')) store.set('lang', root.dataset.locale || 'pt');

/* ------------------------------------------------------- topologia */
const topo = $('[data-topo]');
if (topo) {
  const text = $('[data-topo-text]');
  const nodes = $$('.topo-node', topo);
  const links = $$('.topo-link', topo);
  const select = (node) => {
    nodes.forEach((n) => n.classList.toggle('is-active', n === node));
    topo.classList.toggle('has-active', !!node);
    links.forEach((l) => l.classList.toggle('is-active', !!node && (l.dataset.a === node.dataset.id || l.dataset.b === node.dataset.id)));
    if (text) text.textContent = node ? node.dataset.text : text.dataset.default;
  };
  nodes.forEach((n) => {
    n.addEventListener('mouseenter', () => select(n));
    n.addEventListener('focus', () => select(n));
    n.addEventListener('click', () => select(n));
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n); } });
  });
  topo.addEventListener('mouseleave', () => select(null));
  topo.addEventListener('focusout', (e) => { if (!topo.contains(e.relatedTarget)) select(null); });
  // Desenha as ligações uma única vez, quando o diagrama entra na tela
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) { topo.classList.add('is-drawn'); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(topo);
  } else topo.classList.add('is-drawn');
}

/* ------------------------------------------------------------------ cópia */
document.addEventListener('click', async (e) => {
  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    if (await copyText(copyBtn.dataset.copy)) toast(copyBtn.dataset.copied || 'OK');
    return;
  }
  const linkBtn = e.target.closest('[data-copy-link]');
  if (linkBtn) {
    if (await copyText(location.href.split('#')[0])) toast(linkBtn.dataset.copied || 'OK');
    return;
  }
  const codeBtn = e.target.closest('[data-copy-code]');
  if (codeBtn) {
    const code = codeBtn.parentElement.querySelector('code');
    if (code && (await copyText(code.textContent))) {
      const prev = codeBtn.textContent;
      codeBtn.textContent = '✓';
      setTimeout(() => (codeBtn.textContent = prev), 1500);
    }
    return;
  }
  const li = e.target.closest('[data-share-linkedin]');
  if (li && !li.dataset.shareUrl) {
    e.preventDefault();
    const url = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(location.href.split('#')[0]);
    window.open(url, '_blank', 'noopener,noreferrer');
  }
});

/* -------------------------------------------------- filtros de projetos */
const filters = $('[data-filters]');
if (filters) {
  const cards = $$('[data-filter-target] .project-card');
  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    const f = btn.dataset.filter;
    $$('[data-filter]', filters).forEach((b) => {
      const on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    cards.forEach((c) => {
      c.hidden = f !== '*' && c.dataset.category !== f;
    });
    // Mantém o layout editorial: o primeiro visível ocupa a largura total
    const visible = cards.filter((c) => !c.hidden);
    cards.forEach((c) => c.classList.remove('project-card--wide', 'project-card--reverse'));
    let wide = 0;
    visible.forEach((c, i) => {
      const isWide = i === 0 || ((visible.length - 1) % 2 === 1 && i === visible.length - 1);
      c.classList.toggle('project-card--wide', isWide);
      c.classList.toggle('project-card--half', !isWide);
      if (isWide && wide++ % 2 === 1) c.classList.add('project-card--reverse');
    });
  });
}

/* ------------------------------------------------- índice ativo (cases) */
const tocLinks = $$('.toc a');
if (tocLinks.length && 'IntersectionObserver' in window) {
  const map = new Map(tocLinks.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const heads = [...map.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          tocLinks.forEach((a) => a.classList.remove('is-active'));
          map.get(en.target.id)?.classList.add('is-active');
        }
      });
    },
    { rootMargin: '-15% 0px -70% 0px' },
  );
  heads.forEach((h) => io.observe(h));
}
