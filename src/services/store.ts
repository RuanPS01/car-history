/**
 * Contrato da persistência. O app fala só com esta interface; quem grava é o
 * Firebase (`storeCloud.ts`) ou o próprio navegador (`storeLocal.ts`), e a
 * escolha é feita uma vez, pela presença da configuração do Firebase.
 */
import type { FileRef, Session, Vehicle, VehicleRecord } from '../types';

export type StoreErrorCode = 'credential' | 'taken' | 'password' | 'network' | 'permission' | 'busy' | 'full' | 'unknown';

const MESSAGES: Record<StoreErrorCode, string> = {
  credential: 'Placa ou senha não conferem.',
  taken: 'Esta placa já tem um histórico, e a senha informada não abre ele.',
  password: 'A senha precisa ter pelo menos 8 caracteres.',
  network: 'Sem conexão agora. Tente de novo quando a rede voltar.',
  permission:
    'O banco recusou a operação. Confira se as regras do Firestore deste repositório foram publicadas.',
  busy: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  full: 'Não há mais espaço para guardar arquivos.',
  unknown: 'Não foi possível concluir. Tente de novo.',
};

export class StoreError extends Error {
  constructor(readonly code: StoreErrorCode) {
    super(MESSAGES[code]);
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof StoreError ? err.message : MESSAGES.unknown;
}

export const MIN_PASSWORD = 8;

export type Unsubscribe = () => void;

export interface VehicleStore {
  /** `local` guarda só neste navegador, e a tela avisa isso. */
  readonly mode: 'cloud' | 'local';

  /** Histórico que ficou aberto neste aparelho, ou null. */
  restore(): Promise<Session | null>;
  open(plate: string, password: string): Promise<Session>;
  create(plate: string, password: string): Promise<Session>;
  close(): Promise<void>;
  /** Troca a senha; é também como se passa o histórico ao novo dono do carro. */
  changePassword(session: Session, current: string, next: string): Promise<void>;
  /** Apaga registros, arquivos, veículo e acesso. Pede a senha de novo. */
  destroy(session: Session, password: string): Promise<void>;

  watchVehicle(session: Session, onData: (v: Vehicle | null) => void, onError: (e: unknown) => void): Unsubscribe;
  watchRecords(session: Session, onData: (r: VehicleRecord[]) => void, onError: (e: unknown) => void): Unsubscribe;
  saveVehicle(session: Session, patch: Partial<Vehicle>): Promise<void>;
  saveRecord(session: Session, record: VehicleRecord): Promise<void>;
  deleteRecord(session: Session, recordId: string): Promise<void>;

  putFile(session: Session, ref: FileRef, blob: Blob): Promise<void>;
  getFile(session: Session, ref: FileRef): Promise<Blob>;
  deleteFile(session: Session, fileId: string): Promise<void>;

  /**
   * Gravação que ficou na fila (sem rede) e depois falhou de vez. Sem este
   * aviso o usuário acharia que está tudo guardado.
   */
  onLateFailure(listener: () => void): Unsubscribe;
}

export const firebaseConfigured = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID,
);

let loading: Promise<VehicleStore> | null = null;

/** Importação dinâmica: quem usa o modo local não baixa o SDK do Firebase. */
export function loadStore(): Promise<VehicleStore> {
  loading ??= firebaseConfigured
    ? import('./storeCloud').then((m) => m.createCloudStore())
    : import('./storeLocal').then((m) => m.createLocalStore());
  return loading;
}

export function emptyVehicle(plate: string, now = Date.now()): Vehicle {
  return {
    plate,
    makeModel: '',
    yearMade: '',
    yearModel: '',
    color: '',
    fuel: '',
    renavam: '',
    chassis: '',
    engine: '',
    km: null,
    kmDate: null,
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
}
