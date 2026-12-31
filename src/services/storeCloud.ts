/**
 * Persistência no Firebase: Authentication para a senha e Firestore para os
 * dados e os arquivos. Não há servidor próprio.
 *
 * A placa é pública (qualquer um lê na rua), então ela não pode ser a única
 * coisa entre um curioso e os documentos do carro. Cada histórico é uma conta
 * do Firebase Auth: a senha é conferida no servidor do Google, com limite de
 * tentativas, e as regras do Firestore só liberam o caminho do próprio uid.
 *
 * Os arquivos ficam no Firestore, em pedaços, e não no Cloud Storage, porque o
 * Storage exige o plano pago. Ver docs/06-banco-de-dados.md.
 */
import { deleteApp, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import {
  Bytes,
  clearIndexedDbPersistence,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  terminate,
  waitForPendingWrites,
  writeBatch,
} from 'firebase/firestore';
import { emptyVehicle, MIN_PASSWORD, StoreError, type StoreErrorCode, type VehicleStore } from './store';
import type { FileRef, Session, Vehicle, VehicleRecord } from '../types';

/**
 * O Firebase Auth pede um e-mail, e aqui a conta é a placa. `example.com` é
 * reservado pela IANA e não recebe mensagem: com um domínio de verdade, o dono
 * dele poderia pedir a redefinição da senha e tomar qualquer histórico.
 */
const EMAIL_DOMAIN = 'placa.example.com';

/** O documento do Firestore vai até 1 MiB; sobra folga para os outros campos. */
const CHUNK_BYTES = 900_000;

/** Depois disso a gravação é tratada como "na fila": o SDK envia quando der. */
const WRITE_GRACE_MS = 12_000;

function plateEmail(plate: string): string {
  return `${plate.toLowerCase()}@${EMAIL_DOMAIN}`;
}

function toSession(user: User): Session {
  return { vehicleId: user.uid, plate: (user.email ?? '').split('@')[0].toUpperCase() };
}

function asStoreError(err: unknown): StoreError {
  if (err instanceof StoreError) return err;
  const code = String((err as { code?: unknown } | null)?.code ?? '');
  const map: [RegExp, StoreErrorCode][] = [
    [/invalid-credential|wrong-password|user-not-found|invalid-login/, 'credential'],
    [/email-already-in-use/, 'taken'],
    [/weak-password/, 'password'],
    [/network-request-failed|unavailable/, 'network'],
    [/permission-denied/, 'permission'],
    [/too-many-requests/, 'busy'],
    [/resource-exhausted/, 'full'],
  ];
  return new StoreError(map.find(([re]) => re.test(code))?.[1] ?? 'unknown');
}

async function guard<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (err) {
    throw asStoreError(err);
  }
}

