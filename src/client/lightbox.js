// Visualizador de imagens: tela cheia, zoom (roda, botões, duplo clique, pinça),
// arraste, navegação por teclado/gestos e legendas. Sem dependências.
const i18nEl = document.getElementById('lb-i18n');
const L = Object.assign(
  { label: 'Image viewer', close: 'Close', prev: 'Previous', next: 'Next', zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Fit', fullscreen: 'Full screen', original: 'Open original', of: 'of' },
  i18nEl ? i18nEl.dataset : {},
);

const ICON = {
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  prev: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  zoomIn: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>',
  zoomOut: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/>',
  reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  original: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};
const svg = (k, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

const groups = new Map();
document.querySelectorAll('a[data-lightbox]').forEach((a) => {
  const g = a.dataset.lightbox || 'default';
  if (!groups.has(g)) groups.set(g, []);
  const list = groups.get(g);
  // A mesma imagem pode aparecer no texto e na galeria: entra uma única vez
  const existing = list.find((x) => x.href === a.href);
  if (!existing) list.push(a);
  const target = existing || a;
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    open(g, list.indexOf(target), a);
  });
});

let lb, stage, img, counter, caption, zoomLabel, btnPrev, btnNext, btnOrig, loader;
let items = [], index = 0, opener = null;
let s = 1, tx = 0, ty = 0;
const pointers = new Map();
let gesture = null;

function build() {
  lb = document.createElement('div');
  lb.className = 'lb';
  lb.hidden = true;
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', L.label);
  lb.innerHTML = `
    <div class="lb-bar">
      <span class="lb-counter" aria-live="polite"></span>
      <div class="lb-tools">
        <button type="button" class="lb-btn" data-act="zoomOut" aria-label="${L.zoomOut}" title="${L.zoomOut} (−)">${svg('zoomOut')}</button>
        <span class="lb-zoom-level lb-hide-sm" aria-hidden="true">100%</span>
        <button type="button" class="lb-btn" data-act="zoomIn" aria-label="${L.zoomIn}" title="${L.zoomIn} (+)">${svg('zoomIn')}</button>
        <button type="button" class="lb-btn" data-act="reset" aria-label="${L.reset}" title="${L.reset} (0)">${svg('reset')}</button>
        <button type="button" class="lb-btn lb-hide-sm" data-act="full" aria-label="${L.fullscreen}" title="${L.fullscreen} (F)">${svg('full')}</button>
        <a class="lb-btn" data-act="original" target="_blank" rel="noopener" aria-label="${L.original}" title="${L.original}">${svg('original')}</a>
        <button type="button" class="lb-btn" data-act="close" aria-label="${L.close}" title="${L.close}">${svg('close', 22)}</button>
      </div>
    </div>
    <div class="lb-stage">
      <span class="lb-loading" aria-hidden="true"></span>
      <img class="lb-img" alt="" draggable="false">
      <button type="button" class="lb-btn lb-nav lb-prev" data-act="prev" aria-label="${L.prev}">${svg('prev', 24)}</button>
      <button type="button" class="lb-btn lb-nav lb-next" data-act="next" aria-label="${L.next}">${svg('next', 24)}</button>
    </div>
    <p class="lb-caption"></p>`;
  document.body.appendChild(lb);
  stage = lb.querySelector('.lb-stage');
  img = lb.querySelector('.lb-img');
  counter = lb.querySelector('.lb-counter');
  caption = lb.querySelector('.lb-caption');
  zoomLabel = lb.querySelector('.lb-zoom-level');
  btnPrev = lb.querySelector('.lb-prev');
  btnNext = lb.querySelector('.lb-next');
  btnOrig = lb.querySelector('[data-act="original"]');
  loader = lb.querySelector('.lb-loading');

  lb.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'original') return;
    e.stopPropagation();
    ({ close, prev: () => go(-1), next: () => go(1), zoomIn: () => zoomBy(1.5), zoomOut: () => zoomBy(1 / 1.5), reset: () => setT(1, 0, 0, true), full: toggleFull })[act]();
  });
  img.addEventListener('load', () => { loader.hidden = true; setT(1, 0, 0); });
  img.addEventListener('dblclick', (e) => {
    e.preventDefault();
    if (s > 1.01) setT(1, 0, 0, true);
    else zoomAt(Math.min(maxScale(), 2.5), e.clientX, e.clientY, true);
  });
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  window.addEventListener('resize', () => !lb.hidden && setT(s, tx, ty));
}

function open(group, i, from) {
  if (!lb) build();
  items = groups.get(group);
  opener = from;
  lb.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  requestAnimationFrame(() => lb.classList.add('is-open'));
  show(i);
  document.addEventListener('keydown', onKey);
  lb.querySelector('[data-act="close"]').focus();
}

function close() {
  lb.classList.remove('is-open');
  document.removeEventListener('keydown', onKey);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setTimeout(() => {
    lb.hidden = true;
    img.removeAttribute('src');
    document.documentElement.style.overflow = '';
    opener?.focus();
  }, 200);
}

