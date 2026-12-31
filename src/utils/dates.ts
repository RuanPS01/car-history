/**
 * Datas do app são texto `AAAA-MM-DD`, sem hora e sem fuso: o dia da troca de
 * óleo é o mesmo em qualquer lugar. `new Date('2026-12-31')` é meia-noite em
 * UTC, que no Brasil ainda é dia 30, então a conta passa sempre por `toUtc`.
 */

const DAY_MS = 86_400_000;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function todayKey(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

function toUtc(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return new Date(toUtc(value)).toISOString().slice(0, 10) === value;
}

/** Data em ISO ou dd/mm/aaaa (como os documentos trazem). Null se não for data. */
export function parseDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(text);
  const iso = br
    ? `${br[3].length === 2 ? `20${br[3]}` : br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`
    : text.slice(0, 10);
  return isDay(iso) && Number(iso.slice(0, 4)) >= 1950 && Number(iso.slice(0, 4)) <= 2100 ? iso : null;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

export function addDays(day: string, days: number): string {
  return new Date(toUtc(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 31/12/2026 */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** 31 dez */
export function formatDayShort(day: string): string {
  const [, m, d] = day.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}

/** dez de 2026 */
export function formatMonth(day: string): string {
  const [y, m] = day.split('-');
  return `${MONTHS[Number(m) - 1]} de ${y}`;
}
