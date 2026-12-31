import { useEffect, useRef, useState } from 'react';
import { FileText, ImagePlus, ScanText, X } from 'lucide-react';
import { useApp } from '../app-context';
import { goBack } from '../hooks/useRoute';
import { aiErrorMessage } from '../services/aiProviders';
import { readDocuments } from '../services/aiReader';
import { fieldsOf, fillBlanks, missingField, persistRecord } from '../services/records';
import { errorMessage } from '../services/store';
import { ACCEPTED_FILES, FileError, MAX_PAGES, preparePage } from '../utils/files';
import { kmConflict } from '../utils/odometer';
import { RecordForm } from './RecordForm';
import { BackHead, Notice, Spinner } from './shared';
import type { DoubtField, FileRef, PageFile, RecordFields, VehicleRecord } from '../types';

export function RecordEdit({ id }: { id: string }) {
  const { records } = useApp();
  const record = records.find((r) => r.id === id);
  if (!record) {
    return (
      <>
        <BackHead title="Editar" fallback="historico" />
        <p className="empty-line">Este registro não existe mais.</p>
      </>
    );
  }
  return <EditForm record={record} />;
}

function EditForm({ record }: { record: VehicleRecord }) {
  const { store, session, readings, today, ai, aiReady, flash } = useApp();
  const [fields, setFields] = useState<RecordFields>(() => fieldsOf(record));
  const [keep, setKeep] = useState<FileRef[]>(record.files);
  const [added, setAdded] = useState<PageFile[]>([]);
  const [doubts, setDoubts] = useState<DoubtField[]>([]);
  const [model, setModel] = useState(record.model);
  const [busy, setBusy] = useState<'' | 'save' | 'read'>('');
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const count = keep.length + added.length;
  const conflict =
    fields.km !== null && fields.date ? kmConflict(readings, fields.date, fields.km, record.id) : null;

  const addedRef = useRef(added);
  addedRef.current = added;
  useEffect(() => () => addedRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  async function addFiles(files: File[]) {
    setError('');
    for (const file of files.slice(0, MAX_PAGES - count)) {
      try {
        const page = await preparePage(file);
        setAdded((current) => [...current, page]);
      } catch (err) {
        setError(`${file.name}: ${err instanceof FileError ? err.message : 'não foi possível abrir o arquivo.'}`);
      }
    }
  }

  async function complete() {
    setBusy('read');
    setError('');
    try {
      const stored = await Promise.all(
        keep.map(async (f): Promise<PageFile> => ({ ...f, blob: await store.getFile(session, f), url: '' })),
      );
      const result = await readDocuments(ai, [...stored, ...added], today);
      const read = result.documents[0];
      if (!read) {
        setError('A IA não conseguiu ler os documentos deste registro.');
        return;
      }
      const next = fillBlanks(fields, read.fields);
      const changed = (Object.keys(next) as (keyof RecordFields)[]).filter((k) => next[k] !== fields[k]);
      setFields(next);
      // Dúvida só interessa no que acabou de entrar.
      setDoubts(read.doubts.filter((d) => changed.includes(d)));
      setModel(result.model);
      flash(changed.length > 0 ? 'Campos vazios preenchidos. Confira antes de salvar.' : 'Não havia nada a completar.');
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy('');
    }
  }

  async function save() {
    const missing = missingField(fields);
    if (missing) return setError(missing);
    setBusy('save');
    setError('');
    try {
      await persistRecord(store, session, {
        existing: record,
        fields,
        keep,
        added,
        source: model ? 'ai' : record.source,
        model,
      });
      flash('Alterações salvas');
      goBack(`registro/${record.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy('');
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
      <BackHead title="Editar registro" fallback={`registro/${record.id}`} />

      <fieldset className="group">
        <legend>Documentos</legend>
        {count > 0 && (
          <ul className="edit-files">
            {keep.map((f) => (
              <li key={f.id}>
                <FileText size={18} aria-hidden />
                <span>{f.name}</span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remover ${f.name}`}
                  onClick={() => setKeep(keep.filter((k) => k.id !== f.id))}
                >
                  <X size={18} aria-hidden />
                </button>
              </li>
            ))}
            {added.map((p) => (
              <li key={p.id}>
                <FileText size={18} aria-hidden />
                <span>
                  {p.name} <small>novo</small>
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remover ${p.name}`}
                  onClick={() => {
                    URL.revokeObjectURL(p.url);
                    setAdded(added.filter((k) => k.id !== p.id));
                  }}
                >
                  <X size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          ref={picker}
          type="file"
          accept={ACCEPTED_FILES}
          multiple
          hidden
          data-testid="mais-arquivos"
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = '';
            void addFiles(files);
          }}
        />
        <div className="group-foot">
          <button
            type="button"
            className="btn btn-quiet"
            disabled={count >= MAX_PAGES}
            onClick={() => picker.current?.click()}
          >
            <ImagePlus size={18} aria-hidden /> Adicionar foto ou PDF
          </button>
          {count > 0 && aiReady && (
            <button type="button" className="btn btn-quiet" disabled={busy !== ''} onClick={() => void complete()}>
              <ScanText size={18} aria-hidden /> Completar com IA
            </button>
          )}
        </div>
        {busy === 'read' && <Spinner label="Lendo os documentos…" />}
      </fieldset>

      <RecordForm
        fields={fields}
        doubts={doubts}
        onChange={(patch) => {
          setError('');
          setFields({ ...fields, ...patch });
          setDoubts(doubts.filter((d) => !(d in patch)));
        }}
      />
      {conflict && <Notice tone="warn">{conflict}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="form-actions">
        <button className="btn btn-primary" disabled={busy !== ''}>
          {busy === 'save' ? 'Salvando…' : 'Salvar alterações'}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => goBack(`registro/${record.id}`)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