function show(i) {
  index = (i + items.length) % items.length;
  const a = items[index];
  const thumb = a.querySelector('img');
  loader.hidden = false;
  img.alt = thumb?.alt || '';
  if (a.dataset.width && a.dataset.height) { img.width = +a.dataset.width; img.height = +a.dataset.height; }
  img.src = a.href;
  btnOrig.href = a.href;
  counter.textContent = items.length > 1 ? `${index + 1} ${L.of} ${items.length}` : '';
  caption.textContent = a.dataset.caption || thumb?.alt || '';
  const multi = items.length > 1;
  btnPrev.hidden = btnNext.hidden = !multi;
  setT(1, 0, 0);
  // pré-carrega vizinhas
  if (multi) [1, -1].forEach((d) => { const n = new Image(); n.src = items[(index + d + items.length) % items.length].href; });
}

const go = (d) => items.length > 1 && show(index + d);

function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else lb.requestFullscreen?.().catch(() => {});
}

/* --------------------------------------------------------------- zoom */
function maxScale() {
  const r = img.getBoundingClientRect();
  const shown = r.width / s || 1;
  return Math.max(4, Math.min(10, (img.naturalWidth / shown) * 2));
}
function clampPan(scale, x, y) {
  const w = img.offsetWidth * scale, h = img.offsetHeight * scale;
  const W = stage.clientWidth, H = stage.clientHeight;
  const mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2);
  return [Math.max(-mx, Math.min(mx, x)), Math.max(-my, Math.min(my, y))];
}
function setT(scale, x, y, animate = false) {
  s = Math.max(1, Math.min(maxScale(), scale));
  [tx, ty] = s === 1 ? [0, 0] : clampPan(s, x, y);
  img.classList.toggle('is-animating', animate);
  img.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  stage.classList.toggle('is-zoomed', s > 1.01);
  zoomLabel.textContent = Math.round(s * 100) + '%';
}
/** Zoom mantendo o ponto (cx, cy) da tela fixo. */
function zoomAt(newS, cx, cy, animate = false) {
  const r = stage.getBoundingClientRect();
  const vx = cx - (r.left + r.width / 2), vy = cy - (r.top + r.height / 2);
  const target = Math.max(1, Math.min(maxScale(), newS));
  const k = target / s;
  setT(target, vx - (vx - tx) * k, vy - (vy - ty) * k, animate);
}
function zoomBy(f) {
  const r = stage.getBoundingClientRect();
  zoomAt(s * f, r.left + r.width / 2, r.top + r.height / 2, true);
}
function onWheel(e) {
  e.preventDefault();
  zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY);
}

/* ---------------------------------------------------- ponteiros/gestos */
function onDown(e) {
  if (e.target.closest('.lb-btn')) return;
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) gesture = { type: 'pan', x0: e.clientX, y0: e.clientY, tx0: tx, ty0: ty, moved: false, t0: Date.now(), onImg: e.target === img };
  else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), s0: s, moved: true };
  }
}
function onMove(e) {
  if (!pointers.has(e.pointerId) || !gesture) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gesture.type === 'pinch' && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt(gesture.s0 * (d / gesture.d0), (a.x + b.x) / 2, (a.y + b.y) / 2);
    return;
  }
  const dx = e.clientX - gesture.x0, dy = e.clientY - gesture.y0;
  if (Math.abs(dx) + Math.abs(dy) > 4) gesture.moved = true;
  if (s > 1.01) {
    stage.classList.add('is-dragging');
    setT(s, gesture.tx0 + dx, gesture.ty0 + dy);
  } else if (e.pointerType !== 'mouse') {
    img.style.transform = `translate(${dx}px, ${Math.max(0, dy) * 0.6}px)`;
  }
}
function onUp(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  stage.classList.remove('is-dragging');
  if (!gesture) return;
  const g = gesture;
  if (pointers.size > 0) return;
  gesture = null;
  if (g.type !== 'pan') return;
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (s <= 1.01 && e.pointerType !== 'mouse') {
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? 1 : -1);
    if (dy > 110 && Math.abs(dy) > Math.abs(dx)) return close();
    setT(1, 0, 0, true);
  }
  if (!g.moved) {
    if (g.onImg) {
      if (s > 1.01) setT(1, 0, 0, true);
      else if (e.pointerType === 'mouse') zoomAt(Math.min(maxScale(), 2.5), e.clientX, e.clientY, true);
    } else if (s <= 1.01) close();
  }
}

/* ---------------------------------------------------------- teclado */
function onKey(e) {
  switch (e.key) {
    case 'Escape': e.preventDefault(); return close();
    case 'ArrowLeft': if (s > 1.01) return setT(s, tx + 80, ty, true); return go(-1);
    case 'ArrowRight': if (s > 1.01) return setT(s, tx - 80, ty, true); return go(1);
    case 'ArrowUp': if (s > 1.01) { e.preventDefault(); setT(s, tx, ty + 80, true); } return;
    case 'ArrowDown': if (s > 1.01) { e.preventDefault(); setT(s, tx, ty - 80, true); } return;
    case '+': case '=': return zoomBy(1.5);
    case '-': case '_': return zoomBy(1 / 1.5);
    case '0': return setT(1, 0, 0, true);
    case 'f': case 'F': return toggleFull();
    case 'Tab': {
      const f = [...lb.querySelectorAll('button:not([hidden]), a[href]')].filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
}
