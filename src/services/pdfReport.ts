/**
 * Histórico em PDF, montado no aparelho: capa com a placa e os dados do carro,
 * gastos por ano, cada registro e, no fim, as fotos e os documentos guardados.
 * Este módulo traz a biblioteca de PDF junto: importe só com `import()`.
 */
import { PDFDocument, PDFName, StandardFonts, rgb, type PDFFont, type PDFPage } from '@cantoo/pdf-lib';
import { StoreError } from './store';
import { DUE_LABEL, KIND_LABEL, PLACE_LABEL, VEHICLE_LABEL, dueText, totalsByYear } from './records';
import { formatDay } from '../utils/dates';
import { formatBRL, formatKm } from '../utils/money';
import type { KmReading } from '../utils/odometer';
import type { FileRef, Vehicle, VehicleFields, VehicleRecord } from '../types';

export interface PdfOptions {
  /** Preços dos registros e o total por ano. */
  values: boolean;
  /** Fotos e PDFs guardados, no fim do arquivo. */
  files: boolean;
  /** Renavam, chassi e motor. */
  ids: boolean;
}

export interface PdfInput {
  plate: string;
  vehicle: Vehicle | null;
  km: KmReading | null;
  /** Já filtrados, na ordem em que saem. */
  records: VehicleRecord[];
  /** O recorte em palavras (`describeFilter`); vazio no histórico completo. */
  filter: string;
  today: string;
  options: PdfOptions;
  getFile: (ref: FileRef) => Promise<Blob>;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export interface PdfResult {
  blob: Blob;
  pages: number;
  /** Arquivos que não entraram (PDF com senha, imagem corrompida). */
  skipped: string[];
}

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 48;
const RIGHT = A4[0] - MARGIN;
const BOTTOM = 60;
/** Coluna da data e do marco de quilometragem. */
const RAIL = 86;

const INK = rgb(0.06, 0.08, 0.11);
const INK_2 = rgb(0.29, 0.33, 0.39);
const LINE = rgb(0.83, 0.85, 0.88);
const BLUE = rgb(0, 0.2, 0.627);
const GREEN = rgb(0, 0.41, 0.243);
const WHITE = rgb(1, 1, 1);

const ID_FIELDS: (keyof VehicleFields)[] = ['renavam', 'chassis', 'engine'];

/**
 * As fontes padrão do PDF só têm o alfabeto latino. O que ficar de fora (emoji
 * em uma observação, por exemplo) sai como "?" em vez de derrubar o arquivo.
 */
function printable(text: string, font: PDFFont): string {
  const known = new Set(font.getCharacterSet());
  return Array.from(text.replace(/[\u00a0\u202f\t]/g, ' '))
    .map((ch) => (known.has(ch.codePointAt(0) as number) ? ch : '?'))
    .join('');
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    for (let word of printable(paragraph, font).split(' ')) {
      if (line && font.widthOfTextAtSize(`${line} ${word}`, size) > width) {
        lines.push(line);
        line = '';
      }
      // Palavra maior que a coluna (um chassi, um link): quebra no meio.
      while (font.widthOfTextAtSize(word, size) > width) {
        let cut = word.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > width) cut -= 1;
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
  }
  return lines;
}

/** Folha com cursor: escreve de cima para baixo e abre página nova quando acaba. */
class Sheet {
  page: PDFPage;
  y = 0;
  readonly pages: PDFPage[] = [];

  constructor(
    readonly doc: PDFDocument,
    readonly regular: PDFFont,
    readonly bold: PDFFont,
  ) {
    this.page = this.newPage();
  }

  newPage(): PDFPage {
    this.page = this.doc.addPage(A4);
    this.pages.push(this.page);
    this.y = A4[1] - MARGIN;
    return this.page;
  }

  room(height: number): void {
    if (this.y - height < BOTTOM) this.newPage();
  }

  text(
    text: string,
    o: { x?: number; width?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; gap?: number } = {},
  ): void {
    const { x = MARGIN, size = 10, color = INK, gap = 0 } = o;
    const font = o.bold ? this.bold : this.regular;
    for (const line of wrap(text, font, size, o.width ?? RIGHT - x)) {
      this.room(size * 1.4);
      this.y -= size * 1.4;
      this.page.drawText(line, { x, y: this.y + size * 0.3, size, font, color });
    }
    this.y -= gap;
  }

  /** Texto à esquerda e valor alinhado à direita, na mesma linha. */
  row(left: string, right: string, o: { x?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}): void {
    const { x = MARGIN, size = 10, color = INK } = o;
    const font = o.bold ? this.bold : this.regular;
    const value = printable(right, font);
    const valueWidth = right ? font.widthOfTextAtSize(value, size) + 12 : 0;
    const lines = wrap(left, font, size, RIGHT - x - valueWidth);
    this.room(size * 1.4);
    if (right) {
      this.page.drawText(value, { x: RIGHT - valueWidth + 12, y: this.y - size * 1.1, size, font, color });
    }
    this.text(lines.join('\n'), { x, size, bold: o.bold, color, width: RIGHT - x });
  }

