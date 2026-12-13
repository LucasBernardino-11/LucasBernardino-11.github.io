import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const ROOT = path.resolve(here, '..', '..');
export const CONTENT = path.join(ROOT, 'content');
export const PUBLIC = path.join(ROOT, 'public');
export const SRC = path.join(ROOT, 'src');
export const DIST = path.join(ROOT, process.env.OUT_DIR || 'dist');
export const CACHE = path.join(ROOT, '.cache');

export interface BuildOptions {
  /** Inclui rascunhos (pré-visualização local). Nunca usar no deploy. */
  drafts: boolean;
  /** Modo desenvolvimento: injeta live reload. */
  dev: boolean;
  /** URL absoluta do site (canonical, sitemap, Open Graph). */
  siteUrl: string;
  /** Prefixo de caminho, ex.: "/portfolio" no GitHub Pages sem domínio próprio. */
  basePath: string;
}

export function normalizeBase(b: string): string {
  if (!b || b === '/') return '';
  return '/' + b.replace(/^\/+|\/+$/g, '');
}

export function normalizeSiteUrl(u: string): string {
  return (u || '').trim().replace(/\/+$/, '');
}
