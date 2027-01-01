import { useRef, useState } from 'react';
import { Download, FileDown, Share2 } from 'lucide-react';
import { useApp } from '../app-context';
import { errorMessage } from '../services/store';
import type { PdfOptions, PdfResult } from '../services/pdfReport';
import { addDays, formatDay } from '../utils/dates';
import { downloadBlob, formatSize } from '../utils/files';
import { NO_FILTER, describeFilter, filterRecords, isFiltered, type RecordFilter } from '../utils/filter';
import { currentKm } from '../utils/odometer';
import { BackHead, Field, KindChips, Notice, Spinner } from './shared';
import { RECORD_KINDS } from '../types';

/** Exporta o histórico inteiro, um recorte dele ou, com `recordId`, um registro só. */
export function ExportScreen({ recordId }: { recordId?: string }) {
  const { store, session, vehicle, records, readings, today, filter: current } = useApp();
  const single = recordId ? records.find((r) => r.id === recordId) : undefined;
  const [partial, setPartial] = useState(isFiltered(current));
  const [filter, setFilter] = useState<RecordFilter>(current);
  const [options, setOptions] = useState<PdfOptions>({ files: true, values: true, ids: true });
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);

  const active = partial ? filter : NO_FILTER;
  const selected = single ? [single] : filterRecords(records, active);
  const files = selected.flatMap((r) => r.files);
  const filesSize = files.reduce((sum, f) => sum + f.size, 0);
  const kinds = RECORD_KINDS.filter((k) => records.some((r) => r.kind === k));
  const badPeriod = partial && filter.from !== null && filter.to !== null && filter.from > filter.to;

  /** Qualquer mudança invalida o PDF pronto: ele já não é o que a tela descreve. */
  function change(apply: () => void) {
    setResult(null);
    setError('');
    apply();
  }

  async function generate() {
    const controller = new AbortController();
    abort.current = controller;
    setError('');
    setResult(null);
    setProgress({ done: 0, total: options.files ? files.length : 0 });
    // O módulo do PDF só é baixado aqui. Se o app se atualizou com esta tela
    // aberta, o arquivo que ela pede não existe mais e só recarregar resolve.
    const report = await import('../services/pdfReport').catch(() => null);
    if (!report) {
      setProgress(null);
      setError('Não foi possível abrir o gerador de PDF. Recarregue o app e tente de novo.');
      return;
    }
    try {
      const pdf = await report.buildPdf({
        plate: session.plate,
        vehicle,
        km: currentKm(readings),
        records: selected,
        filter: single ? 'um registro' : describeFilter(active),
        today,
        options,
        getFile: (ref) => store.getFile(session, ref),
        onProgress: (done, total) => setProgress({ done, total }),
        signal: controller.signal,
      });
      setResult(pdf);
    } catch (err) {
      if (!controller.signal.aborted) setError(errorMessage(err));
    } finally {
      setProgress(null);
    }
  }

  const fileName = `historico-${session.plate}-${today}.pdf`;
  const shareable = result ? new File([result.blob], fileName, { type: 'application/pdf' }) : null;
  const canShare = shareable !== null && Boolean(navigator.canShare?.({ files: [shareable] }));

  return (
    <>
      <BackHead title="Exportar em PDF" fallback={single ? `registro/${single.id}` : 'historico'} />

      <fieldset className="plain-set" disabled={progress !== null}>
        {single ? (
          <p>
            <strong>{single.title}</strong>, {formatDay(single.date)}
          </p>
        ) : (
          <>
            <div className="segmented" role="group" aria-label="O que exportar">
              <button type="button" aria-pressed={!partial} onClick={() => change(() => setPartial(false))}>
                Histórico completo
              </button>
              <button type="button" aria-pressed={partial} onClick={() => change(() => setPartial(true))}>
                Com filtro
              </button>
            </div>
            {partial && (
              <div className="export-filter">
                <div className="grid-2">
                  <Field label="De">
                    {(id) => (
                      <input
                        id={id}
                        type="date"
                        value={filter.from ?? ''}
                        onChange={(e) => change(() => setFilter({ ...filter, from: e.target.value || null }))}
                      />
                    )}
                  </Field>
                  <Field label="Até">
                    {(id) => (
                      <input
                        id={id}
                        type="date"
                        value={filter.to ?? ''}
                        onChange={(e) => change(() => setFilter({ ...filter, to: e.target.value || null }))}
                      />
                    )}
                  </Field>
                </div>
                <div className="chip-row">
                  <button
                    type="button"
                    className="chip"
                    onClick={() => change(() => setFilter({ ...filter, from: `${today.slice(0, 4)}-01-01`, to: today }))}
                  >
                    Este ano
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => change(() => setFilter({ ...filter, from: addDays(today, -365), to: today }))}
                  >
                    Últimos 12 meses
                  </button>
                  {(filter.from || filter.to) && (
                    <button
                      type="button"
                      className="chip"
                      onClick={() => change(() => setFilter({ ...filter, from: null, to: null }))}
                    >
                      Qualquer data
                    </button>
                  )}
                </div>
                {badPeriod && <p className="field-error">A data inicial vem depois da final.</p>}
                {kinds.length > 1 && (
                  <KindChips
                    kinds={kinds}
                    selected={filter.kinds}
                    onChange={(k) => change(() => setFilter({ ...filter, kinds: k }))}
                  />
                )}
                <Field label="Que contenham">
                  {(id) => (
                    <input
                      id={id}
                      type="search"
                      placeholder="Peça, oficina, número"
                      value={filter.query}
                      onChange={(e) => change(() => setFilter({ ...filter, query: e.target.value }))}
                    />
                  )}
                </Field>
              </div>
            )}
          </>
        )}

        <h2>Incluir</h2>
        <div className="checks">
          <Check
            checked={options.files}
            onChange={(files) => change(() => setOptions({ ...options, files }))}
            label="Fotos e documentos"
            hint={
              files.length === 0
                ? 'Nenhum arquivo nestes registros.'
                : `${files.length === 1 ? '1 arquivo' : `${files.length} arquivos`}, ${formatSize(filesSize)}. Eles podem mostrar dados pessoais.`
            }
          />
          <Check
            checked={options.values}
            onChange={(values) => change(() => setOptions({ ...options, values }))}
            label="Valores gastos"
            hint="Vale para o texto do relatório; as fotos das notas mostram o que mostram."
          />
          <Check
            checked={options.ids}
            onChange={(ids) => change(() => setOptions({ ...options, ids }))}
            label="Renavam, chassi e motor"
            hint="Desligue para mandar a quem você ainda não conhece."
          />
        </div>
      </fieldset>

      {error && <Notice tone="error">{error}</Notice>}

      {progress ? (
        <div className="export-busy">
          <Spinner
            label={
              progress.total > 0 && progress.done < progress.total
                ? `Juntando documento ${progress.done + 1} de ${progress.total}…`
                : 'Montando o PDF…'
            }
          />
          <button type="button" className="btn btn-quiet" onClick={() => abort.current?.abort()}>
            Cancelar
          </button>
        </div>
      ) : result ? (
        <section className="export-ready" role="status">
          <p>
            <strong>PDF pronto.</strong> {result.pages} {result.pages === 1 ? 'página' : 'páginas'},{' '}
            {formatSize(result.blob.size)}.
          </p>
          {result.skipped.length > 0 && (
            <Notice tone="warn">
              Ficaram de fora, por estarem protegidos por senha ou danificados:
              <ul className="plain">
                {result.skipped.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Notice>
          )}
          <button type="button" className="btn btn-primary btn-block" onClick={() => downloadBlob(result.blob, fileName)}>
            <Download size={20} aria-hidden /> Baixar PDF
          </button>
          {canShare && shareable && (
            <button
              type="button"
              className="btn btn-strong btn-block"
              // Fechar a janela de compartilhar rejeita a promessa, e isso não é erro.
              onClick={() => void navigator.share({ files: [shareable] }).catch(() => undefined)}
            >
              <Share2 size={20} aria-hidden /> Compartilhar
            </button>
          )}
        </section>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={selected.length === 0 || badPeriod}
          onClick={() => void generate()}
        >
          <FileDown size={20} aria-hidden />
          {selected.length === 0
            ? 'Nenhum registro para exportar'
            : `Gerar PDF com ${selected.length === 1 ? '1 registro' : `${selected.length} registros`}`}
        </button>
      )}
    </>
  );
}

function Check({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        <small>{hint}</small>
      </span>
    </label>
  );
}
