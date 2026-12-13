/** Utilitários de HTML: escape e atributos. */
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Monta atributos HTML, ignorando valores vazios/false. */
export function attrs(obj: Record<string, string | number | boolean | null | undefined>): string {
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== false && v !== '')
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`))
    .join('');
}

/** Junta fragmentos, descartando falsy. */
export const join = (parts: Array<string | false | null | undefined>, sep = ''): string =>
  parts.filter(Boolean).join(sep);

/** Renderiza condicionalmente. */
export const when = (cond: unknown, render: () => string): string => (cond ? render() : '');

export const slugify = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
