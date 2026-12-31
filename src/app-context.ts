/** O que toda tela do histórico aberto usa, para não atravessar cada componente. */
import { createContext, useContext } from 'react';
import type { VehicleStore } from './services/store';
import type { KmReading } from './utils/odometer';
import type { DueItem } from './utils/due';
import type { RecordFilter } from './utils/filter';
import type { AiConfig, Session, Vehicle, VehicleRecord } from './types';

export interface AppContextValue {
  store: VehicleStore;
  session: Session;
  vehicle: Vehicle | null;
  /** Do mais recente para o mais antigo. */
  records: VehicleRecord[];
  readings: KmReading[];
  due: DueItem[];
  /** O dia de hoje, `AAAA-MM-DD`. */
  today: string;
  /** Busca da linha do tempo. Mora aqui para sobreviver à ida a um registro e valer na exportação. */
  filter: RecordFilter;
  setFilter: (filter: RecordFilter) => void;
  ai: AiConfig;
  aiReady: boolean;
  setAi: (config: AiConfig) => Promise<void>;
  /** Mensagem curta no rodapé, que some sozinha. */
  flash: (message: string) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp fora do AppContext');
  return value;
}
