import fs from 'node:fs';
import path from 'node:path';
import { CONTENT } from './config.js';

export type Locale = 'pt' | 'en';
export const LOCALES: Locale[] = ['pt', 'en'];

/** Valor que pode ser traduzido ({ pt, en }) ou igual nos dois idiomas. */
export type Loc<T = string> = T | { pt: T; en?: T };

export function loc<T>(v: Loc<T> | undefined | null, locale: Locale): T | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'object' && !Array.isArray(v) && 'pt' in (v as object)) {
    const o = v as { pt: T; en?: T };
    const val = o[locale];
    const empty = val === undefined || val === null || (typeof val === 'string' && val.trim() === '');
    return empty ? o.pt : val;
  }
  return v as T;
}

export const locStr = (v: Loc<string> | undefined | null, locale: Locale): string => loc(v, locale) ?? '';

/* ---------------------------------------------------------------- tipos */

export interface SiteConfig {
  siteUrl: string;
  basePath: string;
  person: {
    fullName: string;
    displayName: string;
    initials: string;
    email: string;
    location: Loc;
    careerStart: string;
    photo: string;
    photoAlt: Loc;
  };
  social: { linkedin: string; github: string };
  resume: { pt: string; en: string };
  analytics?: { cloudflareToken?: string };
}

export interface Dict {
  htmlLang: string;
  ogLocale: string;
  label: string;
  short: string;
  routes: Record<string, string>;
  nav: Record<string, string>;
  ui: Record<string, string>;
}

export interface ImageRef {
  file: string;
  alt?: Loc;
  caption?: Loc;
  fit?: 'cover' | 'contain';
}

export interface LinkRef {
  label: Loc;
  url?: string;
  file?: string;
}

export interface Project {
  slug: string;
  dir: string;
  status: 'draft' | 'published';
  featured: boolean;
  order: number;
  category: string;
  date: string;
  title: Loc;
  description: Loc;
  seo?: { title?: Loc; description?: Loc };
  technologies: string[];
  cover?: ImageRef;
  gallery: ImageRef[];
  github: string;
  links: LinkRef[];
  documentation: LinkRef[];
  body: Partial<Record<Locale, string>>;
}

export interface Article {
  slug: string;
  dir: string;
  status: 'draft' | 'published';
  date: string;
  category: string;
  title: Loc;
  description: Loc;
  cover?: ImageRef;
  tags: string[];
  body: Partial<Record<Locale, string>>;
}

export interface Content {
  site: SiteConfig;
  dict: Record<Locale, Dict>;
  profile: any;
  experience: any;
  skills: any;
  education: any;
  categories: any;
  topology: any;
  projects: Project[];
  articles: Article[];
}

/* ------------------------------------------------------------- leitura */

function readJSON<T = any>(file: string): T {
  const raw = fs.readFileSync(file, 'utf8');
  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    throw new Error(`JSON inválido em ${path.relative(process.cwd(), file)}: ${(err as Error).message}`);
  }
}

function readOptional(file: string): string | undefined {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;
}

function listEntries(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort();
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function loadProjects(warnings: string[]): Project[] {
  const base = path.join(CONTENT, 'projects');
  return listEntries(base).flatMap((slug) => {
    const dir = path.join(base, slug);
    const metaFile = path.join(dir, 'project.json');
    if (!fs.existsSync(metaFile)) {
      warnings.push(`projects/${slug}: project.json ausente — ignorado.`);
      return [];
    }
    if (!SLUG_RE.test(slug)) warnings.push(`projects/${slug}: use apenas letras minúsculas, números e hífens no nome da pasta.`);
    const m = readJSON(metaFile);
    const p: Project = {
      slug,
      dir,
      status: m.status === 'published' ? 'published' : 'draft',
      featured: !!m.featured,
      order: Number.isFinite(m.order) ? m.order : 100,
      category: m.category || 'infraestrutura',
      date: m.date || '',
      title: m.title,
      description: m.description,
      seo: m.seo,
      technologies: m.technologies || [],
      cover: m.cover?.file ? m.cover : undefined,
      gallery: (m.gallery || []).filter((g: ImageRef) => g?.file),
      github: m.github || '',
      links: (m.links || []).filter((l: LinkRef) => l?.url || l?.file),
      documentation: (m.documentation || []).filter((l: LinkRef) => l?.url || l?.file),
      body: {
        pt: readOptional(path.join(dir, 'content.pt.md')),
        en: readOptional(path.join(dir, 'content.en.md')),
      },
    };
    if (!p.title) warnings.push(`projects/${slug}: campo "title" obrigatório.`);
    if (p.status === 'published' && !p.cover) warnings.push(`projects/${slug}: projeto publicado sem imagem de capa.`);
    if (p.status === 'published' && !p.body.en) warnings.push(`projects/${slug}: sem content.en.md — a versão em inglês usará o texto em português.`);
    return [p];
  });
}

function loadArticles(warnings: string[]): Article[] {
  const base = path.join(CONTENT, 'articles');
  return listEntries(base).flatMap((slug) => {
    const dir = path.join(base, slug);
    const metaFile = path.join(dir, 'article.json');
    if (!fs.existsSync(metaFile)) {
      warnings.push(`articles/${slug}: article.json ausente — ignorado.`);
      return [];
    }
    const m = readJSON(metaFile);
    const a: Article = {
      slug,
      dir,
      status: m.status === 'published' ? 'published' : 'draft',
      date: m.date || '',
      category: m.category || 'linux',
      title: m.title,
      description: m.description,
      cover: m.cover?.file ? m.cover : undefined,
      tags: m.tags || [],
      body: {
        pt: readOptional(path.join(dir, 'content.pt.md')),
        en: readOptional(path.join(dir, 'content.en.md')),
      },
    };
    if (!a.body.pt) warnings.push(`articles/${slug}: content.pt.md ausente.`);
    return [a];
  });
}

export function loadContent(opts: { drafts: boolean }, warnings: string[]): Content {
  const data = (f: string) => readJSON(path.join(CONTENT, 'data', f));
  const byOrder = (a: Project, b: Project) => a.order - b.order || (b.date || '').localeCompare(a.date || '');
  const visible = <T extends { status: string }>(x: T) => opts.drafts || x.status === 'published';

  return {
    site: readJSON(path.join(CONTENT, 'site.json')),
    dict: { pt: readJSON(path.join(CONTENT, 'i18n', 'pt.json')), en: readJSON(path.join(CONTENT, 'i18n', 'en.json')) },
    profile: data('profile.json'),
    experience: data('experience.json'),
    skills: data('skills.json'),
    education: data('education.json'),
    categories: data('categories.json'),
    topology: data('topology.json'),
    projects: loadProjects(warnings).filter(visible).sort(byOrder),
    articles: loadArticles(warnings)
      .filter(visible)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
  };
}
