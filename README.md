# Portfólio — Lucas Bernardino

🌐 **https://lucasbernardino-11.github.io**

Portfólio profissional de **Lucas Bernardino**, Senior IT Infrastructure Analyst. Site estático, bilíngue (PT-BR / EN), orientado a conteúdo, com páginas individuais de cases técnicos, galeria com zoom e SEO completo.

- **Saída:** HTML/CSS/JS estático em `dist/`, sem backend. Roda em GitHub Pages, Cloudflare Pages ou Vercel, com domínio próprio.
- **Conteúdo:** arquivos JSON e Markdown em `content/`. Para atualizar o site, não é preciso mexer nos componentes.
- **Dependências:** `marked` (Markdown), `sharp` (opcional, otimiza imagens), `tsx` e `typescript` (só para desenvolvimento).

> Guia detalhado de conteúdo (projetos, screenshots, certificações, currículo): **[docs/CONTEUDO.md](docs/CONTEUDO.md)**

---

## Por que não Astro?

O briefing indicava Astro como preferência. Este projeto foi criado num ambiente sem acesso ao registro npm, onde Astro e Tailwind não puderam ser instalados. Para entregar algo **realmente compilado e testado** (build, links, galeria, idiomas e responsividade), a escolha foi um gerador estático próprio, enxuto (cerca de 2.700 linhas de TypeScript e JavaScript, sem framework), que segue a mesma arquitetura de um projeto Astro orientado a conteúdo:

| Astro | Este projeto |
| --- | --- |
| Content collections | `content/projects/*`, `content/articles/*` (JSON + Markdown) |
| Componentes `.astro` | Funções TypeScript em `src/templates/` que retornam HTML |
| Rotas `[lang]/[slug]` | `src/build.ts` gera `/projetos/<slug>/` e `/en/projects/<slug>/` |
| Ilhas de JS | `src/client/main.js` e `src/client/lightbox.js` (JS puro, sem framework) |
| Tailwind | CSS próprio com design tokens (`src/styles/main.css`) |

O conteúdo (`content/`) e as imagens são independentes do gerador. Se no futuro você quiser migrar para Astro ou plugar um CMS (Decap, TinaCMS, Keystatic), dá para reaproveitar os JSON/Markdown sem mudanças.

---

## Instalação

Requisitos: **Node.js 20 ou superior** (recomendado 22).

```powershell
# Windows (PowerShell): use a unidade D:
cd D:\PortfolioLucas
npm install
```

## Execução local

```powershell
npm run dev          # http://localhost:4321 — recarrega ao salvar
npm run dev:drafts   # idem, incluindo rascunhos (com aviso no topo)
```

## Build e verificação

```powershell
npm run build          # build de produção em dist/ (somente conteúdo publicado)
npm run check          # verifica tipos + links, âncoras, imagens, alt, <h1>, rascunhos vazados
npm run preview        # serve dist/ em http://localhost:4321
npm run build:preview  # build COM rascunhos — apenas para revisão, nunca publique
```

O build lista avisos úteis: campos de configuração vazios, imagens ausentes e uma **verificação de privacidade** que aponta IPs privados, possíveis hostnames internos e credenciais no texto.

## Configuração inicial (`content/site.json`)

| Campo | O que é |
| --- | --- |
| `siteUrl` | Domínio final, ex.: `https://lucasbernardino.com.br`. Necessário para sitemap, canonical e Open Graph absoluto (pré-visualização no LinkedIn). |
| `basePath` | Só para GitHub Pages sem domínio próprio, ex.: `/portfolio`. |
| `person.photo` | Caminho da foto em `public/`, ex.: `images/profile/lucas.jpg`. Vazio = layout sem foto. |
| `social.linkedin` / `social.github` | URLs completas. Vazio = links ocultos. |
| `resume.pt` / `resume.en` | Caminho do PDF em `public/`, ex.: `files/curriculo-lucas-bernardino.pdf`. Vazio = botões ocultos. |
| `analytics.cloudflareToken` | Opcional: Cloudflare Web Analytics (sem cookies). |

`SITE_URL` e `BASE_PATH` também podem ser passados como variáveis de ambiente no deploy.

---

## Publicação

### Cloudflare Pages (recomendado)
1. Suba o repositório no GitHub e, no Cloudflare, vá em **Workers & Pages → Create → Pages → Connect to Git**.
2. Build command: `npm run build` · Output directory: `dist`.
3. Variável de ambiente: `SITE_URL=https://seudominio.com.br` (e `NODE_VERSION=22`).
4. Em **Custom domains**, adicione seu domínio. O arquivo `public/_headers` já define o cache e cabeçalhos de segurança.

