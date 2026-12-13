import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { CACHE, DIST } from './config.js';

const require = createRequire(import.meta.url);

/* sharp é opcional: sem ele, as imagens são copiadas sem variantes otimizadas. */
let sharp: any = null;
try {
  sharp = require('sharp');
  sharp.cache(false);
} catch {
  sharp = null;
}
export const hasSharp = (): boolean => !!sharp;

export const SUPPORTED = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const WIDTHS = [640, 1024, 1600];

export interface ImageInfo {
  /** URL do arquivo original (alta resolução, sem metadados) */
  src: string;
  width: number;
  height: number;
  /** URL da variante padrão para listagens */
  display: string;
  srcset: string;
  /** URL da imagem Open Graph (1200×630), quando gerada */
  og?: string;
}

/* ------------------------------------------------ leitura de dimensões (fallback) */
function readSize(file: string): { width: number; height: number } {
  const b = fs.readFileSync(file);
  // PNG
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  // WebP
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  // JPEG
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
  }
  return { width: 1600, height: 900 };
}

function hashFile(file: string): string {
  const st = fs.statSync(file);
  return crypto.createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}|v2`).digest('hex').slice(0, 12);
}

/** Produz (com cache) um arquivo derivado e o copia para o destino. */
async function cached(key: string, dest: string, make: (out: string) => Promise<void>): Promise<void> {
  const cacheFile = path.join(CACHE, 'images', key);
  if (!fs.existsSync(cacheFile)) {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    await make(cacheFile);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(cacheFile, dest);
}

/**
 * Processa uma imagem de conteúdo:
 *  - original re-codificado sem metadados (EXIF/GPS), mesma resolução;
 *  - variantes WebP responsivas para listagens;
 *  - opcionalmente uma imagem Open Graph 1200×630.
 */
export async function processImage(
  srcFile: string,
  urlDir: string,
  base: string,
  opts: { og?: boolean } = {},
): Promise<ImageInfo> {
  const ext = path.extname(srcFile).toLowerCase();
  if (!SUPPORTED.has(ext)) throw new Error(`Formato não suportado: ${srcFile} (use PNG, JPG, JPEG ou WebP)`);
  const name = path.basename(srcFile, path.extname(srcFile));
  const outDir = path.join(DIST, urlDir);
  const urlOf = (f: string) => `${base}/${urlDir}/${f}`.replace(/\/+/g, '/');
  const h = hashFile(srcFile);

  if (!sharp) {
    const { width, height } = readSize(srcFile);
    fs.mkdirSync(outDir, { recursive: true });
    fs.copyFileSync(srcFile, path.join(outDir, name + ext));
    const src = urlOf(name + ext);
    return { src, width, height, display: src, srcset: '', og: opts.og ? src : undefined };
  }

  const meta = await sharp(srcFile).metadata();
  const width: number = meta.width;
  const height: number = meta.height;

  // Original, sem metadados
  const origName = name + ext;
  await cached(`${h}-orig${ext}`, path.join(outDir, origName), async (out) => {
    const img = sharp(srcFile).rotate();
    if (ext === '.png') await img.png({ compressionLevel: 7 }).toFile(out);
    else if (ext === '.webp') await img.webp({ quality: 92 }).toFile(out);
    else await img.jpeg({ quality: 92, mozjpeg: true }).toFile(out);
  });

  // Variantes responsivas
  const widths = WIDTHS.filter((w) => w < width);
  if (!widths.length || width <= 1600) widths.push(Math.min(width, 1600));
  const uniq = [...new Set(widths)].sort((a, b) => a - b);
  const variants: string[] = [];
  for (const w of uniq) {
    const f = `${name}-${w}.webp`;
    await cached(`${h}-${w}.webp`, path.join(outDir, f), async (out) => {
      await sharp(srcFile).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 82 }).toFile(out);
    });
    variants.push(`${urlOf(f)} ${w}w`);
  }
  const displayW = uniq.includes(1024) ? 1024 : uniq[uniq.length - 1];

  let og: string | undefined;
  if (opts.og) {
    const f = `${name}-og.jpg`;
    await cached(`${h}-og.jpg`, path.join(outDir, f), async (out) => {
      await sharp(srcFile)
        .rotate()
        .resize(1200, 630, { fit: 'cover', position: 'top' })
        .jpeg({ quality: 85, mozjpeg: true })
        .toFile(out);
    });
    og = urlOf(f);
  }

  return { src: urlOf(origName), width, height, display: urlOf(`${name}-${displayW}.webp`), srcset: variants.join(', '), og };
}
