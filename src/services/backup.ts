/**
 * Cópia de segurança em um arquivo só (JSON com os arquivos em base64). É como
 * se leva o histórico do modo local para outro aparelho ou para o Firebase, e
 * o usuário não fica preso ao app.
 */
import { base64ToBytes, bytesToBase64, randomId } from '../utils/crypto';
import { RECORD_KINDS, type FileRef, type Session, type Vehicle, type VehicleRecord } from '../types';
import type { VehicleStore } from './store';

const FORMAT = 'car-history';
const VERSION = 1;

interface BackupFile {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  vehicle: Vehicle;
  records: VehicleRecord[];
  files: (FileRef & { data: string })[];
}

export class BackupError extends Error {}

export async function exportBackup(
  store: VehicleStore,
  session: Session,
  vehicle: Vehicle,
  records: VehicleRecord[],
  onProgress: (done: number, total: number) => void,
): Promise<Blob> {
  const refs = records.flatMap((r) => r.files);
  const files: BackupFile['files'] = [];
  for (const [i, ref] of refs.entries()) {
    onProgress(i, refs.length);
    const blob = await store.getFile(session, ref);
    files.push({ ...ref, data: bytesToBase64(new Uint8Array(await blob.arrayBuffer())) });
  }
  const backup: BackupFile = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    vehicle,
    records,
    files,
  };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

export function parseBackup(text: string): BackupFile {
  let data: BackupFile;
  try {
    data = JSON.parse(text) as BackupFile;
  } catch {
    throw new BackupError('Este arquivo não é uma cópia do Car History.');
  }
  const valid =
    data?.format === FORMAT &&
    Array.isArray(data.records) &&
    Array.isArray(data.files) &&
    data.records.every((r) => typeof r.id === 'string' && RECORD_KINDS.includes(r.kind) && Array.isArray(r.files));
  if (!valid) throw new BackupError('Este arquivo não é uma cópia do Car History.');
  if (data.version > VERSION) throw new BackupError('Esta cópia foi feita por uma versão mais nova do app.');
  return data;
}

/**
 * Traz os registros da cópia para o histórico aberto. O registro que já existe
 * (mesmo id) fica como está, então restaurar duas vezes não duplica nada.
 */
export async function restoreBackup(
  store: VehicleStore,
  session: Session,
  backup: BackupFile,
  existing: VehicleRecord[],
  vehicle: Vehicle | null,
  onProgress: (done: number, total: number) => void,
): Promise<{ added: number; skipped: number }> {
  const known = new Set(existing.map((r) => r.id));
  const incoming = backup.records.filter((r) => !known.has(r.id));
  const byId = new Map(backup.files.map((f) => [f.id, f]));
  for (const [i, record] of incoming.entries()) {
    onProgress(i, incoming.length);
    const files: FileRef[] = [];
    for (const ref of record.files) {
      const source = byId.get(ref.id);
      if (!source) continue;
      const bytes = base64ToBytes(source.data);
      const copy: FileRef = { id: randomId(), name: ref.name, mimeType: ref.mimeType, size: bytes.length };
      await store.putFile(session, copy, new Blob([bytes], { type: ref.mimeType }));
      files.push(copy);
    }
    await store.saveRecord(session, { ...record, files });
  }
  // Dados do veículo: a cópia só preenche o que está vazio aqui.
  if (vehicle) {
    const patch: Partial<Vehicle> = {};
    for (const key of ['makeModel', 'yearMade', 'yearModel', 'color', 'fuel', 'renavam', 'chassis', 'engine', 'notes'] as const) {
      if (!vehicle[key] && backup.vehicle?.[key]) patch[key] = backup.vehicle[key];
    }
    if (vehicle.km === null && backup.vehicle?.km != null) {
      patch.km = backup.vehicle.km;
      patch.kmDate = backup.vehicle.kmDate;
    }
    if (Object.keys(patch).length > 0) await store.saveVehicle(session, patch);
  }
  return { added: incoming.length, skipped: backup.records.length - incoming.length };
}
