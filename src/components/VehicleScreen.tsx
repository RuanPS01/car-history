import { useEffect, useRef, useState } from 'react';
import { ChevronRight, DatabaseBackup, FileDown, KeyRound, LogOut, ScanText, Trash2, Upload } from 'lucide-react';
import { useApp } from '../app-context';
import { BackupError, exportBackup, parseBackup, restoreBackup } from '../services/backup';
import { VEHICLE_LABEL } from '../services/records';
import { MIN_PASSWORD, emptyVehicle, errorMessage } from '../services/store';
import { downloadBlob } from '../utils/files';
import { legacyPlate } from '../utils/plate';
import { Field, Modal, Notice, Spinner } from './shared';
import { Plate } from './Plate';
import type { VehicleFields } from '../types';

type Dialog = 'backup' | 'password' | 'destroy' | null;

export function VehicleScreen({ onExit }: { onExit: () => void }) {
  const { store, session, vehicle, aiReady } = useApp();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [leaving, setLeaving] = useState(false);
  const old = legacyPlate(session.plate);
  const close = () => setDialog(null);

  return (
    <>
      <header className="screen-head vehicle-head">
        <h1>Veículo</h1>
        <Plate plate={session.plate} />
      </header>
      {old && <p className="muted">Placa antiga: {old}. As duas abrem este histórico.</p>}

      {vehicle && <VehicleForm key={vehicle.createdAt} />}

      <h2>Este histórico</h2>
      <ul className="menu">
        <li>
          <a href="#/exportar">
            <FileDown size={20} aria-hidden />
            <span>
              Exportar em PDF
              <small>Completo ou com filtro, com as fotos e os documentos</small>
            </span>
            <ChevronRight size={18} aria-hidden />
          </a>
        </li>
        <li>
          <button type="button" onClick={() => setDialog('backup')}>
            <DatabaseBackup size={20} aria-hidden />
            <span>
              Cópia de segurança
              <small>Baixar ou restaurar tudo em um arquivo</small>
            </span>
            <ChevronRight size={18} aria-hidden />
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setDialog('password')}>
            <KeyRound size={20} aria-hidden />
            <span>
              Trocar a senha
              <small>Também serve para entregar o histórico a quem comprou o carro</small>
            </span>
            <ChevronRight size={18} aria-hidden />
          </button>
        </li>
        <li>
          <button type="button" className="danger" onClick={() => setDialog('destroy')}>
            <Trash2 size={20} aria-hidden />
            <span>
              Excluir o histórico
              <small>Apaga registros e documentos de todos os aparelhos</small>
            </span>
          </button>
        </li>
      </ul>

      <h2>Este aparelho</h2>
      <ul className="menu">
        <li>
          <a href="#/ia">
            <ScanText size={20} aria-hidden />
            <span>
              Leitura por IA
              <small>{aiReady ? 'Ligada' : 'Falta escolher o provedor e colar a chave'}</small>
            </span>
            <ChevronRight size={18} aria-hidden />
          </a>
        </li>
        <li>
          <button
            type="button"
            disabled={leaving}
            onClick={() => {
              setLeaving(true);
              onExit();
            }}
          >
            <LogOut size={20} aria-hidden />
            <span>
              Sair
              <small>Volta para a tela da placa</small>
            </span>
          </button>
        </li>
      </ul>
      {store.mode === 'local' && (
        <Notice>
          Modo local: tudo está só neste navegador. Baixe uma cópia de segurança de vez em quando.
        </Notice>
      )}

      {dialog === 'backup' && <BackupDialog onClose={close} />}
      {dialog === 'password' && <PasswordDialog onClose={close} />}
      {dialog === 'destroy' && <DestroyDialog onClose={close} />}
    </>
  );
}

