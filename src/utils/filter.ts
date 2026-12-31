/** Recorte do histórico: a mesma regra na busca da tela e na exportação em PDF. */
import { formatDay } from './dates';
import { KIND_LABEL } from '../services/records';
import type { RecordKind, VehicleRecord } from '../types';

export interface RecordFilter {
  /** Vazio é todos os tipos. */
  kinds: RecordKind[];
  from: string | null;
  to: string | null;
  query: string;
}

export const NO_FILTER: RecordFilter = { kinds: [], from: null, to: null, query: '' };

export function isFiltered(f: RecordFilter): boolean {
  return f.kinds.length > 0 || f.from !== null || f.to !== null || f.query.trim() !== '';
}

/** Minúsculas e sem acento: quem procura "oleo" quer achar "óleo". */
function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function searchText(r: VehicleRecord): string {
  return normalize(
    [
      r.title,
      KIND_LABEL[r.kind],
      r.place,
      r.docNumber,
      r.notes,
      formatDay(r.date),
      ...r.items.map((i) => i.description),
      ...r.extras.flatMap((e) => [e.label, e.value]),
    ].join(' '),
  );
}

export function filterRecords(records: VehicleRecord[], f: RecordFilter): VehicleRecord[] {
  const words = normalize(f.query).split(/\s+/).filter(Boolean);
  return records.filter((r) => {
    if (f.kinds.length > 0 && !f.kinds.includes(r.kind)) return false;
    if ((f.from && r.date < f.from) || (f.to && r.date > f.to)) return false;
    if (words.length === 0) return true;
    const text = searchText(r);
    return words.every((w) => text.includes(w));
  });
}

/** O recorte em palavras, para quem recebe o PDF saber que não é o histórico inteiro. */
export function describeFilter(f: RecordFilter): string {
  const parts: string[] = [];
  if (f.from && f.to) parts.push(`de ${formatDay(f.from)} a ${formatDay(f.to)}`);
  else if (f.from) parts.push(`a partir de ${formatDay(f.from)}`);
  else if (f.to) parts.push(`até ${formatDay(f.to)}`);
  if (f.kinds.length > 0) parts.push(f.kinds.map((k) => KIND_LABEL[k].toLowerCase()).join(', '));
  if (f.query.trim()) parts.push(`com "${f.query.trim()}"`);
  return parts.join('; ');
}
