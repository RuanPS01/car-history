import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { exportBackup, parseBackup, restoreBackup } from '../src/services/backup';
import { persistRecord, removeRecord } from '../src/services/records';
import type { VehicleStore } from '../src/services/store';
import { createLocalStore } from '../src/services/storeLocal';
import { idbGet } from '../src/utils/idb';
import type { PageFile, Session, Vehicle, VehicleRecord } from '../src/types';
import { emptyFields } from '../src/services/records';

const memory = new Map<string, string>();
beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => memory.set(k, v),
      removeItem: (k: string) => memory.delete(k),
    },
  });
});

function recordsOf(store: VehicleStore, s: Session): Promise<VehicleRecord[]> {
  return new Promise((resolve, reject) => {
    const stop = store.watchRecords(s, (r) => (resolve(r), queueMicrotask(() => stop())), reject);
  });
}
function vehicleOf(store: VehicleStore, s: Session): Promise<Vehicle | null> {
  return new Promise((resolve, reject) => {
    const stop = store.watchVehicle(s, (v) => (resolve(v), queueMicrotask(() => stop())), reject);
  });
}
const pdf = (content: string): PageFile => ({
  id: 'p',
  name: 'nota.pdf',
  mimeType: 'application/pdf',
  blob: new Blob([content], { type: 'application/pdf' }),
  url: '',
});

describe('modo local', () => {
  it('abre só com a senha certa e não deixa criar por cima', async () => {
    const store = createLocalStore();
    await expect(store.create('AAA0A00', 'curta')).rejects.toMatchObject({ code: 'password' });
    await store.create('AAA0A00', 'senha-boa-1');
    await expect(store.create('AAA0A00', 'outra-senha')).rejects.toMatchObject({ code: 'taken' });
    await expect(store.open('AAA0A00', 'errada-123')).rejects.toMatchObject({ code: 'credential' });
    await expect(store.open('ZZZ0A00', 'senha-boa-1')).rejects.toMatchObject({ code: 'credential' });
    const s = await store.open('AAA0A00', 'senha-boa-1');
    await store.changePassword(s, 'senha-boa-1', 'senha-nova-2');
    await expect(store.open('AAA0A00', 'senha-boa-1')).rejects.toMatchObject({ code: 'credential' });
    expect(await store.restore()).toEqual({ vehicleId: 'AAA0A00', plate: 'AAA0A00' });
    // A senha e o sal não saem do serviço.
    expect(Object.keys((await vehicleOf(store, s)) ?? {})).not.toContain('passwordHash');
  });

  it('grava, edita e apaga o registro junto com os arquivos', async () => {
    const store = createLocalStore();
    const s = await store.create('BBB0B00', 'senha-boa-1');
    const fields = { ...emptyFields('2026-01-01'), title: ' Revisão ', items: [{ description: ' ', type: 'peca' as const, quantity: null, amount: 1 }] };
    const saved = await persistRecord(store, s, { fields, keep: [], added: [pdf('um'), pdf('dois')], source: 'ai', model: 'm' });
    expect(saved).toMatchObject({ title: 'Revisão', items: [] });
    expect(await (await store.getFile(s, saved.files[1])).text()).toBe('dois');

    const edited = await persistRecord(store, s, {
      existing: saved, fields: { ...fields, title: 'Outra' }, keep: [saved.files[1]], added: [], source: 'ai', model: 'm',
    });
    expect(edited).toMatchObject({ id: saved.id, createdAt: saved.createdAt, title: 'Outra' });
    await expect(store.getFile(s, saved.files[0])).rejects.toThrow();

    await removeRecord(store, s, edited);
    expect(await recordsOf(store, s)).toEqual([]);
    await expect(store.getFile(s, saved.files[1])).rejects.toThrow();
  });

  it('leva o histórico para outro lugar pela cópia, sem duplicar', async () => {
    const store = createLocalStore();
    const from = await store.create('CCC0C00', 'senha-boa-1');
    await store.saveVehicle(from, { makeModel: 'VW/GOL', color: 'PRATA' });
    await persistRecord(store, from, { fields: { ...emptyFields('2026-01-01'), title: 'A' }, keep: [], added: [pdf('conteúdo')], source: 'manual', model: '' });
    const vehicle = (await vehicleOf(store, from)) as Vehicle;
    const blob = await exportBackup(store, from, vehicle, await recordsOf(store, from), () => undefined);
    const backup = parseBackup(await blob.text());

    const to = await store.create('DDD0D00', 'senha-boa-1');
    await store.saveVehicle(to, { color: 'AZUL' });
    const target = await vehicleOf(store, to);
    expect(await restoreBackup(store, to, backup, [], target, () => undefined)).toEqual({ added: 1, skipped: 0 });
    const [copied] = await recordsOf(store, to);
    expect(await (await store.getFile(to, copied.files[0])).text()).toBe('conteúdo');
    expect(await vehicleOf(store, to)).toMatchObject({ plate: 'DDD0D00', makeModel: 'VW/GOL', color: 'AZUL' });
    expect(await restoreBackup(store, to, backup, [copied], target, () => undefined)).toEqual({ added: 0, skipped: 1 });
    expect(() => parseBackup('{"a":1}')).toThrow('não é uma cópia');
  });

  it('exclui tudo do veículo, e só dele', async () => {
    const store = createLocalStore();
    const other = await store.create('EEE0E00', 'senha-boa-1');
    const keep = await persistRecord(store, other, { fields: { ...emptyFields('2026-01-01'), title: 'Fica' }, keep: [], added: [pdf('x')], source: 'manual', model: '' });
    const s = await store.create('EEE0E01', 'senha-boa-1');
    const gone = await persistRecord(store, s, { fields: { ...emptyFields('2026-01-01'), title: 'Some' }, keep: [], added: [pdf('y')], source: 'manual', model: '' });
    await expect(store.destroy(s, 'errada-123')).rejects.toMatchObject({ code: 'credential' });
    await store.destroy(s, 'senha-boa-1');
    expect(await idbGet('vehicles', 'EEE0E01')).toBeUndefined();
    await expect(store.getFile(s, gone.files[0])).rejects.toThrow();
    expect(await recordsOf(store, s)).toEqual([]);
    expect((await recordsOf(store, other)).map((r) => r.id)).toEqual([keep.id]);
  });
});
