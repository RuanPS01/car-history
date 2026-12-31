import { useEffect, useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import { useApp } from '../app-context';
import { go } from '../hooks/useRoute';
import type { Capture } from '../hooks/useCapture';
import { VEHICLE_LABEL, dueText, findDuplicate, missingField, persistRecord } from '../services/records';
import { errorMessage } from '../services/store';
import { formatDay } from '../utils/dates';
import { resolvableDues } from '../utils/due';
import { kmConflict } from '../utils/odometer';
import { RecordForm } from './RecordForm';
import { BackHead, Modal, Notice } from './shared';
import type { DoubtField, RecordDraft, RecordFields, VehicleFields } from '../types';

export function ReviewScreen({ capture }: { capture: Capture }) {
  const draft = capture.drafts[0];
  useEffect(() => {
    if (!draft) go('adicionar', { replace: true });
  }, [draft]);
  if (!draft) return null;
  // `key`: cada rascunho começa com as caixas e os erros do zero.
  return <DraftReview key={draft.id} draft={draft} capture={capture} />;
}

function DraftReview({ draft, capture }: { draft: RecordDraft; capture: Capture }) {
  const { store, session, vehicle, records, readings, flash } = useApp();
  const { fields, doubts } = draft;
  const otherPlate = draft.plate !== null && draft.plate !== session.plate;
  const fromAi = draft.source === 'ai';

  const news = (Object.keys(VEHICLE_LABEL) as (keyof VehicleFields)[]).filter(
    (k) => draft.vehicle[k] && !vehicle?.[k],
  );
  const [fillVehicle, setFillVehicle] = useState(!otherPlate);
  const dues = useMemo(() => resolvableDues(fields, records), [fields, records]);
  /** Só o que o usuário mexeu; o resto segue a sugestão, que muda junto com o título. */
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const resolves = dues.filter((d) => picked[d.record.id] ?? d.likely);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [discarding, setDiscarding] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);

  const conflict = fields.km !== null && fields.date ? kmConflict(readings, fields.date, fields.km) : null;
  const duplicate = findDuplicate(fields, records);

  function change(patch: Partial<RecordFields>) {
    setError('');
    // Mexeu no campo, conferiu o campo.
    const touched = Object.keys(patch) as DoubtField[];
    capture.updateDraft(draft.id, {
      fields: { ...fields, ...patch },
      doubts: doubts.filter((d) => !touched.includes(d)),
    });
  }

  function leave() {
    const last = capture.drafts.length === 1;
    capture.finishDraft(draft.id);
    if (last) go('historico', { replace: true });
    else window.scrollTo(0, 0);
  }

  async function save() {
    const missing = missingField(fields);
    if (missing) return setError(missing);
    setBusy(true);
    setError('');
    try {
      await persistRecord(store, session, {
        fields,
        keep: [],
        added: draft.pages,
        source: draft.source,
        model: draft.model,
      });
      if (fillVehicle && news.length > 0) {
        await store.saveVehicle(session, Object.fromEntries(news.map((k) => [k, draft.vehicle[k]])));
      }
      for (const { record } of resolves) {
        await store.saveRecord(session, { ...record, dueDone: true, updatedAt: Date.now() });
      }
      flash('Registro salvo');
      leave();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void save();
      }}
      noValidate
    >
      <BackHead title={fromAi ? 'Revisar' : 'Preencher'} fallback="adicionar">
        {capture.drafts.length > 1 && <span className="head-count">{capture.drafts.length} para revisar</span>}
      </BackHead>

      {draft.pages.length > 0 && (
        <ul className="page-strip">
          {draft.pages.map((p, i) => (
            <li key={p.id}>
              {p.mimeType === 'application/pdf' ? (
                <a className="page-pdf" href={p.url} target="_blank" rel="noreferrer">
                  <FileText size={26} strokeWidth={1.6} aria-hidden />
                  <span>{p.name}</span>
                </a>
              ) : (
                <button type="button" aria-label={`Ampliar página ${i + 1}`} onClick={() => setZoom(p.url)}>
                  <img src={p.url} alt="" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {otherPlate && (
        <Notice tone="error">
          Este documento é da placa <strong>{draft.plate}</strong>, e o histórico aberto é da{' '}
          <strong>{session.plate}</strong>. Salve só se for mesmo deste carro.
        </Notice>
      )}
      {duplicate && (
        <Notice tone="warn">
          Parece com um registro que você já tem: <a href={`#/registro/${duplicate.id}`}>{duplicate.title}</a>, de{' '}
          {formatDay(duplicate.date)}.
        </Notice>
      )}
      {doubts.length > 0 && (
        <Notice tone="warn">A IA não teve certeza dos campos marcados com “Confira”. Compare com o documento.</Notice>
      )}

      <RecordForm fields={fields} doubts={doubts} onChange={change} />
      {conflict && <Notice tone="warn">{conflict}</Notice>}

      {news.length > 0 && (
        <fieldset className="group">
          <legend>Dados do carro</legend>
          <label className="check">
            <input type="checkbox" checked={fillVehicle} onChange={(e) => setFillVehicle(e.target.checked)} />
            <span>
              Completar o cadastro do carro com este documento
              <small>{news.map((k) => `${VEHICLE_LABEL[k]}: ${draft.vehicle[k]}`).join('; ')}</small>
            </span>
          </label>
        </fieldset>
      )}

      {dues.length > 0 && (
        <fieldset className="group">
          <legend>Este registro resolve algum aviso?</legend>
          {dues.map(({ record, likely }) => (
            <label key={record.id} className="check">
              <input
                type="checkbox"
                checked={picked[record.id] ?? likely}
                onChange={(e) => setPicked({ ...picked, [record.id]: e.target.checked })}
              />
              <span>
                {record.title}
                <small>
                  {formatDay(record.date)}, aviso para {dueText(record)}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      <div className="form-actions">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : capture.drafts.length > 1 ? 'Salvar e ver o próximo' : 'Salvar registro'}
        </button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setDiscarding(true)}>
          Descartar
        </button>
      </div>

      {discarding && (
        <Modal title="Descartar este registro?" onClose={() => setDiscarding(false)}>
          <p>
            {draft.pages.length > 0
              ? 'O que foi preenchido e as páginas deste documento não serão guardados.'
              : 'O que foi preenchido não será guardado.'}
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-danger" onClick={leave}>
              Descartar
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setDiscarding(false)}>
              Continuar editando
            </button>
          </div>
        </Modal>
      )}
      {zoom && (
        <Modal title="Página" className="modal-wide" onClose={() => setZoom(null)}>
          <img className="zoom" src={zoom} alt="Página do documento" />
        </Modal>
      )}
    </form>
  );
}
