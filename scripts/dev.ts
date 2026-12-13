/**
 * Servidor de desenvolvimento: gera o site, observa alterações em content/, src/ e public/
 * e recarrega o navegador automaticamente.
 *   npm run dev          → somente conteúdo publicado
 *   npm run dev:drafts   → inclui rascunhos
 */
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';
import { build } from '../src/build.js';
import { ROOT } from '../src/lib/config.js';
import { createServer } from './serve.js';

const drafts = process.argv.includes('--drafts');
const clients = new Set<http.ServerResponse>();
let timer: NodeJS.Timeout | undefined;
let building = false;

async function rebuild(reason = '') {
  if (building) return;
  building = true;
  try {
    const { warnings, pages, ms } = await build({ drafts, dev: true });
    console.log(`✔ ${pages} páginas em ${ms} ms ${reason}`);
    warnings.filter((w) => !w.startsWith('site.json')).forEach((w) => console.log('  ⚠ ' + w));
    clients.forEach((c) => c.write('data: reload\n\n'));
  } catch (e) {
    console.error('✖', (e as Error).message);
  } finally {
    building = false;
  }
}

await rebuild();
const port = Number(process.env.PORT || 4321);
createServer((req, res) => {
  if (req.url === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return true;
  }
  return false;
}).listen(port, () => console.log(`\n→ http://localhost:${port}/ ${drafts ? '(com rascunhos)' : ''}\n`));

for (const dir of ['content', 'src', 'public']) {
  fs.watch(path.join(ROOT, dir), { recursive: true }, (_e, file) => {
    clearTimeout(timer);
    timer = setTimeout(() => rebuild(`(${dir}/${file ?? ''})`), 150);
  });
}
