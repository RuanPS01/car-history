import { useState } from 'react';
import { Download, FileDown, FileText, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../app-context';
import { useFileUrl } from '../hooks/useFileUrl';
import { go } from '../hooks/useRoute';
import { DUE_LABEL, ITEM_TYPE_LABEL, KIND_LABEL, PLACE_LABEL, dueText, removeRecord } from '../services/records';
import { errorMessage } from '../services/store';
import { formatDay } from '../utils/dates';
import { formatSize } from '../utils/files';
import { formatBRL, formatKm } from '../utils/money';
import { BackHead, KindIcon, Modal, Notice } from './shared';
import type { FileRef, VehicleRecord } from '../types';

export function RecordView({ id }: { id: string }) {
  const { records } = useApp();
  const record = records.find((r) => r.id === id);
  if (!record) {
    return (
      <>
        <BackHead title="Registro" fallback="historico" />
        <p className="empty-line">Este registro não existe mais.</p>
      </>
    );
  }
  return <Details record={record} />;
}

function Details({ record: r }: { record: VehicleRecord }) {
  const { store, session, flash } = useApp();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const due = dueText(r);

  const facts: [string, string][] = [['Data', formatDay(r.date)]];
  if (r.km !== null) facts.push(['Hodômetro', `${formatKm(r.km)} km`]);
  if (r.place) facts.push([PLACE_LABEL[r.kind], r.place]);
  if (r.docNumber) facts.push(['Número', r.docNumber]);
  for (const e of r.extras) facts.push([e.label, e.value]);

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true);
    setError('');
    try {
      await action();
      flash(message);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const done = await run(() => removeRecord(store, session, r), 'Registro excluído');
    if (done) go('historico', { replace: true });
    else setDeleting(false);
  }

  return (
    <article>
      <BackHead title={r.title} fallback="historico" />
      <p className="record-kind">
        <KindIcon kind={r.kind} /> {KIND_LABEL[r.kind]}
        {r.amount !== null && <strong>{formatBRL(r.amount)}</strong>}
      </p>

      {due && (
        <div className={`due-line ${r.dueDone ? 'is-done' : ''}`}>
          <span>
            {DUE_LABEL[r.kind]}: <strong>{due}</strong>
            {r.dueDone && ' (resolvido)'}
          </span>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={busy}
            onClick={() =>
              void run(
                () => store.saveRecord(session, { ...r, dueDone: !r.dueDone, updatedAt: Date.now() }),
                r.dueDone ? 'Aviso reaberto' : 'Aviso resolvido',
              )
            }
          >
            {r.dueDone ? 'Reabrir aviso' : 'Marcar como resolvido'}
          </button>
        </div>
      )}

      <dl className="facts">
        {facts.map(([label, value], i) => (
          <div key={i}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {r.items.length > 0 && (
        <section>
          <h2>Peças e serviços</h2>
          <ul className="item-list">
            {r.items.map((item, i) => (
              <li key={i}>
                <span>
                  {item.quantity !== null && item.quantity !== 1 && `${String(item.quantity).replace('.', ',')} x `}
                  {item.description}
                  <small>{ITEM_TYPE_LABEL[item.type]}</small>
                </span>
                {item.amount !== null && <span className="num">{formatBRL(item.amount)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.notes && (
        <section>
          <h2>Observações</h2>
          <p className="notes">{r.notes}</p>
        </section>
      )}

      {r.files.length > 0 && (
        <section>
          <h2>{r.files.length === 1 ? 'Documento' : 'Documentos'}</h2>
          <ul className="file-list">
            {r.files.map((f, i) => (
              <li key={f.id}>
                <StoredFile file={f} label={`Página ${i + 1}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.source === 'ai' && <p className="muted">Lido por IA ({r.model}) e revisado antes de salvar.</p>}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="record-actions">
        <a className="btn btn-strong" href={`#/registro/${r.id}/editar`}>
          <Pencil size={18} aria-hidden /> Editar
        </a>
        <a className="btn btn-strong" href={`#/exportar/${r.id}`}>
          <FileDown size={18} aria-hidden /> Exportar em PDF
        </a>
        <button type="button" className="btn btn-quiet danger" onClick={() => setDeleting(true)}>
          <Trash2 size={18} aria-hidden /> Excluir
        </button>
      </div>

      {deleting && (
        <Modal title="Excluir este registro?" onClose={() => setDeleting(false)}>
          <p>
            {r.files.length > 0
              ? 'O registro e os documentos dele serão apagados. Não dá para desfazer.'
              : 'O registro será apagado. Não dá para desfazer.'}
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()}>
              {busy ? 'Excluindo…' : 'Excluir registro'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setDeleting(false)}>
              Manter
            </button>
          </div>
        </Modal>
      )}
    </article>
  );
}

/** Arquivo guardado: a foto aparece na tela; o PDF abre no leitor do aparelho. */
export function StoredFile({ file, label }: { file: FileRef; label: string }) {
  const { url, error } = useFileUrl(file);
  const [open, setOpen] = useState(false);
  if (error) return <p className="field-error">{file.name}: não foi possível abrir. {error}</p>;
  if (file.mimeType === 'application/pdf') {
    return (
      <a className="file-row" href={url || undefined} target="_blank" rel="noreferrer" aria-disabled={!url}>
        <FileText size={24} strokeWidth={1.6} aria-hidden />
        <span>
          {file.name}
          <small>{url ? `Abrir PDF, ${formatSize(file.size)}` : 'Carregando…'}</small>
        </span>
      </a>
    );
  }
  return (
    <>
      <button type="button" className="file-photo" disabled={!url} aria-label={`Ampliar ${label}`} onClick={() => setOpen(true)}>
        {url ? <img src={url} alt="" /> : <span className="muted">Carregando…</span>}
      </button>
      {open && (
        <Modal title={label} className="modal-wide" onClose={() => setOpen(false)}>
          <img className="zoom" src={url} alt={label} />
          <a className="btn btn-strong" href={url} download={file.name}>
            <Download size={18} aria-hidden /> Baixar foto
          </a>
        </Modal>
      )}
    </>
  );
}
