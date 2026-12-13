/**
 * Cria um novo projeto a partir do modelo content/projects/_modelo.
 * Uso: npm run new:project -- nome-do-projeto
 */
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT } from '../src/lib/config.js';

const slug = (process.argv[2] || '').trim();
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error('Informe um slug válido (letras minúsculas, números e hífens). Ex.: npm run new:project -- monitoramento-idrac');
  process.exit(1);
}
const src = path.join(CONTENT, 'projects', '_modelo');
const dest = path.join(CONTENT, 'projects', slug);
if (fs.existsSync(dest)) {
  console.error(`Já existe: content/projects/${slug}`);
  process.exit(1);
}
fs.cpSync(src, dest, { recursive: true });
fs.mkdirSync(path.join(dest, 'images'), { recursive: true });
console.log(`✔ Criado content/projects/${slug}/ (status: draft)
  1. Coloque as imagens anonimizadas em content/projects/${slug}/images/ (capa: cover.png)
  2. Edite project.json, content.pt.md e content.en.md
  3. Visualize com: npm run dev:drafts
  4. Para publicar, altere "status" para "published"`);
