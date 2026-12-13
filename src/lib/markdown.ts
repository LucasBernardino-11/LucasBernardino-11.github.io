import { Marked, type Tokens } from 'marked';
import { attrs, esc, slugify } from './html.js';
import type { ImageInfo } from './images.js';

export interface RenderedMarkdown {
  html: string;
  toc: Array<{ id: string; text: string }>;
  hasMermaid: boolean;
  words: number;
}

/** Remove comentários HTML (instruções dos modelos) antes de renderizar. */
export const stripComments = (md: string): string => md.replace(/<!--[\s\S]*?-->/g, '');

/** Lista os caminhos relativos de imagens referenciadas no Markdown. */
export function findLocalImages(md: string): string[] {
  const out = new Set<string>();
  const re = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stripComments(md)))) {
    const href = m[1];
    if (!/^(?:[a-z]+:)?\/\//i.test(href) && !href.startsWith('/') && !href.startsWith('data:')) out.add(href);
  }
  return [...out];
}

export function renderMarkdown(
  md: string,
  opts: {
    resolveImage: (href: string) => ImageInfo | undefined;
    gallery: string;
    imageLabel: string;
    copyLabel: string;
    newTabLabel: string;
  },
): RenderedMarkdown {
  const toc: RenderedMarkdown['toc'] = [];
  const used = new Set<string>();
  let hasMermaid = false;

  const marked = new Marked({
    gfm: true,
    renderer: {
      heading(this: any, { tokens, depth, text }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        let id = slugify(text.replace(/<[^>]+>/g, '')) || 'secao';
        while (used.has(id)) id += '-2';
        used.add(id);
        if (depth === 2) toc.push({ id, text: inner.replace(/<[^>]+>/g, '') });
        const lvl = Math.min(Math.max(depth, 2), 4);
        return `<h${lvl} id="${id}"><a class="heading-anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${lvl}>\n`;
      },
      code({ text, lang }: Tokens.Code) {
        const language = (lang || '').trim().split(/\s+/)[0];
        if (language === 'mermaid') {
          hasMermaid = true;
          return `<figure class="md-diagram"><pre class="mermaid">${esc(text)}</pre></figure>\n`;
        }
        const label = language ? `<span class="code-lang">${esc(language)}</span>` : '';
        return `<div class="code-block">${label}<button type="button" class="code-copy" data-copy-code>${esc(opts.copyLabel)}</button><pre${attrs({ class: language ? `language-${language}` : '' })}><code>${esc(text)}</code></pre></div>\n`;
      },
      image({ href, title, text }: Tokens.Image) {
        const info = opts.resolveImage(href);
        const caption = title || '';
        if (!info) {
          return `<img${attrs({ src: href, alt: text, loading: 'lazy', decoding: 'async' })}>`;
        }
        const img = `<img${attrs({
          src: info.display,
          srcset: info.srcset,
          sizes: '(min-width: 1100px) 760px, 92vw',
          width: info.width,
          height: info.height,
          alt: text,
          loading: 'lazy',
          decoding: 'async',
        })}>`;
        return `<figure class="md-figure"><a class="zoomable"${attrs({
          href: info.src,
          'data-lightbox': opts.gallery,
          'data-caption': caption || text,
          'data-width': info.width,
          'data-height': info.height,
          'aria-label': `${opts.imageLabel}: ${text}`,
        })}>${img}</a>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
      },
      link(this: any, { href, title, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        const external = /^https?:\/\//i.test(href);
        return `<a${attrs({ href, title: title || '', target: external ? '_blank' : '', rel: external ? 'noopener noreferrer' : '' })}>${inner}${external ? `<span class="sr-only"> (${esc(opts.newTabLabel)})</span>` : ''}</a>`;
      },
      table(this: any, token: Tokens.Table) {
        const head = token.header.map((c) => `<th${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</th>`).join('');
        const rows = token.rows
          .map((r) => `<tr>${r.map((c) => `<td${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`)
          .join('');
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });

  const src = stripComments(md);
  const html = marked.parse(src, { async: false }) as string;
  // Parágrafos contendo apenas uma figura não devem ficar dentro de <p>
  const clean = html.replace(/<p>\s*(<figure[\s\S]*?<\/figure>)\s*<\/p>/g, '$1');
  const words = src.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  return { html: clean, toc, hasMermaid, words };
}
