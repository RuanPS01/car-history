import { describe, expect, it } from 'vitest';
import { emptyFields, fillBlanks } from '../src/services/records';
import { NO_FILTER, describeFilter, filterRecords, isFiltered } from '../src/utils/filter';
import { record } from './helpers';

const rows = [
  record({ id: 'oleo', title: 'Troca de óleo', date: '2026-02-10', place: 'Auto Center São Jorge' }),
  record({ id: 'ipva', title: 'IPVA 2026', kind: 'imposto', date: '2026-01-05' }),
  record({
    id: 'freio',
    title: 'Revisão',
    date: '2025-06-01',
    items: [{ description: 'Pastilha de freio', type: 'peca', quantity: 1, amount: 9000 }],
  }),
];
const ids = (patch: Partial<typeof NO_FILTER>) => filterRecords(rows, { ...NO_FILTER, ...patch }).map((r) => r.id);

describe('filtro do histórico', () => {
  it('sem recorte, traz tudo', () => {
    expect(ids({})).toEqual(['oleo', 'ipva', 'freio']);
    expect(isFiltered({ ...NO_FILTER, query: '  ' })).toBe(false);
  });

  it('combina tipo e período, com as pontas incluídas', () => {
    expect(ids({ kinds: ['manutencao'], from: '2026-01-01' })).toEqual(['oleo']);
    expect(ids({ from: '2026-01-05', to: '2026-02-10' })).toEqual(['oleo', 'ipva']);
  });

  it('busca sem acento, em qualquer ordem, também nas peças e na oficina', () => {
    expect(ids({ query: 'OLEO troca' })).toEqual(['oleo']);
    expect(ids({ query: 'sao jorge' })).toEqual(['oleo']);
    expect(ids({ query: 'freio' })).toEqual(['freio']);
    expect(ids({ query: 'freio jorge' })).toEqual([]);
  });

  it('descreve o recorte para quem recebe o PDF', () => {
    expect(describeFilter({ kinds: ['manutencao', 'multa'], from: '2026-01-01', to: null, query: 'óleo' })).toBe(
      'a partir de 01/01/2026; manutenção, multa; com "óleo"',
    );
  });
});

describe('completar com IA', () => {
  it('só preenche o que estava vazio', () => {
    const typed = { ...emptyFields('2026-02-10'), title: 'Óleo', amount: 34500 };
    const read = { ...emptyFields('2026-02-11'), kind: 'multa' as const, title: 'Outro', amount: 1, km: 48200, place: 'Oficina' };
    expect(fillBlanks(typed, read)).toMatchObject({
      kind: 'manutencao',
      title: 'Óleo',
      date: '2026-02-10',
      amount: 34500,
      km: 48200,
      place: 'Oficina',
    });
  });
});
