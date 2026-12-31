import { describe, expect, it } from 'vitest';
import { canonicalPlate, isPlate, legacyPlate, parsePlate, typePlate } from '../src/utils/plate';
import { amountToCents, digitsToCents, digitsToKm } from '../src/utils/money';
import { addDays, daysBetween, isDay, parseDay, todayKey } from '../src/utils/dates';

describe('placa', () => {
  it('converte a placa antiga para a Mercosul equivalente, e de volta', () => {
    expect(canonicalPlate('abc-1234')).toBe('ABC1C34');
    expect(canonicalPlate('ABC1C34')).toBe('ABC1C34');
    expect(canonicalPlate('ABC-9999')).toBe('ABC9J99');
    expect(legacyPlate('ABC1C34')).toBe('ABC-1234');
    // K não é número convertido: esta placa só existe no Mercosul.
    expect(legacyPlate('ABC1K34')).toBeNull();
  });
  it('filtra a digitação posição a posição', () => {
    expect(typePlate('abc-1d23')).toBe('ABC1D23');
    expect(typePlate('1abc')).toBe('ABC');
    expect(typePlate('abcd1234')).toBe('ABC1234');
    expect(typePlate('abc1d2345')).toBe('ABC1D23');
    expect(typePlate('abc1dd23')).toBe('ABC1D23');
  });
  it('reconhece só placa de verdade no texto do documento', () => {
    expect(parsePlate('ABC 1D23')).toBe('ABC1D23');
    expect(parsePlate('não consta')).toBeNull();
    expect(parsePlate(null)).toBeNull();
    expect(isPlate('ABC1D2')).toBe(false);
  });
});

describe('dinheiro e km', () => {
  it('lê o valor da IA em qualquer escrita', () => {
    expect(amountToCents(389.9)).toBe(38990);
    expect(amountToCents('R$ 1.234,56')).toBe(123456);
    expect(amountToCents('1,234.56')).toBe(123456);
    expect(amountToCents('1.234')).toBe(123400);
    expect(amountToCents('24,90')).toBe(2490);
    expect(amountToCents('sem valor')).toBeNull();
    expect(amountToCents(null)).toBeNull();
    expect(amountToCents(-5)).toBeNull();
  });
  it('lê a digitação', () => {
    expect(digitsToCents('R$ 12,34')).toBe(1234);
    expect(digitsToCents('')).toBeNull();
    expect(digitsToKm('45.210')).toBe(45210);
  });
});

describe('datas', () => {
  it('aceita ISO e o formato brasileiro, e recusa data impossível', () => {
    expect(parseDay('14/03/2026')).toBe('2026-03-14');
    expect(parseDay('4/3/26')).toBe('2026-03-04');
    expect(parseDay('2026-03-14T10:00:00')).toBe('2026-03-14');
    expect(parseDay('31/02/2026')).toBeNull();
    expect(parseDay('2026')).toBeNull();
    expect(isDay('2026-02-29')).toBe(false);
  });
  it('conta dias sem escorregar no fuso', () => {
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(todayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});