### Vercel
Importe o repositório. O `vercel.json` já define o build e a pasta `dist`. Adicione `SITE_URL` em **Settings → Environment Variables** e o domínio em **Domains**.

### GitHub Pages
1. Em **Settings → Pages**, escolha **Source: GitHub Actions**.
2. Em **Settings → Secrets and variables → Actions → Variables**, crie `SITE_URL` (ex.: `https://usuario.github.io`) e, se o site ficar em `usuario.github.io/portfolio`, `BASE_PATH=/portfolio`.
3. Cada push na `main` publica via `.github/workflows/deploy-github-pages.yml`.
4. Com domínio próprio: configure em **Settings → Pages → Custom domain**, crie `public/CNAME` com o domínio e deixe `BASE_PATH` vazio.

---

## Estrutura

```
content/
  site.json                 Configuração: domínio, foto, redes, currículo
  i18n/pt.json, en.json     Textos de interface e rotas por idioma
  data/
    profile.json            Hero, Sobre, títulos das seções, SEO
    experience.json         Experiências (linha do tempo)
    skills.json             Áreas de competência
    education.json          Formação, LPIC-1, cursos
    categories.json         Categorias e faixa de tecnologias
  projects/
    _modelo/                Modelo (ignorado pelo build)
    <slug>/project.json     Metadados do case
    <slug>/content.pt.md    Texto do case (PT)
    <slug>/content.en.md    Texto do case (EN)
    <slug>/images/          Screenshots ANONIMIZADOS
    <slug>/files/           Documentação complementar (PDF etc.)
  articles/                 Mesma estrutura, com article.json
public/                     Copiado como está: favicon, OG, foto, currículo
src/
  build.ts                  Gerador
  lib/                      Conteúdo, i18n, imagens, Markdown, ícones
  templates/                Layout, seções e páginas
  client/                   JS do navegador (interações e galeria)
  styles/main.css           Identidade visual (claro/escuro)
scripts/                    dev, preview, check, new:project
tools/                      Geração de favicon/OG e placeholders (requer sharp)
```

## Recursos implementados

- PT-BR como padrão em `/` e EN completo em `/en/`, com seletor PT / EN que abre a mesma página no outro idioma. A preferência fica salva e quem escolheu EN volta direto para `/en/`.
- Tema claro padrão e tema escuro opcional, com preferência salva e sem "piscar" ao carregar.
- Cases em `/projetos/<slug>/` com índice lateral, galeria, compartilhamento no LinkedIn, botão de copiar link, Open Graph próprio (1200×630 gerado da capa) e projetos relacionados. Seções sem conteúdo somem automaticamente.
- Galeria: tela cheia, zoom por roda, botões, duplo clique e pinça, arraste, setas, `Esc`, `+`/`-`/`0`/`F`, swipe no celular, legendas, foco preso no modal, botão "abrir original" e pré-carregamento das imagens vizinhas.
- Imagens: originais preservados em alta resolução (sem metadados EXIF/GPS) para o zoom, e variantes WebP responsivas (640/1024/1600) nas listagens. Dashboards nunca são cortados na página do case.
- Rascunhos (`"status": "draft"`) não geram páginas, imagens nem entradas no sitemap do build de produção. O `npm run check` falha se algum vazar.
- SEO: títulos e descrições por página e idioma, canonical, `hreflang`, Open Graph/Twitter, JSON-LD (Person, WebSite, TechArticle, BreadcrumbList), `sitemap.xml` com alternates, `robots.txt`, favicon e manifest.
- Acessibilidade: link "pular para o conteúdo", navegação por teclado, `aria-current`, textos alternativos, contraste AA e respeito a `prefers-reduced-motion`.
- Contato sem formulário simulado: e-mail com botão de copiar, LinkedIn, GitHub e currículo. Para um formulário real, use um serviço como Formspree ou Cloudflare Turnstile + Worker, com validação e proteção anti-spam.

## Observações

- **Fontes:** Manrope (títulos) e Inter (texto) vêm do Google Fonts com carregamento não bloqueante e fallbacks com métricas ajustadas. Para hospedar as fontes localmente, coloque os `.woff2` em `public/fonts/` e troque o `<link>` em `src/templates/layout.ts` por `@font-face` no CSS.
- **Logotipos:** monocromáticos, extraídos de Simple Icons (CC0) e Font Awesome (AWS, CC BY 4.0). O Zabbix, que não tem ícone nessas bibliotecas, usa uma marca tipográfica simples. As marcas pertencem aos respectivos titulares e aparecem apenas para indicar as tecnologias usadas.
- **Diagramas Mermaid** em artigos e cases são carregados sob demanda (jsDelivr), só nas páginas que os usam.
