# Guia de conteúdo

Tudo o que aparece no site vem de `content/` e `public/`. Depois de editar, rode `npm run dev` (ou `npm run dev:drafts` para ver rascunhos): a página recarrega sozinha.

---

## 1. Adicionar um projeto (case técnico)

```powershell
npm run new:project -- monitoramento-idrac
```

Isso cria `content/projects/monitoramento-idrac/` a partir do modelo, como **rascunho**. O nome da pasta vira a URL: `/projetos/monitoramento-idrac/` e `/en/projects/monitoramento-idrac/`.

### `project.json`

```json
{
  "status": "draft",                 // "draft" (não publica) | "published"
  "featured": true,                  // aparece na página inicial
  "order": 1,                        // ordem (menor primeiro)
  "category": "observabilidade",     // chave de content/data/categories.json
  "date": "2025-08",                 // AAAA-MM ou AAAA-MM-DD; vazio = oculto
  "title":       { "pt": "...", "en": "..." },
  "description": { "pt": "...", "en": "..." },
  "seo": { "title": { "pt": "", "en": "" }, "description": { "pt": "", "en": "" } },
  "technologies": ["Zabbix", "Grafana", "SNMP"],
  "cover": {
    "file": "images/cover.png",
    "fit": "cover",                  // "contain" se a capa não puder ser cortada na listagem
    "alt": { "pt": "...", "en": "..." },
    "caption": { "pt": "...", "en": "..." }
  },
  "gallery": [
    { "file": "images/hosts.png", "caption": { "pt": "...", "en": "..." }, "alt": { "pt": "...", "en": "..." } }
  ],
  "github": "https://github.com/...",
  "links": [ { "label": { "pt": "Template no GitHub", "en": "Template on GitHub" }, "url": "https://..." } ],
  "documentation": [ { "label": { "pt": "Runbook (PDF)", "en": "Runbook (PDF)" }, "file": "runbook.pdf" } ]
}
```

(Os comentários `//` acima são só explicação; JSON não aceita comentários.)

- Qualquer texto pode ser `{ "pt": "...", "en": "..." }` ou uma string única. Se o inglês estiver vazio, o português é usado.
- Arquivos de `documentation`/`links` com `"file"` ficam em `content/projects/<slug>/files/`.
- `seo.title` e `seo.description` são opcionais. Sem eles, o site usa `title` e `description`.

### `content.pt.md` e `content.en.md`

Cada `## Título` vira uma seção e um item do índice lateral. Use as seções que fizerem sentido e **apague as que não se aplicam**: elas simplesmente não aparecem.

Sugestão de estrutura: Contexto · Problema ou necessidade · Objetivos · Solução implementada · Arquitetura técnica · Detalhes da implementação · Desafios técnicos · Resultados obtidos · Aprendizados.

Recursos disponíveis no Markdown:

````md
![Texto alternativo](images/diagrama.png "Legenda opcional")   ← abre na galeria com zoom

```bash
zabbix_get -s HOST -k system.cpu.load
```

```mermaid
flowchart LR
  A[Agente] --> B[Servidor]
```

| Coluna | Coluna |
| --- | --- |
````

### Publicar

Troque `"status": "draft"` por `"status": "published"` e rode `npm run build && npm run check`.

---

## 2. Adicionar screenshots

1. **Anonimize antes** de copiar para o projeto. Recorte ou cubra, *no próprio arquivo*, IPs, hostnames, nomes de clientes, IDs de circuito, usuários e qualquer dado estratégico. Desfoque via CSS **não** protege nada, porque o arquivo original continua acessível.
2. Guarde os originais confidenciais **fora do repositório** ou em uma pasta `_privado/` (já ignorada pelo `.gitignore`).
3. Salve a versão anonimizada em `content/projects/<slug>/images/` (PNG, JPG, JPEG ou WebP). Prefira PNG para dashboards, porque o texto fica mais nítido.
4. Exporte na maior resolução possível (ex.: 2560 px de largura). O site gera versões leves para as listagens e mantém o original para o zoom.
5. Referencie em `cover`, em `gallery` ou no Markdown.

