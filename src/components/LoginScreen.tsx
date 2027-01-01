import { useState, type FormEvent } from 'react';
import { Modal, Notice } from './shared';
import { Plate, PlateInput } from './Plate';
import { formatPlateLabel } from './plate-label';
import { errorMessage, MIN_PASSWORD, StoreError, type VehicleStore } from '../services/store';
import { canonicalPlate, isPlate, legacyPlate } from '../utils/plate';
import type { Session } from '../types';

const RECENT_KEY = 'car-history.recent';

function recentPlates(): string[] {
  try {
    return (JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[]).filter(isPlate);
  } catch {
    return [];
  }
}

function remember(plate: string) {
  localStorage.setItem(RECENT_KEY, JSON.stringify([plate, ...recentPlates().filter((p) => p !== plate)].slice(0, 6)));
}

export function LoginScreen({ store, onOpen }: { store: VehicleStore; onOpen: (s: Session) => void }) {
  const [plate, setPlate] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Senha não conferiu: pode ser a primeira vez desta placa. */
  const [canCreate, setCanCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const recent = recentPlates();
  const ready = isPlate(plate) && password.length > 0;

  async function run(action: 'open' | 'create') {
    setBusy(true);
    setError('');
    const key = canonicalPlate(plate);
    try {
      const session = await store[action](key, password);
      remember(key);
      onOpen(session);
    } catch (err) {
      setCreating(false);
      // Não dá para dizer se a placa existe: responder isso contaria a
      // qualquer um quais carros têm histórico guardado aqui.
      setCanCreate(err instanceof StoreError && err.code === 'credential');
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ready && !busy) void run('open');
  }

  const legacy = isPlate(plate) && canonicalPlate(plate) !== plate ? canonicalPlate(plate) : null;

  return (
    <main className="login">
      <div className="login-box">
        <h1>Car History</h1>
        <p className="login-lead">Manutenção e documentos do carro, guardados pela placa.</p>
        <form onSubmit={submit}>
          <PlateInput
            value={plate}
            onChange={(p) => {
              setPlate(p);
              setCanCreate(false);
              setError('');
            }}
          />
          {legacy && (
            <p className="field-hint center">Também abre com a placa Mercosul, {legacy}. É o mesmo histórico.</p>
          )}
          <div className="field">
            <label htmlFor="senha">Senha do histórico</label>
            <input
              id="senha"
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <button className="btn btn-primary btn-block" disabled={!ready || busy}>
            {busy ? 'Abrindo…' : 'Abrir histórico'}
          </button>
          <button
            type="button"
            className={`btn btn-block ${canCreate ? 'btn-strong' : 'btn-quiet'}`}
            disabled={!ready || busy}
            onClick={() => (password.length < MIN_PASSWORD ? setError(errorMessage(new StoreError('password'))) : setCreating(true))}
          >
            {canCreate ? `É a primeira vez? Criar histórico da ${canonicalPlate(plate)}` : 'Criar histórico novo'}
          </button>
        </form>

        {recent.length > 0 && (
          <section className="recent" aria-label="Placas abertas neste aparelho">
            {recent.map((p) => (
              <button
                key={p}
                type="button"
                className="recent-plate"
                aria-label={`Usar ${formatPlateLabel(p)}`}
                onClick={() => {
                  setPlate(p);
                  document.getElementById('senha')?.focus();
                }}
              >
                <Plate plate={p} size="sm" />
              </button>
            ))}
          </section>
        )}

        {store.mode === 'local' && (
          <Notice>
            <strong>Modo local.</strong> Tudo fica só neste navegador. Para abrir em outros aparelhos, configure o
            Firebase (passo a passo no README do projeto).
          </Notice>
        )}
      </div>

      {creating && (
        <Modal title="Criar histórico" onClose={() => setCreating(false)}>
          <CreateConfirm
            plate={canonicalPlate(plate)}
            password={password}
            busy={busy}
            onConfirm={() => void run('create')}
          />
        </Modal>
      )}
    </main>
  );
}

function CreateConfirm({
  plate,
  password,
  busy,
  onConfirm,
}: {
  plate: string;
  password: string;
  busy: boolean;
  onConfirm: () => void;
}) {
  const [repeat, setRepeat] = useState('');
  const old = legacyPlate(plate);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (repeat === password && !busy) onConfirm();
      }}
    >
      <div className="center">
        <Plate plate={plate} />
      </div>
      <p>
        Quem tiver a placa e a senha vê e edita tudo.
        {old && ` A placa antiga, ${old}, abre este mesmo histórico.`}
      </p>
      <Notice tone="warn">
        <strong>Não há como recuperar a senha.</strong> Guarde em um lugar seguro antes de continuar.
      </Notice>
      <div className="field">
        <label htmlFor="repetir">Repita a senha</label>
        <input
          id="repetir"
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
        />
      </div>
      {repeat.length >= password.length && repeat !== password && (
        <p className="field-error">As senhas estão diferentes.</p>
      )}
      <button className="btn btn-primary btn-block" disabled={repeat !== password || busy}>
        {busy ? 'Criando…' : 'Criar histórico'}
      </button>
    </form>
  );
}
