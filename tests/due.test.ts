import { describe, expect, it } from 'vitest';
import { listDue, resolvableDues } from '../src/utils/due';
import { currentKm, estimateKmDate, kmConflict, kmPerDay, kmReadings } from '../src/utils/odometer';
import { emptyFields, findDuplicate, sortRecords, totalsByYear } from '../src/services/records';
import { record, vehicle } from './helpers';

const TODAY = '2026-06-30';

describe('hodômetro', () => {
  const records = [
    record({ id: 'a', date: '2026-01-01', km: 40_000 }),
    record({ id: 'b', date: '2026-04-11', km: 45_000 }),
  ];
  it('soma a leitura informada à mão com as dos registros', () => {
    const readings = kmReadings(vehicle({ km: 47_000, kmDate: '2026-06-01' }), records);
    expect(currentKm(readings)?.km).toBe(47_000);
  });
  it('calcula o ritmo e prevê a data', () => {
    const readings = kmReadings(null, records);
    expect(kmPerDay(readings)).toBe(50);
    expect(estimateKmDate(readings, 50_000)).toBe('2026-07-20');
  });
  it('não inventa ritmo com uma leitura só ou com intervalo curto', () => {
    expect(kmPerDay(kmReadings(null, [records[0]]))).toBeNull();
    expect(kmPerDay(kmReadings(null, [records[0], record({ date: '2026-01-05', km: 41_000 })]))).toBeNull();
  });
  it('aponta o número que faria o hodômetro andar para trás', () => {
    const readings = kmReadings(null, records);
    expect(kmConflict(readings, '2026-05-01', 4_600)).toContain('45.000');
    expect(kmConflict(readings, '2026-02-01', 90_000)).toContain('45.000');
    expect(kmConflict(readings, '2026-05-01', 46_000)).toBeNull();
    // O próprio registro em edição não conflita com ele mesmo.
    expect(kmConflict(readings, '2026-04-11', 44_000, 'b')).toBeNull();
  });
});

describe('avisos', () => {
  it('classifica por data e por quilometragem, o que vier primeiro', () => {
    const records = [
      record({ id: 'vencido', date: '2026-01-01', dueDate: '2026-06-29' }),
      record({ id: 'hoje', date: '2026-01-01', dueDate: TODAY }),
      record({ id: 'longe', date: '2026-01-01', dueDate: '2027-06-01' }),
      record({ id: 'km', date: '2026-06-01', km: 50_000, dueKm: 50_800, dueDate: '2027-06-01' }),
      record({ id: 'resolvido', date: '2026-01-01', dueDate: '2026-01-02', dueDone: true }),
      record({ id: 'sem', date: '2026-01-01' }),
    ];
    const due = listDue(records, null, TODAY);
    expect(due.map((d) => [d.record.id, d.status])).toEqual([
      ['vencido', 'overdue'],
      ['hoje', 'soon'],
      ['km', 'soon'],
      ['longe', 'later'],
    ]);
  });
  it('sugere encerrar o aviso da troca anterior', () => {
    const old = record({ id: 'oleo', date: '2026-01-01', title: 'Troca de óleo e filtro', dueKm: 50_000 });
    const belt = record({ id: 'correia', date: '2026-01-01', title: 'Correia dentada', dueKm: 90_000 });
    const insurance = record({ id: 'seguro', kind: 'seguro', date: '2026-01-01', dueDate: '2027-01-01' });
    const next = {
      ...emptyFields('2026-06-01'),
      title: 'Troca de óleo',
      items: [{ description: 'Filtros de óleo', type: 'peca' as const, quantity: 1, amount: null }],
    };
    const found = resolvableDues(next, [belt, old, insurance]);
    expect(found.map((f) => [f.record.id, f.likely])).toEqual([
      ['oleo', true],
      ['correia', false],
    ]);
  });
});

describe('registros', () => {
  it('ordena por data e, no mesmo dia, pelo cadastro', () => {
    const a = record({ id: 'a', date: '2026-01-01', createdAt: 1 });
    const b = record({ id: 'b', date: '2026-01-01', createdAt: 2 });
    const c = record({ id: 'c', date: '2026-02-01', createdAt: 0 });
    expect(sortRecords([a, b, c]).map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });
  it('reconhece o mesmo documento pelo valor no dia ou pelo número', () => {
    const saved = record({ date: '2026-01-10', amount: 38990, docNumber: 'NF 1234' });
    expect(findDuplicate({ ...emptyFields('2026-01-10'), amount: 38990 }, [saved])).toBe(saved);
    expect(findDuplicate({ ...emptyFields('2026-02-10'), docNumber: 'nf-1234' }, [saved])).toBe(saved);
    expect(findDuplicate({ ...emptyFields('2026-01-10') }, [saved])).toBeNull();
  });
  it('soma os gastos por ano e por tipo', () => {
    const totals = totalsByYear([
      record({ date: '2025-03-01', amount: 10_000 }),
      record({ date: '2026-03-01', amount: 5_000 }),
      record({ date: '2026-04-01', amount: 90_000, kind: 'imposto' }),
      record({ date: '2026-05-01' }),
    ]);
    expect(totals[0]).toEqual({
      year: '2026',
      total: 95_000,
      count: 3,
      byKind: [
        { kind: 'imposto', total: 90_000 },
        { kind: 'manutencao', total: 5_000 },
      ],
    });
    expect(totals[1].year).toBe('2025');
  });
});
