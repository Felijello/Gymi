import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { config } from './config.js';
import { write } from './db.js';

export const uploadLimit = 8 * 1024 * 1024;
const pixels = 20_000_000;
const directory = join(config.dataDir, 'photos');
export const widths = [640, 1440] as const;
export type Width = typeof widths[number];
export const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
export function photoPath(id: string, width: Width) {
  if (!idPattern.test(id)) throw new Error('Ungültige Bild-ID');
  return join(directory, `${id}-${width}.webp`);
}
export function photoAvailable(id: string | null) {
  return id !== null && widths.every(width => existsSync(photoPath(id, width)));
}

export class InvalidPhoto extends Error {}
export class UploadSessionEnded extends Error {}

function rasterFormat(data: Buffer) {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
}


let processing = 0;
sharp.cache({ memory: 32, files: 0, items: 32 });
sharp.concurrency(2);

export async function savePhoto(data: Buffer, label: string, authorized = () => true) {
  if (processing >= 2) throw new InvalidPhoto('Gerade werden Fotos verarbeitet. Versuch es gleich noch einmal.');
  processing++;
  const id = randomUUID();
  const files: string[] = [];
  try {
    let variants: Buffer[];
    try {
      const format = rasterFormat(data);
      if (!format) throw new Error('Dateiformat');
      const raster = sharp(data, { limitInputPixels: pixels, failOn: 'warning' });
      const metadata = await raster.metadata();
      if (metadata.format !== format ||
          (metadata.pages ?? 1) !== 1 || !metadata.width || !metadata.height ||
          metadata.width * metadata.height > pixels) {
        throw new Error('Dateiformat oder Auflösung');
      }
      variants = [];
      for (const width of widths) {
        variants.push(await raster.clone().rotate().resize({
          width, height: width, fit: 'inside', withoutEnlargement: true,
        }).flatten({ background: '#ffffff' }).webp({ quality: 81 }).toBuffer());
      }
    } catch {
      throw new InvalidPhoto('Wähle ein lesbares JPEG, PNG oder WebP mit höchstens 20 Megapixeln.');
    }
    await mkdir(directory, { recursive: true, mode: 0o700 });
    for (const [index, width] of widths.entries()) {
      const path = photoPath(id, width);
      files.push(path);
      await writeFile(path, variants[index], { flag: 'wx', mode: 0o600, flush: true });
    }
    if (!authorized()) throw new UploadSessionEnded();
    write('INSERT INTO photos VALUES (?, ?, ?)', id, label, Date.now());
    return id;
  } catch (error) {
    await Promise.all(files.map(path => rm(path, { force: true })));
    throw error;
  } finally {
    processing--;
  }
}
