import { useRef } from 'react';
import { Camera, FileText, FileUp, PencilLine, ScanText, X } from 'lucide-react';
import { useApp } from '../app-context';
import { go } from '../hooks/useRoute';
import { ACCEPTED_FILES, MAX_PAGES } from '../utils/files';
import type { Capture } from '../hooks/useCapture';
import { Notice, Spinner } from './shared';

export function AddScreen({ capture }: { capture: Capture }) {
  const { aiReady } = useApp();
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { pages, reading, drafts } = capture;
  const full = pages.length >= MAX_PAGES;

  function take(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    // Sem limpar, escolher o mesmo arquivo de novo não dispara o evento.
    input.value = '';
    if (files.length > 0) void capture.addFiles(files);
  }

  return (
    <>
      <header className="screen-head">
        <h1>Adicionar</h1>
      </header>

      {drafts.length > 0 && !reading && (
        <Notice tone="warn">
          {drafts.length === 1 ? 'Há um registro esperando' : `Há ${drafts.length} registros esperando`} a sua revisão.{' '}
          <a href="#/revisar">Revisar agora</a>
        </Notice>
      )}

      {/* `capture` abre a câmera direto; no computador o campo vira o seletor de arquivo. */}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-testid="camera"
        onChange={(e) => take(e.currentTarget)}
      />
      <input
        ref={picker}
        type="file"
        accept={ACCEPTED_FILES}
        multiple
        hidden
        data-testid="arquivos"
        onChange={(e) => take(e.currentTarget)}
      />

      {reading ? (
        <section className="reading">
          <PageStrip capture={capture} locked />
          <Spinner label={pages.length === 1 ? 'Lendo a página…' : `Lendo as ${pages.length} páginas…`} />
          <p className="muted">Costuma levar menos de um minuto. Você pode usar o resto do app enquanto isso.</p>
        </section>
      ) : pages.length === 0 ? (
        <div className="capture">
          <button type="button" className="capture-main" onClick={() => camera.current?.click()}>
            <Camera size={40} strokeWidth={1.6} aria-hidden />
            <strong>Fotografar documento</strong>
            <span>Nota da oficina, CRLV, multa, IPVA, seguro, etiqueta de óleo</span>
          </button>
          <button type="button" className="btn btn-strong btn-block" onClick={() => picker.current?.click()}>
            <FileUp size={20} aria-hidden /> Escolher fotos ou PDF
          </button>
          <button type="button" className="btn btn-quiet btn-block" onClick={capture.startManual}>
            <PencilLine size={20} aria-hidden /> Preencher à mão
          </button>
          <p className="muted capture-tip">
            Pode juntar páginas de documentos diferentes: a IA separa cada um em um registro.
          </p>
        </div>
      ) : (
        <section className="tray">
          <PageStrip capture={capture} />
          <div className="tray-more">
            <button type="button" className="btn btn-strong" disabled={full} onClick={() => camera.current?.click()}>
              <Camera size={18} aria-hidden /> Outra foto
            </button>
            <button type="button" className="btn btn-strong" disabled={full} onClick={() => picker.current?.click()}>
              <FileUp size={18} aria-hidden /> Escolher
            </button>
          </div>
          {full && <p className="muted">Vão até {MAX_PAGES} páginas por vez.</p>}
          {capture.error && (
            <Notice tone="error">
              <p>
                <strong>A leitura não terminou.</strong> Suas páginas continuam aqui: tente de novo ou preencha à mão.
              </p>
              <p>{capture.error}</p>
            </Notice>
          )}
          {aiReady ? (
            <button type="button" className="btn btn-primary btn-block" onClick={() => void capture.read()}>
              <ScanText size={20} aria-hidden />
              {capture.error ? 'Tentar ler de novo' : 'Ler com IA'}
            </button>
          ) : (
            <Notice>
              Para a IA preencher por você, escolha um provedor e cole a sua chave.{' '}
              <a href="#/ia">Configurar IA</a>
            </Notice>
          )}
          <button type="button" className="btn btn-quiet btn-block" onClick={capture.startManual}>
            <PencilLine size={18} aria-hidden /> Preencher à mão com {pages.length === 1 ? 'esta página' : 'estas páginas'}
          </button>
        </section>
      )}

      {capture.rejected.length > 0 && (
        <Notice tone="error">
          <ul className="plain">
            {capture.rejected.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Notice>
      )}

      {pages.length === 0 && !reading && !aiReady && (
        <Notice>
          A leitura por IA ainda não está ligada neste aparelho.{' '}
          <button type="button" className="link" onClick={() => go('ia')}>
            Configurar IA
          </button>
        </Notice>
      )}
    </>
  );
}

function PageStrip({ capture, locked = false }: { capture: Capture; locked?: boolean }) {
  return (
    <ul className="page-grid">
      {capture.pages.map((p, i) => (
        <li key={p.id} className="page-thumb">
          {p.mimeType === 'application/pdf' ? (
            <span className="page-pdf">
              <FileText size={28} strokeWidth={1.6} aria-hidden />
              <span>{p.name}</span>
            </span>
          ) : (
            <img src={p.url} alt={`Página ${i + 1}`} />
          )}
          {!locked && (
            <button
              type="button"
              className="page-remove"
              aria-label={`Remover página ${i + 1}`}
              onClick={() => capture.removePage(p.id)}
            >
              <X size={16} aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