O build remove metadados (EXIF/GPS) das imagens publicadas e avisa se encontrar IPs privados, possíveis hostnames internos (`.local`, `.lan`, `.corp`...) ou credenciais nos textos.

---

## 3. Certificações (LPIC-1 e futuras)

Edite `content/data/education.json`. Quando for aprovado no exame 102:

```json
"status": "earned",
"statusLabel": { "pt": "Certificado", "en": "Certified" },
"steps": [
  { "code": "101", ..., "status": "passed", "statusLabel": { "pt": "Aprovado", "en": "Passed" }, "date": "2025-03-10" },
  { "code": "102", ..., "status": "passed", "statusLabel": { "pt": "Aprovado", "en": "Passed" }, "date": "2026-02-20" }
],
"description": { "pt": "Certificação LPIC-1 obtida após aprovação nos exames 101 e 102.", "en": "LPIC-1 certification earned after passing exams 101 and 102." },
"earnedDate": "2026-02-20",
"verificationUrl": "https://<link de validação fornecido pelo LPI>",
"credentialId": "LPI000000000",
"certificateImage": "images/certifications/lpic-1.png",
"proofUrl": "files/lpic-1.pdf"
```

Campos vazios ficam ocultos. Imagens e PDFs vão em `public/images/certifications/` e `public/files/`.

Também atualize os textos que citam o status em `content/data/profile.json` (`about.full`, `about.facts`) e no hero (`hero.facts`).

Para uma nova certificação, adicione outro objeto em `certifications` com a mesma estrutura (`steps` pode ter só uma etapa). Novos cursos vão em `courses`.

---

## 4. Currículo em PDF

1. Gere uma versão **adequada à divulgação pública**: sem endereço completo, documentos ou telefone pessoal, se preferir.
2. Salve em `public/files/`, ex.: `public/files/curriculo-lucas-bernardino.pdf` (e uma versão em inglês, se tiver).
3. Em `content/site.json`:
   ```json
   "resume": { "pt": "files/curriculo-lucas-bernardino.pdf", "en": "files/resume-lucas-bernardino.pdf" }
   ```
   Os botões "Baixar currículo" aparecem automaticamente no hero e no contato.

## 5. Fotografia

Salve em `public/images/profile/` (retrato 4:5, ex.: 1200×1500, JPG ou WebP) e defina `"photo": "images/profile/lucas.jpg"` em `site.json`. O hero passa a ter duas colunas.

## 6. Artigos

Crie `content/articles/<slug>/` com `article.json` (veja `_modelo`) e `content.pt.md`/`content.en.md`. A seção "Engenharia de infraestrutura na prática" e o item "Artigos" do menu só aparecem quando há pelo menos um artigo publicado. O tempo de leitura é calculado automaticamente.

A pasta `exemplo-estrutura-de-artigo` é um rascunho de demonstração dos recursos de formatação. Pode apagá-la.

## 7. Experiências, competências e textos

| Arquivo | Conteúdo |
| --- | --- |
| `content/data/experience.json` | Empresas e cargos. Quando souber a data de início na Vonex, preencha `"start": "AAAA-MM"`. |
| `content/data/skills.json` | Áreas, tecnologias e competências. `featured: true` dá mais destaque. |
| `content/data/profile.json` | Hero, Sobre, títulos das seções e SEO. |
| `content/data/categories.json` | Categorias e logotipos da faixa de tecnologias. |
| `content/i18n/*.json` | Rótulos da interface e rotas de cada idioma. |

## 8. Projetos publicados

Os cases atuais (`proxsentinel`, `failover-ip-sla-ansible`, `tacacs-ad-integration`, `ansible-raid-monitor`, `zabbix-5g-api-monitor` e `ansible-usuarios-ssh`) foram escritos a partir do código e dos READMEs dos repositórios. Os diagramas foram gerados sem IPs nem nomes reais. As telas do ProxSentinel vêm do modo demonstração.

`ProxSentinel` e `Failover-Ansible` são repositórios privados, por isso esses cases não têm botão do GitHub. Se tornar algum deles público, preencha o campo `"github"` no `project.json` correspondente.
