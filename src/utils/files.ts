/**
 * Fotos e PDFs preparados no navegador: a foto do celular tem de 3 a 8 MB e
 * vira um JPEG de poucas centenas de KB, que é o arquivo guardado, mostrado e
 * enviado para a IA. O PDF segue como veio.
 */
import { bytesToBase64, randomId } from './crypto';
import type { PageFile } from '../types';

/** Páginas em uma leitura: mais que isso a resposta da IA fica longa e lenta. */
export const MAX_PAGES = 12;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
/** Uma foto de celular passa longe disso; o teto barra o arquivo errado. */
const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
/**
 * A foto reduzida cabe em um documento do Firestore (teto de 1 MiB), que é
 * onde ela é guardada: assim cada página é uma leitura só.
 */
const TARGET_IMAGE_BYTES = 880_000;
/** Lado maior em pixels: deixa legível a letra miúda de uma nota fiscal A4. */
const MAX_SIDE = 2000;
const THUMB_SIDE = 160;

export const ACCEPTED_FILES = 'image/*,application/pdf';

/** Falha de leitura de um arquivo, com mensagem pronta para a tela. */
export class FileError extends Error {}

export function isPdf(file: { mimeType?: string; type?: string; name: string }): boolean {
  return (file.mimeType ?? file.type) === 'application/pdf' || /\.pdf$/i.test(file.name);
}

async function toBitmap(source: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    throw new FileError('o navegador não abre este formato. Envie em JPG, PNG ou PDF.');
  }
}

function draw(bitmap: ImageBitmap, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new FileError('o navegador não conseguiu preparar a imagem.');
  // Fundo branco: o transparente de um PNG viraria preto no JPEG e apagaria o
  // texto escuro de um print.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new FileError('o navegador não conseguiu preparar a imagem.'))),
      'image/jpeg',
      quality,
    );
  });
}

async function shrinkImage(source: Blob): Promise<Blob> {
  const bitmap = await toBitmap(source);
  try {
    // Primeiro cai a qualidade, depois o tamanho: texto pequeno sofre menos
    // com compressão do que com menos pixels.
    for (const [side, quality] of [
      [MAX_SIDE, 0.82],
      [MAX_SIDE, 0.7],
      [1600, 0.7],
      [1300, 0.6],
    ]) {
      const blob = await toJpeg(draw(bitmap, side), quality);
      if (blob.size <= TARGET_IMAGE_BYTES) return blob;
    }
    throw new FileError('a imagem continua grande demais depois de reduzida.');
  } finally {
    bitmap.close();
  }
}

/** Prepara um arquivo escolhido, fotografado ou compartilhado para a bandeja. */
export async function preparePage(file: File): Promise<PageFile> {
  let blob: Blob;
  let mimeType: string;
  let name = file.name || 'documento';
  if (isPdf(file)) {
    if (file.size > MAX_PDF_BYTES) throw new FileError('o PDF passa de 10 MB.');
    blob = new Blob([await file.arrayBuffer()], { type: 'application/pdf' });
    mimeType = 'application/pdf';
  } else {
    if (file.type && !file.type.startsWith('image/')) throw new FileError('só entram fotos e PDF.');
    if (file.size > MAX_IMAGE_BYTES) throw new FileError('a imagem passa de 40 MB.');
    blob = await shrinkImage(file);
    mimeType = 'image/jpeg';
    // O conteúdo agora é JPEG, então o nome acompanha: IMG_1.HEIC vira IMG_1.jpg.
    name = `${name.replace(/\.\w{2,5}$/, '')}.jpg`;
  }
  return { id: randomId(), name, mimeType, blob, url: URL.createObjectURL(blob) };
}

/** Miniatura em data URL (4 a 8 KB), que vai dentro do próprio registro. PDF não tem. */
export async function makeCover(page: { blob: Blob; mimeType: string } | undefined): Promise<string> {
  if (!page || !page.mimeType.startsWith('image/')) return '';
  try {
    const bitmap = await toBitmap(page.blob);
    const url = draw(bitmap, THUMB_SIDE).toDataURL('image/jpeg', 0.6);
    bitmap.close();
    return url;
  } catch {
    // Sem miniatura o registro continua valendo.
    return '';
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

export function formatSize(bytes: number): string {
  return bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`;
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // O Safari ainda lê o endereço depois do clique; revogar na hora cancela o download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