  rule(gap = 10): void {
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: RIGHT, y: this.y }, thickness: 0.6, color: LINE });
    this.y -= gap;
  }
}

function drawPlate(s: Sheet, plate: string): void {
  const [w, h, band] = [150, 50, 13];
  const x = RIGHT - w;
  const y = s.y - h;
  s.page.drawRectangle({ x, y, width: w, height: h, color: WHITE, borderColor: INK, borderWidth: 1.2 });
  s.page.drawRectangle({ x, y: y + h - band, width: w, height: band, color: BLUE });
  const center = (text: string, size: number, dy: number, color: ReturnType<typeof rgb>) =>
    s.page.drawText(text, { x: x + (w - s.bold.widthOfTextAtSize(text, size)) / 2, y: y + dy, size, font: s.bold, color });
  center('BRASIL', 7, h - band + 4, WHITE);
  center(plate, 27, 9, INK);
}

function drawHeader(s: Sheet, input: PdfInput): void {
  const { vehicle, km, options, records } = input;
  const top = s.y;
  drawPlate(s, input.plate);
  const width = RIGHT - MARGIN - 170;
  s.text(vehicle?.makeModel || 'Histórico do veículo', { size: 18, bold: true, width });
  s.text(input.filter ? `Histórico parcial: ${input.filter}` : 'Histórico completo', { size: 10, color: INK_2, width });
  s.text(`Gerado em ${formatDay(input.today)}`, { size: 10, color: INK_2, width });
  s.y = Math.min(s.y, top - 50) - 16;
  s.rule(6);

  const facts: [string, string][] = [];
  if (km) facts.push(['Quilometragem', `${formatKm(km.km)} km em ${formatDay(km.date)}`]);
  for (const [key, label] of Object.entries(VEHICLE_LABEL) as [keyof VehicleFields, string][]) {
    if (key === 'makeModel' || !vehicle?.[key] || (!options.ids && ID_FIELDS.includes(key))) continue;
    facts.push([label, vehicle[key]]);
  }
  for (const [label, value] of facts) {
    s.room(14);
    const y = s.y;
    s.text(label, { color: INK_2 });
    s.y = y;
    s.text(value, { x: MARGIN + 130 });
  }
  if (facts.length > 0) s.y -= 12;

  if (options.values && records.some((r) => r.amount)) {
    s.room(60);
    s.text('Gastos por ano', { size: 13, bold: true, gap: 2 });
    let total = 0;
    for (const y of totalsByYear(records)) {
      total += y.total;
      s.row(`${y.year}, ${y.count} ${y.count === 1 ? 'registro' : 'registros'}`, formatBRL(y.total));
    }
    s.row('Total', formatBRL(total), { bold: true });
    s.y -= 12;
  }
}

/** Lugar do texto onde entra o número da página do anexo, conhecido só no fim. */
interface FileSpot {
  fileId: string;
  name: string;
  page: PDFPage;
  x: number;
  y: number;
}

function drawRecord(s: Sheet, r: VehicleRecord, options: PdfOptions, spots: FileSpot[]): void {
  const x = MARGIN + RAIL;
  // Título, data e km nunca ficam sozinhos no pé da página.
  s.room(64);
  s.rule(8);
  const top = s.y;
  s.page.drawText(formatDay(r.date), { x: MARGIN, y: top - 12, size: 10.5, font: s.bold, color: INK });
  if (r.km !== null) {
    const label = `km ${formatKm(r.km)}`;
    const w = s.bold.widthOfTextAtSize(label, 9) + 10;
    s.page.drawRectangle({ x: MARGIN, y: top - 32, width: w, height: 15, color: GREEN });
    s.page.drawText(label, { x: MARGIN + 5, y: top - 27.5, size: 9, font: s.bold, color: WHITE });
  }
  const startPage = s.page;

  s.row(r.title, options.values && r.amount !== null ? formatBRL(r.amount) : '', { x, size: 11.5, bold: true });
  s.text(KIND_LABEL[r.kind], { x, size: 9, color: INK_2, gap: 2 });
  if (r.place) s.text(`${PLACE_LABEL[r.kind]}: ${r.place}`, { x });
  if (r.docNumber) s.text(`Número: ${r.docNumber}`, { x });
  const due = dueText(r);
  if (due) s.text(`${DUE_LABEL[r.kind]}: ${due}${r.dueDone ? ' (resolvido)' : ''}`, { x });
  for (const e of r.extras) s.text(`${e.label}: ${e.value}`, { x });
  if (r.items.length > 0) {
    s.y -= 4;
    for (const i of r.items) {
      const quantity = i.quantity !== null && i.quantity !== 1 ? `${String(i.quantity).replace('.', ',')} x ` : '';
      s.row(`${quantity}${i.description}`, options.values && i.amount !== null ? formatBRL(i.amount) : '', {
        x: x + 8,
        size: 9.5,
        color: INK_2,
      });
    }
  }
  if (r.notes) {
    s.y -= 4;
    s.text(r.notes, { x });
  }
  if (options.files) {
    for (const f of r.files) {
      s.room(14);
      s.y -= 14;
      spots.push({ fileId: f.id, name: f.name, page: s.page, x, y: s.y + 3 });
    }
  } else if (r.files.length > 0) {
    s.text(r.files.length === 1 ? '1 documento guardado no app' : `${r.files.length} documentos guardados no app`, {
      x,
      size: 9,
      color: INK_2,
    });
  }
  if (s.page === startPage) s.y = Math.min(s.y, top - 34);
  s.y -= 10;
}

