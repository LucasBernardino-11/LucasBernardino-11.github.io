// Gera imagens placeholder neutras (sem métricas fictícias) para projetos-modelo.
// Uso: node tools/make-placeholder.mjs <saida.png> <largura> <altura> "<rótulo>" [dark|light]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let sharp; try { sharp = require('sharp'); } catch { console.error('sharp não instalado'); process.exit(1); }
const [out, w = '1920', h = '1080', label = 'Screenshot', theme = 'dark'] = process.argv.slice(2);
const W = +w, H = +h, dark = theme === 'dark';
const bg = dark ? '#0F1623' : '#EEF1F5', panel = dark ? '#161F2E' : '#FFFFFF', line = dark ? '#223047' : '#DCE2EA', txt = dark ? '#7C8CA6' : '#64748B', acc = dark ? '#3B6FD8' : '#93B4F5';
const pad = Math.round(W * 0.025), gap = Math.round(W * 0.012);
const cols = 3, pw = (W - pad * 2 - gap * (cols - 1)) / cols, top = pad + H * 0.07;
let panels = '';
for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
  const x = pad + c * (pw + gap), ph = (H - top - pad - gap) / 2, y = top + r * (ph + gap);
  panels += `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="${W*0.006}" fill="${panel}" stroke="${line}"/>`;
  panels += `<rect x="${x + pw*0.06}" y="${y + ph*0.1}" width="${pw*0.35}" height="${H*0.012}" rx="3" fill="${line}"/>`;
  const pts = Array.from({ length: 9 }, (_, i) => `${x + pw*0.06 + i * pw*0.11},${y + ph*0.75 - Math.abs(Math.sin((i+r*3+c)*1.3)) * ph*0.35}`).join(' ');
  panels += `<polyline points="${pts}" fill="none" stroke="${acc}" stroke-opacity="0.45" stroke-width="${Math.max(2, W*0.0016)}"/>`;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="100%" height="100%" fill="${bg}"/>
<rect x="${pad}" y="${pad}" width="${W*0.22}" height="${H*0.022}" rx="4" fill="${line}"/>
${panels}
<rect x="${W/2 - W*0.27}" y="${H/2 - H*0.075}" width="${W*0.54}" height="${H*0.15}" rx="${W*0.008}" fill="${bg}" fill-opacity="0.92" stroke="${line}"/>
<text x="50%" y="${H/2 - H*0.008}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${W*0.017}" font-weight="600" fill="${dark ? '#C7D2E3' : '#334155'}">${label}</text>
<text x="50%" y="${H/2 + H*0.04}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${W*0.0105}" letter-spacing="2" fill="${txt}">PLACEHOLDER · SUBSTITUIR POR IMAGEM REAL ANONIMIZADA</text>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log('ok', out);
