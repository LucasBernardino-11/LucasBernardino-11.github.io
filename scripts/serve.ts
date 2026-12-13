/** Servidor estático simples para pré-visualizar dist/ (sem dependências). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DIST } from '../src/lib/config.js';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.pdf': 'application/pdf', '.woff2': 'font/woff2',
};

export function createServer(onRequest?: (req: http.IncomingMessage, res: http.ServerResponse) => boolean) {
  const base = (process.env.BASE_PATH || '').replace(/\/+$/, '');
  return http.createServer((req, res) => {
    if (onRequest?.(req, res)) return;
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (base && p.startsWith(base)) p = p.slice(base.length) || '/';
    let file = path.join(DIST, p);
    if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!p.endsWith('/')) { res.writeHead(301, { Location: (base + p) + '/' }).end(); return; }
      file = path.join(file, 'index.html');
    }
    if (!fs.existsSync(file)) {
      const nf = path.join(DIST, p.startsWith('/en/') ? 'en' : '', '404.html');
      res.writeHead(404, { 'Content-Type': TYPES['.html'] });
      fs.createReadStream(fs.existsSync(nf) ? nf : path.join(DIST, '404.html')).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}

const isMain = process.argv[1] && /serve\.[tj]s$/.test(process.argv[1]);
if (isMain) {
  const port = Number(process.env.PORT || 4321);
  createServer().listen(port, () => console.log(`Pré-visualização: http://localhost:${port}${process.env.BASE_PATH || ''}/`));
}