/** Foto em uma página própria, com a legenda no alto. */
async function addImagePage(s: Sheet, blob: Blob, caption: string): Promise<PDFPage> {
  // Toda foto guardada é JPEG: `preparePage` converte na entrada.
  const image = await s.doc.embedJpg(await blob.arrayBuffer());
  // A página só nasce depois de a imagem abrir, para um arquivo ruim não deixar folha em branco.
  const page = s.newPage();
  s.text(caption, { size: 9, color: INK_2, gap: 6 });
  const { width, height } = image.scaleToFit(RIGHT - MARGIN, s.y - BOTTOM);
  page.drawImage(image, { x: (A4[0] - width) / 2, y: s.y - height, width, height });
  return page;
}

/** Páginas do PDF original, sem redesenhar nada: um CRLV-e precisa continuar conferível. */
async function addPdfPages(doc: PDFDocument, blob: Blob): Promise<PDFPage> {
  // Documento de órgão público e de seguradora costuma vir com restrição de
  // edição: abre sem senha, mas é cifrado. A senha vazia é a que o leitor de
  // PDF usa nesses casos; sem ela todos eles ficariam de fora.
  const source = await PDFDocument.load(await blob.arrayBuffer(), { password: '', updateMetadata: false });
  const pages = await doc.copyPages(source, source.getPageIndices());
  pages.forEach((p) => doc.addPage(p));
  return pages[0];
}

function linkTo(doc: PDFDocument, from: PDFPage, target: PDFPage, rect: [number, number, number, number]): void {
  const annotation = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: rect,
    Border: [0, 0, 0],
    Dest: [target.ref, PDFName.of('Fit')],
  });
  from.node.addAnnot(doc.context.register(annotation));
}

export async function buildPdf(input: PdfInput): Promise<PdfResult> {
  const { records, options, plate, signal } = input;
  const doc = await PDFDocument.create();
  doc.setTitle(`Histórico ${plate}`);
  doc.setCreator('Car History');
  doc.setProducer('Car History');
  doc.setLanguage('pt-BR');
  const s = new Sheet(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
  const spots: FileSpot[] = [];

  drawHeader(s, input);
  s.room(80);
  s.text(records.length === 1 ? '1 registro' : `${records.length} registros`, { size: 13, bold: true, gap: 6 });
  for (const r of records) drawRecord(s, r, options, spots);

  const skipped: string[] = [];
  const targets = new Map<string, PDFPage>();
  const files = options.files ? records.flatMap((r) => r.files.map((f) => ({ r, f }))) : [];
  for (const [i, { r, f }] of files.entries()) {
    signal?.throwIfAborted();
    input.onProgress?.(i, files.length);
    try {
      const blob = await input.getFile(f);
      const page =
        f.mimeType === 'application/pdf'
          ? await addPdfPages(doc, blob)
          : await addImagePage(s, blob, `${formatDay(r.date)}, ${r.title}`);
      targets.set(f.id, page);
    } catch (err) {
      // Sem rede o arquivo existe, só não veio agora: melhor parar e avisar do
      // que entregar como completo um PDF faltando documento.
      if (err instanceof StoreError && err.code === 'network') throw err;
      skipped.push(`${f.name} (${r.title}, ${formatDay(r.date)})`);
    }
  }
  signal?.throwIfAborted();
  input.onProgress?.(files.length, files.length);

  const all = doc.getPages();
  for (const spot of spots) {
    const target = targets.get(spot.fileId);
    const label = target
      ? `Documento na página ${all.indexOf(target) + 1}`
      : `Não foi possível incluir o arquivo ${printable(spot.name, s.regular).slice(0, 50)}`;
    spot.page.drawText(label, { x: spot.x, y: spot.y, size: 9.5, font: s.regular, color: target ? BLUE : INK_2 });
    if (target) {
      const w = s.regular.widthOfTextAtSize(label, 9.5);
      linkTo(doc, spot.page, target, [spot.x, spot.y - 3, spot.x + w, spot.y + 10]);
    }
  }
  // Rodapé só nas páginas nossas; as copiadas de um PDF ficam intactas.
  for (const page of s.pages) {
    const label = `Placa ${plate}, página ${all.indexOf(page) + 1} de ${all.length}`;
    page.drawText(label, { x: MARGIN, y: 32, size: 8, font: s.regular, color: INK_2 });
  }

  const bytes = await doc.save();
  return { blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), pages: all.length, skipped };
}
