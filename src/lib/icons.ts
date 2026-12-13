import { techIcons, uiIcons } from './icon-data.js';
import { attrs } from './html.js';

/** Ícone de interface (Lucide). */
export function icon(name: string, size = 18, extra = ''): string {
  const i = uiIcons[name];
  if (!i) throw new Error(`Ícone não encontrado: ${name}`);
  return `<svg class="icon ${extra}"${attrs({ width: size, height: size, viewBox: i.viewBox })} fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${i.body}</svg>`;
}

/** Logotipo de tecnologia, monocromático (usa currentColor). */
export function techIcon(name: string, size = 24, extra = ''): string {
  const i = techIcons[name];
  if (!i) return '';
  return `<svg class="tech-icon ${extra}"${attrs({ width: size, height: size, viewBox: i.viewBox })} fill="currentColor" aria-hidden="true" focusable="false">${i.body}</svg>`;
}

export const hasTechIcon = (name?: string): boolean => !!name && !!techIcons[name];
