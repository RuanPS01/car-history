/** Dinheiro é inteiro em centavos em todo o app. */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatBRL(cents: number): string {
  return BRL.format(cents / 100);
}

/** Digitação em campo de valor: só os dígitos contam, os dois últimos são centavos. */
export function digitsToCents(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 11);
  return digits === '' ? null : Number(digits);
}

/**
 * Valor vindo da IA, em centavos. O prompt pede número, mas o modelo às vezes
 * responde "R$ 1.234,56": com vírgula e ponto juntos, o último é o decimal.
 */
export function amountToCents(value: unknown): number | null {
  let num: number;
  if (typeof value === 'number') num = value;
  else if (typeof value === 'string') {
    let s = value.replace(/[^\d.,-]/g, '');
    if (!/\d/.test(s)) return null;
    const comma = s.lastIndexOf(',');
    const dot = s.lastIndexOf('.');
    if (comma > dot) s = s.replace(/\./g, '').replace(',', '.');
    else if (comma >= 0) s = s.replace(/,/g, '');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    num = Number(s);
  } else return null;
  if (!Number.isFinite(num) || num < 0 || num > 100_000_000) return null;
  return Math.round(num * 100);
}

const INT = new Intl.NumberFormat('pt-BR');

export function formatKm(km: number): string {
  return INT.format(km);
}

export function digitsToKm(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 7);
  return digits === '' ? null : Number(digits);
}
