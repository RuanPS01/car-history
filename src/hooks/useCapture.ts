/**
 * Páginas fotografadas, leitura pela IA e registros esperando revisão. Mora no
 * App, e não na tela de adicionar, para a leitura seguir enquanto o usuário
 * olha outra coisa e para o botão voltar não jogar fora o que já foi lido.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { aiErrorMessage } from '../services/aiProviders';
import { readDocuments } from '../services/aiReader';
import { manualDraft } from '../services/records';
import { randomId } from '../utils/crypto';
import { FileError, MAX_PAGES, preparePage } from '../utils/files';
import { go } from './useRoute';
import type { AiConfig, PageFile, RecordDraft } from '../types';

export interface Capture {
  pages: PageFile[];
  reading: boolean;
  /** Falha da leitura; as páginas continuam na bandeja. */
  error: string;
  /** Arquivos que não entraram, com o motivo. */
  rejected: string[];
  drafts: RecordDraft[];
  addFiles: (files: File[]) => Promise<void>;
  removePage: (id: string) => void;
  read: () => Promise<void>;
  startManual: () => void;
  updateDraft: (id: string, patch: Partial<RecordDraft>) => void;
  /** Tira o rascunho da fila, salvo ou descartado. */
  finishDraft: (id: string) => void;
}

export function useCapture(ai: AiConfig, today: string, flash: (m: string) => void): Capture {
  const [pages, setPages] = useState<PageFile[]>([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [rejected, setRejected] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<RecordDraft[]>([]);

  // Fechar a aba perderia fotos que podem não existir em outro lugar.
  const unsaved = pages.length > 0 || drafts.length > 0;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  /** Quantas páginas há agora, para `addFiles` contar as vagas depois de esperar os arquivos. */
  const count = useRef(0);
  count.current = pages.length;

  const addFiles = useCallback(async (files: File[]) => {
    setError('');
    const problems: string[] = [];
    const ready: PageFile[] = [];
    for (const file of files) {
      try {
        ready.push(await preparePage(file));
      } catch (err) {
        problems.push(`${file.name}: ${err instanceof FileError ? err.message : 'não foi possível abrir o arquivo.'}`);
      }
    }
    const room = MAX_PAGES - count.current;
    setPages((current) => [...current, ...ready.slice(0, room)]);
    if (ready.length > room) {
      ready.slice(room).forEach((p) => URL.revokeObjectURL(p.url));
      problems.push(`Cabem ${MAX_PAGES} páginas por vez. Leia estas e depois mande as outras.`);
    }
    setRejected(problems);
  }, []);

  function removePage(id: string) {
    setPages((current) => {
      const page = current.find((p) => p.id === id);
      if (page) URL.revokeObjectURL(page.url);
      return current.filter((p) => p.id !== id);
    });
  }

  function queue(next: RecordDraft[]) {
    setDrafts((current) => [...current, ...next]);
    setPages([]);
  }

  async function read() {
    setReading(true);
    setError('');
    setRejected([]);
    try {
      const result = await readDocuments(ai, pages, today);
      if (result.documents.length === 0) {
        setError('Não deu para ler nenhuma página. Tente uma foto mais nítida, com o papel inteiro e boa luz.');
        return;
      }
      queue(
        result.documents.map((d) => ({
          id: randomId(),
          fields: d.fields,
          pages: d.pages.map((i) => pages[i]),
          doubts: d.doubts,
          vehicle: d.vehicle,
          plate: d.plate,
          source: 'ai',
          model: result.model,
        })),
      );
      // Página ilegível volta para a bandeja: o usuário refaz a foto ou preenche à mão.
      if (result.unreadable.length > 0) {
        setPages(result.unreadable.map((i) => pages[i]));
        setError(
          result.unreadable.length === 1 ? 'Uma página ficou de fora.' : `${result.unreadable.length} páginas ficaram de fora.`,
        );
      }
      if (location.hash.startsWith('#/adicionar')) go('revisar');
      else flash('Leitura pronta. Revise em Adicionar.');
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setReading(false);
    }
  }

  function startManual() {
    setError('');
    queue([manualDraft(today, pages)]);
    go('revisar');
  }

  function updateDraft(id: string, patch: Partial<RecordDraft>) {
    setDrafts((current) => current.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function finishDraft(id: string) {
    const rest = drafts.filter((d) => d.id !== id);
    // Uma foto pode ter dois documentos, e aí a mesma página está em dois rascunhos.
    const inUse = new Set(rest.flatMap((d) => d.pages.map((p) => p.id)));
    drafts
      .find((d) => d.id === id)
      ?.pages.filter((p) => !inUse.has(p.id))
      .forEach((p) => URL.revokeObjectURL(p.url));
    setDrafts((current) => current.filter((d) => d.id !== id));
  }

  return {
    pages,
    reading,
    error,
    rejected,
    drafts,
    addFiles,
    removePage,
    read,
    startManual,
    updateDraft,
    finishDraft,
  };
}
