import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, Car, History, Plus, ReceiptText } from 'lucide-react';
import { AppContext, type AppContextValue } from './app-context';
import { AddScreen } from './components/AddScreen';
import { AiSettingsScreen } from './components/AiSettingsScreen';
import { ExportScreen } from './components/ExportScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { LoginScreen } from './components/LoginScreen';
import { Plate } from './components/Plate';
import { RecordEdit } from './components/RecordEdit';
import { RecordView } from './components/RecordView';
import { ReviewScreen } from './components/ReviewScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { UpcomingScreen } from './components/UpcomingScreen';
import { VehicleScreen } from './components/VehicleScreen';
import { Notice, Spinner } from './components/shared';
import { useCapture, type Capture } from './hooks/useCapture';
import { useKeyboardInset } from './hooks/useKeyboardInset';
import { go, useRoute, type Route } from './hooks/useRoute';
import { useVehicleData } from './hooks/useVehicleData';
import { EMPTY_AI_CONFIG, loadAiConfig, saveAiConfig } from './services/aiConfig';
import { aiChainUsable } from './services/aiProviders';
import { takeSharedFiles } from './services/sharedFiles';
import { loadStore, type VehicleStore } from './services/store';
import { todayKey } from './utils/dates';
import { listDue } from './utils/due';
import { NO_FILTER } from './utils/filter';
import { kmReadings } from './utils/odometer';
import type { AiConfig, Session } from './types';

export function App() {
  const [store, setStore] = useState<VehicleStore | null>(null);
  /** `undefined` enquanto não se sabe se há um histórico aberto neste aparelho. */
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useKeyboardInset();

  useEffect(() => {
    loadStore()
      .then(async (s) => {
        setStore(s);
        setSession(await s.restore());
      })
      .catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <main className="boot">
        <Notice tone="error">
          O app não conseguiu abrir o armazenamento deste navegador. Saia da janela anônima, se for o caso, e recarregue.
        </Notice>
      </main>
    );
  }
  if (!store || session === undefined) {
    return (
      <main className="boot">
        <Spinner label="Abrindo…" />
      </main>
    );
  }
  if (!session) return <LoginScreen store={store} onOpen={setSession} />;
  return <Workspace store={store} session={session} />;
}

/** Dia corrente, conferido quando o app volta para a frente: ele passa dias aberto no celular. */
function useToday(): string {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const update = () => setToday(todayKey());
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return today;
}

function Workspace({ store, session }: { store: VehicleStore; session: Session }) {
  const { vehicle, records, ready, error } = useVehicleData(store, session);
  const route = useRoute();
  const today = useToday();
  const [filter, setFilter] = useState(NO_FILTER);
  const [ai, setAiState] = useState<AiConfig>(EMPTY_AI_CONFIG);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [lateFailure, setLateFailure] = useState(false);

  const flash = useCallback((text: string) => setToast({ id: Date.now(), text }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => void loadAiConfig().then(setAiState), []);
  useEffect(() => store.onLateFailure(() => setLateFailure(true)), [store]);

  const setAi = useCallback(async (config: AiConfig) => {
    await saveAiConfig(config);
    setAiState(config);
  }, []);

  const capture = useCapture(ai, today, flash);
  const { addFiles } = capture;
  const tookShared = useRef(false);
  useEffect(() => {
    // A caixa de entrada é esvaziada na leitura: rodar duas vezes perderia os arquivos.
    if (tookShared.current) return;
    tookShared.current = true;
    void takeSharedFiles().then((files) => {
      if (files.length === 0) return;
      go('adicionar');
      void addFiles(files);
    });
  }, [addFiles]);

  const value = useMemo<AppContextValue>(
    () => ({
      store,
      session,
      vehicle,
      records,
      readings: kmReadings(vehicle, records),
      due: listDue(records, vehicle, today),
      today,
      filter,
      setFilter,
      ai,
      aiReady: aiChainUsable(ai.chain),
      setAi,
      flash,
    }),
    [store, session, vehicle, records, today, filter, ai, setAi, flash],
  );

  async function exit() {
    await store.close();
    // Recarregar solta tudo o que ficou em memória do histórico que se fechou.
    location.hash = '';
    location.reload();
  }

  const alerts = value.due.filter((d) => d.status !== 'later').length;

  return (
    <AppContext.Provider value={value}>
      <div className="shell">
        <Nav route={route} plate={session.plate} alerts={alerts} pending={capture.drafts.length} />
        <main className="screen">
          {lateFailure && (
            <Notice tone="error">
              Uma gravação feita sem internet foi recusada pelo servidor e não ficou guardada. Confira os últimos registros.
            </Notice>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          {ready && <Screen route={route} capture={capture} onExit={() => void exit()} />}
          {!ready && !error && <Spinner label="Carregando o histórico…" />}
        </main>
        <div className="toast-area" role="status">
          {toast && (
            <span key={toast.id} className="toast">
              {toast.text}
            </span>
          )}
        </div>
      </div>
    </AppContext.Provider>
  );
}

function Screen({ route, capture, onExit }: { route: Route; capture: Capture; onExit: () => void }) {
  const [id, action] = route.args;
  switch (route.screen) {
    case 'adicionar':
      return <AddScreen capture={capture} />;
    case 'revisar':
      return <ReviewScreen capture={capture} />;
    case 'avisos':
      return <UpcomingScreen />;
    case 'resumo':
      return <SummaryScreen />;
    case 'exportar':
      return <ExportScreen key={id} recordId={id} />;
    case 'veiculo':
      return <VehicleScreen onExit={onExit} />;
    case 'ia':
      return <AiSettingsScreen />;
    case 'registro':
      if (id) return action === 'editar' ? <RecordEdit key={id} id={id} /> : <RecordView key={id} id={id} />;
  }
  return <HistoryScreen />;
}

const TABS = [
  { to: 'historico', label: 'Histórico', icon: History, screens: ['historico', 'registro', 'exportar'] },
  { to: 'avisos', label: 'Avisos', icon: BellRing, screens: ['avisos'] },
  { to: 'adicionar', label: 'Adicionar', icon: Plus, screens: ['adicionar', 'revisar'] },
  { to: 'resumo', label: 'Resumo', icon: ReceiptText, screens: ['resumo'] },
  { to: 'veiculo', label: 'Veículo', icon: Car, screens: ['veiculo', 'ia'] },
];

function Nav({ route, plate, alerts, pending }: { route: Route; plate: string; alerts: number; pending: number }) {
  return (
    <nav className="nav" aria-label="Principal">
      <div className="nav-plate">
        <Plate plate={plate} />
      </div>
      {TABS.map(({ to, label, icon: Icon, screens }) => {
        const count = to === 'avisos' ? alerts : to === 'adicionar' ? pending : 0;
        return (
          <a
            key={to}
            href={`#/${to}`}
            className={to === 'adicionar' ? 'nav-add' : undefined}
            aria-current={screens.includes(route.screen) ? 'page' : undefined}
          >
            <span className="nav-icon">
              <Icon size={22} aria-hidden />
              {count > 0 && <span className="badge">{count}</span>}
            </span>
            {label}
          </a>
        );
      })}
    </nav>
  );
}