export function createCloudStore(): VehicleStore {
  const env = import.meta.env;
  const options: FirebaseOptions = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  const app = initializeApp(options);
  // `initializeAuth` no lugar de `getAuth`: sem o popup de login social o
  // pacote fica menor, e aqui só existe e-mail e senha.
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const emulator = env.VITE_FIREBASE_EMULATOR as string | undefined;
  if (emulator) {
    connectAuthEmulator(auth, `http://${emulator}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emulator, 8080);
  }

  const lateListeners = new Set<() => void>();

  const vehicleRef = (s: Session) => doc(db, 'vehicles', s.vehicleId);
  const recordsRef = (s: Session) => collection(db, 'vehicles', s.vehicleId, 'records');
  const filesRef = (s: Session) => collection(db, 'vehicles', s.vehicleId, 'files');
  const chunksRef = (s: Session, fileId: string) =>
    collection(db, 'vehicles', s.vehicleId, 'files', fileId, 'chunks');

  /**
   * Sem rede, a promessa de gravação do Firestore só resolve quando a conexão
   * volta, embora o dado já esteja guardado no aparelho. Esperar por ela
   * travaria a tela em "Salvando" dentro de uma oficina sem sinal.
   */
  async function write(work: Promise<unknown>): Promise<void> {
    let settled = false;
    const tracked = work.then(
      () => {
        settled = true;
      },
      (err: unknown) => {
        if (settled) lateListeners.forEach((l) => l());
        settled = true;
        throw asStoreError(err);
      },
    );
    const grace = new Promise<void>((resolve) => {
      setTimeout(resolve, navigator.onLine ? WRITE_GRACE_MS : 0);
    });
    try {
      await Promise.race([tracked, grace]);
    } finally {
      // A partir daqui a tela já seguiu: falha só chega pelo ouvinte.
      settled = true;
      tracked.catch(() => undefined);
    }
  }

  async function reauthenticate(password: string): Promise<User> {
    const user = auth.currentUser;
    if (!user?.email) throw new StoreError('credential');
    await guard(reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password)));
    return user;
  }

  async function removeFile(session: Session, fileId: string): Promise<void> {
    const chunks = await getDocs(chunksRef(session, fileId));
    const batch = writeBatch(db);
    chunks.forEach((c) => batch.delete(c.ref));
    batch.delete(doc(filesRef(session), fileId));
    await batch.commit();
  }

  return {
    mode: 'cloud',

    async restore() {
      await auth.authStateReady();
      return auth.currentUser ? toSession(auth.currentUser) : null;
    },

    async open(plate, password) {
      const { user } = await guard(signInWithEmailAndPassword(auth, plateEmail(plate), password));
      const session = toSession(user);
      // Conta criada cuja primeira gravação falhou (regras não publicadas,
      // queda de rede): completa agora, senão o histórico abriria vazio.
      const snap = await guard(getDoc(vehicleRef(session)));
      if (!snap.exists()) await guard(setDoc(vehicleRef(session), emptyVehicle(plate)));
      return session;
    },

    async create(plate, password) {
      if (password.length < MIN_PASSWORD) throw new StoreError('password');
      const { user } = await guard(createUserWithEmailAndPassword(auth, plateEmail(plate), password));
      const session = toSession(user);
      await guard(setDoc(vehicleRef(session), emptyVehicle(plate)));
      return session;
    },

    async close() {
      const flushed = await Promise.race([
        waitForPendingWrites(db).then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5000)),
      ]);
      await signOut(auth);
      await terminate(db);
      // Em computador emprestado, sair precisa apagar a cópia local. Só não
      // apaga quando ainda há gravação esperando rede, que seria perdida.
      if (flushed) await clearIndexedDbPersistence(db).catch(() => undefined);
      await deleteApp(app);
    },

    async changePassword(_session, current, next) {
      if (next.length < MIN_PASSWORD) throw new StoreError('password');
      const user = await reauthenticate(current);
      await guard(updatePassword(user, next));
    },

    async destroy(session, password) {
      const user = await reauthenticate(password);
      await guard(
        (async () => {
          for (const f of (await getDocs(filesRef(session))).docs) await removeFile(session, f.id);
          for (const r of (await getDocs(recordsRef(session))).docs) await deleteDoc(r.ref);
          await deleteDoc(vehicleRef(session));
          await deleteUser(user);
        })(),
      );
    },

    watchVehicle: (session, onData, onError) =>
      onSnapshot(
        vehicleRef(session),
        (snap) => onData(snap.exists() ? (snap.data() as Vehicle) : null),
        (err) => onError(asStoreError(err)),
      ),

    watchRecords: (session, onData, onError) =>
      onSnapshot(
        recordsRef(session),
        (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Omit<VehicleRecord, 'id'>), id: d.id }))),
        (err) => onError(asStoreError(err)),
      ),

    saveVehicle: (session, patch) =>
      write(setDoc(vehicleRef(session), { ...patch, updatedAt: Date.now() }, { merge: true })),

    saveRecord(session, record) {
      const { id, ...data } = record;
      return write(setDoc(doc(recordsRef(session), id), data));
    },

    deleteRecord: (session, id) => write(deleteDoc(doc(recordsRef(session), id))),

    async putFile(session, ref, blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const total = Math.max(1, Math.ceil(bytes.length / CHUNK_BYTES));
      const work: Promise<unknown>[] = [
        setDoc(doc(filesRef(session), ref.id), {
          name: ref.name,
          mimeType: ref.mimeType,
          size: bytes.length,
          chunks: total,
          createdAt: Date.now(),
        }),
      ];
      for (let i = 0; i < total; i++) {
        const part = bytes.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
        work.push(
          setDoc(doc(chunksRef(session, ref.id), String(i).padStart(3, '0')), { data: Bytes.fromUint8Array(part) }),
        );
      }
      await write(Promise.all(work));
    },

    async getFile(session, ref: FileRef) {
      return guard(
        (async () => {
          const snap = await getDocs(chunksRef(session, ref.id));
          // O id do pedaço é o número com zeros à esquerda: a ordem do texto é a ordem do arquivo.
          const parts = snap.docs
            .sort((a, b) => a.id.localeCompare(b.id))
            .map((d) => (d.data().data as Bytes).toUint8Array() as Uint8Array<ArrayBuffer>);
          const size = parts.reduce((sum, p) => sum + p.length, 0);
          // Pedaço faltando (sem rede, o cache pode ter só parte) viraria um
          // arquivo corrompido em silêncio.
          if (size !== ref.size) throw new StoreError(navigator.onLine ? 'unknown' : 'network');
          return new Blob(parts, { type: ref.mimeType });
        })(),
      );
    },

    deleteFile: (session, fileId) => write(removeFile(session, fileId)),

    onLateFailure(listener) {
      lateListeners.add(listener);
      return () => lateListeners.delete(listener);
    },
  };
}
