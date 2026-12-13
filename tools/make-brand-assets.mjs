// Gera favicon, ícones e a imagem Open Graph padrão em public/.
// Uso: node tools/make-brand-assets.mjs   (requer sharp)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
const NAVY = '#172033', BLUE = '#2563EB', BG = '#FAFAFA', INK = '#111827', MUTED = '#64748B', BORDER = '#E2E8F0';
const font = `font-family="Inter Display, Inter, 'Segoe UI', Arial, sans-serif"`;

const mark = (size, r = 0.22) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
<rect width="64" height="64" rx="${64 * r}" fill="${NAVY}"/>
<text x="31" y="42.5" text-anchor="middle" ${font} font-size="27" font-weight="700" letter-spacing="-1.2" fill="#FFFFFF">LB</text>
<circle cx="49" cy="41" r="3.2" fill="${BLUE}"/>
</svg>`;

fs.writeFileSync('public/favicon.svg', mark(64));
await sharp(Buffer.from(mark(32))).png().toFile('public/favicon-32.png');
await sharp(Buffer.from(mark(180, 0))).resize(180, 180).png().toFile('public/apple-touch-icon.png');
await sharp(Buffer.from(mark(192))).resize(192, 192).png().toFile('public/icon-192.png');
await sharp(Buffer.from(mark(512))).resize(512, 512).png().toFile('public/icon-512.png');

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${BG}"/>
<rect x="0" y="0" width="1200" height="630" fill="none" stroke="${BORDER}" stroke-width="2"/>
<line x1="80" y1="118" x2="124" y2="118" stroke="${BLUE}" stroke-width="3"/>
<text x="140" y="125" ${font} font-size="21" font-weight="600" letter-spacing="4" fill="${MUTED}">SENIOR IT INFRASTRUCTURE ANALYST</text>
<text x="74" y="300" ${font} font-size="132" font-weight="700" letter-spacing="-6" fill="${INK}">Lucas Bernardino<tspan fill="${BLUE}">.</tspan></text>
<text x="80" y="378" ${font} font-size="38" font-weight="500" letter-spacing="-0.8" fill="${NAVY}">Infraestrutura que conecta, monitora e transforma.</text>
<line x1="80" y1="470" x2="1120" y2="470" stroke="${BORDER}" stroke-width="2"/>
<text x="80" y="530" ${font} font-size="24" font-weight="500" letter-spacing="0.5" fill="${MUTED}">Linux  /  Observability  /  Networking  /  Virtualization  /  Cloud  /  Automation</text>
</svg>`;
await sharp(Buffer.from(og)).png().toFile('public/og-default.png');
console.log('ok');
