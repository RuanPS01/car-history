/**
 * Modo local: tudo no IndexedDB deste navegador. Serve para usar o app sem
 * criar projeto no Firebase e para desenvolver. A senha separa os históricos
 * dentro do aparelho; ela não cifra os arquivos (ver docs/06-banco-de-dados.md).
 */
import { hashPassword, newSalt } from '../utils/crypto';
import { idbDelete, idbDeleteVehicle, idbGet, idbListByVehicle, idbPut } from '../utils/idb';
import { emptyVehicle, MIN_PASSWORD, StoreError, type VehicleStore } from './store';
import type { Session, Vehicle, VehicleRecord } from '../types';

const SESSION_KEY = 'car-history.local-session';

interface LocalVehicle extends Vehicle {
  id: string;
  salt: string;
  passwordHash: string;
}

type Listener = () => void;

function asStoreError(err: unknown): StoreError {
  if (err instanceof StoreError) return err;
  const quota = err instanceof DOMException && err.name === 'QuotaExceededError';
  return new StoreError(quota ? 'full' : 'unknown');
}

export function createLocalStore(): VehicleStore {
  // Assinaturas em memória: uma gravação relê e avisa quem está olhando.
  const listeners = new Map<string, Set<Listener>>();
  const notify = (channel: string) => listeners.get(channel)?.forEach((l) => l());

  function watch(channel: string, listener: Listener) {
    const set = listeners.get(channel) ?? new Set<Listener>();
    listeners.set(channel, set.add(listener));
    listener();
    return () => {
      set.delete(listener);
    };
  }

  async function verify(vehicleId: string, password: string): Promise<LocalVehicle> {
    const found = await idbGet<LocalVehicle>('vehicles', vehicleId);
    if (!found || (await hashPassword(password, found.salt)) !== found.passwordHash) {
      throw new StoreError('credential');
    }
    return found;
  }

  function begin(plate: string): Session {
    localStorage.setItem(SESSION_KEY, plate);
    return { vehicleId: plate, plate };
  }

  async function write(work: () => Promise<unknown>, channel?: string) {
    try {
      await work();
    } catch (err) {
      throw asStoreError(err);
    }
    if (channel) notify(channel);
  }

  return {
    mode: 'local',

    async restore() {
      const plate = localStorage.getItem(SESSION_KEY);
      if (!plate || !(await idbGet('vehicles', plate))) return null;
      return { vehicleId: plate, plate };
    },

    async open(plate, password) {
      await verify(plate, password);
      return begin(plate);
    },

    async create(plate, password) {
      if (password.length < MIN_PASSWORD) throw new StoreError('password');
      if (await idbGet('vehicles', plate)) throw new StoreError('taken');
      const salt = newSalt();
      const doc: LocalVehicle = {
        ...emptyVehicle(plate),
        id: plate,
        salt,
        passwordHash: await hashPassword(password, salt),
      };
      await write(() => idbPut('vehicles', doc));
      // Sem isto o navegador pode apagar os dados quando faltar espaço.
      void navigator.storage?.persist?.();
      return begin(plate);
    },

    async close() {
      localStorage.removeItem(SESSION_KEY);
    },

    async changePassword(session, current, next) {
      if (next.length < MIN_PASSWORD) throw new StoreError('password');
      const doc = await verify(session.vehicleId, current);
      const salt = newSalt();
      await write(async () => idbPut('vehicles', { ...doc, salt, passwordHash: await hashPassword(next, salt) }));
    },

    async destroy(session, password) {
      await verify(session.vehicleId, password);
      await write(() => idbDeleteVehicle(session.vehicleId));
      localStorage.removeItem(SESSION_KEY);
    },

    watchVehicle(session, onData, onError) {
      return watch(`v:${session.vehicleId}`, () => {
        idbGet<LocalVehicle>('vehicles', session.vehicleId).then((doc) => {
          if (!doc) return onData(null);
          const { id: _id, salt: _salt, passwordHash: _hash, ...vehicle } = doc;
          onData(vehicle);
        }, onError);
      });
    },

    watchRecords(session, onData, onError) {
      return watch(`r:${session.vehicleId}`, () => {
        idbListByVehicle<VehicleRecord & { vehicleId: string }>('records', session.vehicleId).then(
          (rows) => onData(rows.map(({ vehicleId: _v, ...record }) => record)),
          onError,
        );
      });
    },

    async saveVehicle(session, patch) {
      const doc = await idbGet<LocalVehicle>('vehicles', session.vehicleId);
      if (!doc) throw new StoreError('unknown');
      await write(
        () => idbPut('vehicles', { ...doc, ...patch, updatedAt: Date.now() }),
        `v:${session.vehicleId}`,
      );
    },

    saveRecord: (session, record) =>
      write(() => idbPut('records', { ...record, vehicleId: session.vehicleId }), `r:${session.vehicleId}`),

    deleteRecord: (session, id) =>
      write(() => idbDelete('records', [session.vehicleId, id]), `r:${session.vehicleId}`),

    putFile: (session, ref, blob) =>
      write(() => idbPut('files', { ...ref, vehicleId: session.vehicleId, blob })),

    async getFile(session, ref) {
      const row = await idbGet<{ blob: Blob }>('files', [session.vehicleId, ref.id]);
      if (!row) throw new StoreError('unknown');
      return row.blob;
    },

    deleteFile: (session, id) => write(() => idbDelete('files', [session.vehicleId, id])),

    // Aqui a gravação é confirmada na hora: não existe fila para falhar depois.
    onLateFailure: () => () => undefined,
  };
}
