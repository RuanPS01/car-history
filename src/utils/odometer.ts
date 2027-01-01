/**
 * O que dá para saber do hodômetro a partir dos registros: a quilometragem
 * atual, o ritmo de uso e se um número lido no documento faz sentido.
 */
import { addDays, daysBetween, formatDay } from './dates';
import { formatKm } from './money';
import type { Vehicle, VehicleRecord } from '../types';

export interface KmReading {
  date: string;
  km: number;
  recordId: string | null;
}

/** Todas as leituras conhecidas, da mais antiga para a mais nova. */
export function kmReadings(vehicle: Vehicle | null, records: VehicleRecord[]): KmReading[] {
  const out: KmReading[] = records
    .filter((r) => r.km !== null)
    .map((r) => ({ date: r.date, km: r.km as number, recordId: r.id }));
  if (vehicle?.km != null && vehicle.kmDate) {
    out.push({ date: vehicle.kmDate, km: vehicle.km, recordId: null });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
}

/** A leitura mais recente; no mesmo dia, a maior. */
export function currentKm(readings: KmReading[]): KmReading | null {
  return readings.at(-1) ?? null;
}

/** Menos que isso, uma viagem longa entre duas notas vira "ritmo de uso". */
const MIN_SPAN_DAYS = 30;

/** Quilômetros por dia no último ano de leituras, ou null sem base para dizer. */
export function kmPerDay(readings: KmReading[]): number | null {
  const last = readings.at(-1);
  if (!last) return null;
  const from = addDays(last.date, -365);
  const first = readings.find((r) => r.date >= from) ?? last;
  const days = daysBetween(first.date, last.date);
  if (days < MIN_SPAN_DAYS || last.km <= first.km) return null;
  return (last.km - first.km) / days;
}

/** Dia em que o carro deve chegar a `km`, no ritmo atual. Null sem ritmo conhecido. */
export function estimateKmDate(readings: KmReading[], km: number): string | null {
  const rate = kmPerDay(readings);
  const last = currentKm(readings);
  if (rate === null || !last) return null;
  const days = Math.max(0, Math.ceil((km - last.km) / rate));
  // Previsão de mais de dez anos não informa nada, só parece errada.
  return days > 3650 ? null : addDays(last.date, days);
}

/**
 * O hodômetro só anda para a frente: um número menor que o de um registro
 * anterior, ou maior que o de um posterior, quase sempre é leitura errada de
 * um dígito. Devolve a frase do conflito, ou null.
 */
export function kmConflict(readings: KmReading[], date: string, km: number, ignoreId?: string): string | null {
  const others = readings.filter((r) => r.recordId === null || r.recordId !== ignoreId);
  const before = others.filter((r) => r.date < date && r.km > km).at(-1);
  if (before) {
    return `Em ${formatDay(before.date)} o carro já tinha ${formatKm(before.km)} km. Confira o número.`;
  }
  const after = others.find((r) => r.date > date && r.km < km);
  if (after) {
    return `Em ${formatDay(after.date)}, depois desta data, o carro tinha ${formatKm(after.km)} km. Confira o número.`;
  }
  return null;
}
