/**
 * IndexedDB em forma de promessa, só com o que o app usa. Três lojas do modo
 * local (veículos, registros e arquivos) e uma de chaves do aparelho.
 */
const DB_NAME = 'car-history';
const DB_VERSION = 1;

export type StoreName = 'vehicles' | 'records' | 'files' | 'keys';

let opening: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('vehicles', { keyPath: 'id' });
      // `vehicleId` como índice: um navegador pode guardar vários carros.
      db.createObjectStore('records', { keyPath: ['vehicleId', 'id'] }).createIndex('vehicleId', 'vehicleId');
      db.createObjectStore('files', { keyPath: ['vehicleId', 'id'] }).createIndex('vehicleId', 'vehicleId');
      db.createObjectStore('keys');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error ?? new Error('IndexedDB indisponível'));
    };
  });
  return opening;
}

/** Roda `work` em uma transação e só resolve quando ela foi confirmada no disco. */
async function run<T>(
  stores: StoreName[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const req = work(tx);
    tx.oncomplete = () => resolve((req ? req.result : undefined) as T);
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar'));
    tx.onabort = () => reject(tx.error ?? new Error('Gravação cancelada'));
  });
}

export function idbGet<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return run<T | undefined>([store], 'readonly', (tx) => tx.objectStore(store).get(key));
}

export function idbPut(store: StoreName, value: unknown, key?: IDBValidKey): Promise<unknown> {
  return run([store], 'readwrite', (tx) => tx.objectStore(store).put(value, key));
}

export function idbDelete(store: StoreName, key: IDBValidKey): Promise<unknown> {
  return run([store], 'readwrite', (tx) => tx.objectStore(store).delete(key));
}

export function idbListByVehicle<T>(store: 'records' | 'files', vehicleId: string): Promise<T[]> {
  return run<T[]>([store], 'readonly', (tx) => tx.objectStore(store).index('vehicleId').getAll(vehicleId));
}

/** Apaga o veículo e tudo o que é dele, em uma transação só. */
export function idbDeleteVehicle(vehicleId: string): Promise<unknown> {
  return run(['vehicles', 'records', 'files'], 'readwrite', (tx) => {
    tx.objectStore('vehicles').delete(vehicleId);
    for (const store of ['records', 'files'] as const) {
      const range = IDBKeyRange.bound([vehicleId], [vehicleId, []]);
      tx.objectStore(store).delete(range);
    }
  });
}