function VehicleForm() {
  const { store, session, vehicle, flash } = useApp();
  const v = vehicle ?? emptyVehicle(session.plate);
  /** Só o que mudou aqui: assim uma edição em outro aparelho não é desfeita. */
  const [patch, setPatch] = useState<Partial<VehicleFields & { notes: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = Object.keys(patch).length > 0;

  async function save() {
    setBusy(true);
    setError('');
    try {
      await store.saveVehicle(session, patch);
      setPatch({});
      flash('Dados do carro salvos');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid-2">
        {(Object.entries(VEHICLE_LABEL) as [keyof VehicleFields, string][]).map(([key, label]) => (
          <Field key={key} label={label} className={key === 'makeModel' || key === 'chassis' ? 'span-2' : ''}>
            {(id) => (
              <input
                id={id}
                value={patch[key] ?? v[key]}
                maxLength={100}
                autoComplete="off"
                inputMode={key === 'yearMade' || key === 'yearModel' || key === 'renavam' ? 'numeric' : undefined}
                onChange={(e) => setPatch({ ...patch, [key]: e.target.value })}
              />
            )}
          </Field>
        ))}
        <Field label="Observações do carro" className="span-2">
          {(id) => (
            <textarea
              id={id}
              rows={2}
              maxLength={2000}
              value={patch.notes ?? v.notes}
              onChange={(e) => setPatch({ ...patch, notes: e.target.value })}
            />
          )}
        </Field>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {dirty && (
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Salvando…' : 'Salvar dados do carro'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setPatch({})}>
            Desfazer
          </button>
        </div>
      )}
    </form>
  );
}

function BackupDialog({ onClose }: { onClose: () => void }) {
  const { store, session, vehicle, records, today } = useApp();
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  async function download() {
    setError('');
    setMessage('');
    setStatus('Preparando a cópia…');
    try {
      const blob = await exportBackup(store, session, vehicle ?? emptyVehicle(session.plate), records, (done, total) =>
        setStatus(`Juntando documento ${Math.min(done + 1, total)} de ${total}…`),
      );
      downloadBlob(blob, `copia-${session.plate}-${today}.json`);
      setMessage('Cópia baixada. Guarde em um lugar seguro: ela não tem senha.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setStatus('');
    }
  }

  async function restore(file: File) {
    setError('');
    setMessage('');
    setStatus('Lendo a cópia…');
    try {
      const backup = parseBackup(await file.text());
      const { added, skipped } = await restoreBackup(store, session, backup, records, vehicle, (done, total) =>
        setStatus(`Restaurando registro ${Math.min(done + 1, total)} de ${total}…`),
      );
      const restored = added === 1 ? '1 registro restaurado.' : `${added} registros restaurados.`;
      const kept = skipped === 1 ? '1 registro já estava aqui e ficou como está.' : `${skipped} registros já estavam aqui e ficaram como estão.`;
      setMessage([added > 0 && restored, skipped > 0 && kept].filter(Boolean).join(' ') || 'A cópia não tem registros.');
    } catch (err) {
      setError(err instanceof BackupError ? err.message : errorMessage(err));
    } finally {
      setStatus('');
    }
  }

  return (
    <Modal title="Cópia de segurança" onClose={onClose}>
      <p>
        O arquivo leva os registros, os dados do carro e todos os documentos. Serve para guardar fora do app ou para
        passar do modo local para a nuvem.
      </p>
      {status ? (
        <Spinner label={status} />
      ) : (
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={() => void download()}>
            <DatabaseBackup size={18} aria-hidden /> Baixar cópia
          </button>
          <button type="button" className="btn btn-strong" onClick={() => picker.current?.click()}>
            <Upload size={18} aria-hidden /> Restaurar
          </button>
        </div>
      )}
      <input
        ref={picker}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="copia"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) void restore(file);
        }}
      />
      {message && <Notice>{message}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const { store, session, flash } = useApp();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true);
    setError('');
    try {
      await store.changePassword(session, current, next);
      flash('Senha trocada');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Trocar a senha" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p>
          Vendeu o carro? Troque a senha, passe a nova ao comprador e ele continua o histórico pela mesma placa. A sua
          chave de IA não vai junto: ela fica só neste aparelho.
        </p>
        <Field label="Senha atual">
          {(id) => (
            <input
              id={id}
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          )}
        </Field>
        <Field label="Senha nova" hint={`Pelo menos ${MIN_PASSWORD} caracteres. Não há como recuperar depois.`}>
          {(id) => (
            <input
              id={id}
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          )}
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <button className="btn btn-primary btn-block" disabled={busy || !current || next.length < MIN_PASSWORD}>
          {busy ? 'Trocando…' : 'Trocar senha'}
        </button>
      </form>
    </Modal>
  );
}

function DestroyDialog({ onClose }: { onClose: () => void }) {
  const { store, session, records } = useApp();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  async function destroy() {
    setBusy(true);
    setError('');
    try {
      await store.destroy(session, password);
      location.hash = '';
      location.reload();
    } catch (err) {
      if (!alive.current) return;
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Excluir o histórico" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void destroy();
        }}
      >
        <p>
          {records.length === 1 ? 'O registro' : `Os ${records.length} registros`} da placa {session.plate} e todos os
          documentos serão apagados. Não dá para desfazer. Se quiser guardar, baixe antes uma cópia de segurança ou o PDF.
        </p>
        <Field label="Senha do histórico">
          {(id) => (
            <input
              id={id}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="form-actions">
          <button className="btn btn-danger" disabled={!password || busy}>
            {busy ? 'Excluindo…' : 'Excluir tudo'}
          </button>
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>
            Manter
          </button>
        </div>
      </form>
    </Modal>
  );
}
