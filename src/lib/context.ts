import type { BuildOptions } from './config.js';
import { LOCALES, loc, locStr, type Content, type Dict, type Loc, type Locale } from './content.js';
import type { ImageInfo } from './images.js';

export type RouteKey = 'home' | 'projects' | 'about' | 'skills' | 'experience' | 'education' | 'articles' | 'contact';

export interface PageRef {
  key: RouteKey | '404';
  slug?: string;
}

export interface Ctx {
  c: Content;
  locale: Locale;
  other: Locale;
  d: Dict;
  opts: BuildOptions;
  images: Map<string, ImageInfo>;
  assets: { css: string; js: string; lightbox: string };
  t: (key: string) => string;
  L: <T = string>(v: Loc<T> | undefined | null) => T | undefined;
  S: (v: Loc<string> | undefined | null) => string;
  url: (key: RouteKey, slug?: string, locale?: Locale) => string;
  asset: (p: string) => string;
  abs: (p: string) => string;
  fmtMonth: (ym: string, style?: 'short' | 'long') => string;
  fmtDate: (ymd: string) => string;
}

const MONTHS = {
  pt: {
    short: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    long: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  },
  en: {
    short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    long: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};

export function makeCtx(
  c: Content,
  locale: Locale,
  opts: BuildOptions,
  images: Map<string, ImageInfo>,
  assets: Ctx['assets'],
): Ctx {
  const d = c.dict[locale];
  const base = opts.basePath;

  const url: Ctx['url'] = (key, slug, l = locale) => {
    const route = c.dict[l].routes[key] ?? '';
    const parts = [l === 'pt' ? '' : l, route, slug].filter(Boolean);
    return `${base}/${parts.join('/')}${parts.length ? '/' : ''}`;
  };

  const fmtMonth: Ctx['fmtMonth'] = (ym, style = 'short') => {
    const m = /^(\d{4})-(\d{2})/.exec(ym || '');
    if (!m) return ym || '';
    const name = MONTHS[locale][style][Number(m[2]) - 1];
    if (style === 'long') return locale === 'pt' ? `${name} de ${m[1]}` : `${name} ${m[1]}`;
    return `${name} ${m[1]}`;
  };

  const fmtDate: Ctx['fmtDate'] = (ymd) => {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(ymd || '');
    if (!m) return ymd || '';
    if (!m[3]) return fmtMonth(ymd, 'long');
    const month = MONTHS[locale].long[Number(m[2]) - 1];
    const day = Number(m[3]);
    return locale === 'pt' ? `${day} de ${month} de ${m[1]}` : `${month} ${day}, ${m[1]}`;
  };

  return {
    c,
    locale,
    other: LOCALES.find((l) => l !== locale)!,
    d,
    opts,
    images,
    assets,
    t: (key) => d.ui[key] ?? key,
    L: (v) => loc(v, locale),
    S: (v) => locStr(v, locale),
    url,
    asset: (p) => `${base}/${p.replace(/^\/+/, '')}`,
    abs: (p) => (opts.siteUrl ? opts.siteUrl + p : p),
    fmtMonth,
    fmtDate,
  };
}
