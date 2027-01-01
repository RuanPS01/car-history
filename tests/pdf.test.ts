import { PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { buildPdf, type PdfInput } from '../src/services/pdfReport';
import { StoreError } from '../src/services/store';
import type { FileRef } from '../src/types';
import { record, vehicle } from './helpers';

const JPEG = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCAAIAAYDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDVooopAf/Z',
  ),
  (c) => c.charCodeAt(0),
);

const photo = (id: string): FileRef => ({ id, name: `${id}.jpg`, mimeType: 'image/jpeg', size: JPEG.length });
const pdf = (id: string): FileRef => ({ id, name: `${id}.pdf`, mimeType: 'application/pdf', size: 1 });

async function sourcePdf(pages: number, passwords?: { userPassword: string; ownerPassword: string }): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]);
  if (passwords) doc.encrypt(passwords);
  return new Blob([(await doc.save()) as BlobPart]);
}

function input(patch: Partial<PdfInput>): PdfInput {
  return {
    plate: 'ABC1C34',
    vehicle: vehicle({ makeModel: 'VW Gol' }),
    km: null,
    records: [],
    filter: '',
    today: '2026-12-31',
    options: { files: true, values: true, ids: true },
    getFile: async () => new Blob([JPEG]),
    ...patch,
  };
}

const open = async (blob: Blob) => PDFDocument.load(await blob.arrayBuffer());

describe('exportação em PDF', () => {
  it('junta as fotos e as páginas dos PDFs guardados, no tamanho original', async () => {
    const source = await sourcePdf(2);
    const result = await buildPdf(
      input({
        records: [record({ files: [photo('a'), pdf('b')] }), record({ files: [photo('c')] })],
        getFile: async (f) => (f.mimeType === 'application/pdf' ? source : new Blob([JPEG])),
      }),
    );
    // Relatório, foto, duas páginas do PDF e a outra foto.
    expect(result.pages).toBe(5);
    expect(result.skipped).toEqual([]);
    const doc = await open(result.blob);
    expect(doc.getPage(2).getSize()).toEqual({ width: 300, height: 400 });
    // Um link por arquivo, da primeira página para o documento.
    expect(doc.getPage(0).node.Annots()?.size()).toBe(3);
  });

  it('sem os arquivos, não busca nenhum', async () => {
    const getFile = vi.fn();
    const result = await buildPdf(
      input({ records: [record({ files: [photo('a')] })], options: { files: false, values: false, ids: false }, getFile }),
    );
    expect(getFile).not.toHaveBeenCalled();
    expect(result.pages).toBe(1);
  });

  it('arquivo que não abre fica de fora e é listado; o resto sai', async () => {
    const result = await buildPdf(
      input({
        records: [record({ title: 'CRLV', date: '2026-03-01', files: [pdf('ruim'), photo('boa')] })],
        getFile: async (f) => (f.id === 'ruim' ? new Blob(['isto não é um PDF']) : new Blob([JPEG])),
      }),
    );
    expect(result.skipped).toEqual(['ruim.pdf (CRLV, 01/03/2026)']);
    expect(result.pages).toBe(2);
  });

  it('PDF só com restrição de edição entra; o que pede senha para abrir, não', async () => {
    const restricted = await sourcePdf(1, { userPassword: '', ownerPassword: 'dono' });
    const locked = await sourcePdf(1, { userPassword: 'segredo', ownerPassword: 'dono' });
    const result = await buildPdf(
      input({
        records: [record({ title: 'Apólice', date: '2026-03-01', files: [pdf('restrito'), pdf('fechado')] })],
        getFile: async (f) => (f.id === 'restrito' ? restricted : locked),
      }),
    );
    expect(result.pages).toBe(2);
    expect(result.skipped).toEqual(['fechado.pdf (Apólice, 01/03/2026)']);
  });

  it('sem rede, para em vez de entregar um PDF incompleto', async () => {
    const failing = buildPdf(
      input({
        records: [record({ files: [photo('a')] })],
        getFile: async () => {
          throw new StoreError('network');
        },
      }),
    );
    await expect(failing).rejects.toMatchObject({ code: 'network' });
  });

  it('aguenta texto fora do alfabeto latino, palavra gigante e muitas páginas', async () => {
    const records = Array.from({ length: 80 }, (_, i) =>
      record({
        title: `Revisão ${i} \u{1F697} 車`,
        notes: `${'x'.repeat(400)}\nsegunda linha`,
        amount: 12345,
        km: 1000 * i,
      }),
    );
    const result = await buildPdf(input({ records }));
    expect(result.pages).toBeGreaterThan(8);
  });

  it('cancelar interrompe', async () => {
    const controller = new AbortController();
    const running = buildPdf(
      input({
        records: [record({ files: [photo('a'), photo('b')] })],
        signal: controller.signal,
        getFile: async () => {
          controller.abort();
          return new Blob([JPEG]);
        },
      }),
    );
    await expect(running).rejects.toThrow();
  });
});
