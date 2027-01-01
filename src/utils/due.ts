/**
 * Avisos: o que vence por data ou por quilometragem. Nasce dos próprios
 * registros (`dueDate` e `dueKm`), não há cadastro de lembrete à parte.
 */
import { daysBetween } from './dates';
import { currentKm, estimateKmDate, kmReadings } from './odometer';
import type { RecordFields, Vehicle, VehicleRecord } from '../types';

export type DueStatus = 'overdue' | 'soon' | 'later';

export interface DueItem {
  record: VehicleRecord;
  status: DueStatus;
  /** Dias até a data; negativo é atraso. */
  days: number | null;
  /** Quilômetros até o limite, contados da última leitura; negativo é atraso. */
  kmLeft: number | null;
  /** Quando o carro deve chegar ao limite de km, no ritmo atual. */
  kmDate: string | null;
}

export const SOON_DAYS = 30;
export const SOON_KM = 1000;

export function hasDue(r: Pick<RecordFields, 'dueDate' | 'dueKm'>): boolean {
  return r.dueDate !== null || r.dueKm !== null;
}

/** Avisos em aberto, do mais urgente para o mais distante. */
export function listDue(records: VehicleRecord[], vehicle: Vehicle | null, today: string): DueItem[] {
  const readings = kmReadings(vehicle, records);
  const now = currentKm(readings);
  const items = records
    .filter((r) => hasDue(r) && !r.dueDone)
    .map((record): DueItem => {
      const days = record.dueDate ? daysBetween(today, record.dueDate) : null;
      const kmLeft = record.dueKm !== null && now ? record.dueKm - now.km : null;
      const kmDate = record.dueKm !== null ? estimateKmDate(readings, record.dueKm) : null;
      const kmDays = kmDate ? daysBetween(today, kmDate) : null;
      // "O que vier primeiro": vale o limite mais próximo dos dois.
      let status: DueStatus = 'later';
      if ((days !== null && days < 0) || (kmLeft !== null && kmLeft <= 0)) status = 'overdue';
      else if (
        (days !== null && days <= SOON_DAYS) ||
        (kmLeft !== null && kmLeft <= SOON_KM) ||
        (kmDays !== null && kmDays <= SOON_DAYS)
      ) {
        status = 'soon';
      }
      return { record, status, days, kmLeft, kmDate };
    });
  const rank: Record<DueStatus, number> = { overdue: 0, soon: 1, later: 2 };
  const when = (i: DueItem) => i.record.dueDate ?? i.kmDate ?? '9999-12-31';
  return items.sort((a, b) => rank[a.status] - rank[b.status] || when(a).localeCompare(when(b)));
}

/** Palavras que dizem do que se trata, sem acento e sem as que servem para tudo. */
function subjectWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/s$/, ''));
}
const STOP = new Set(['troca', 'das', 'dos', 'com', 'para', 'novo', 'nova', 'servico', 'servicos', 'pagamento', 'parcela', 'manutencao', 'revisao', 'carro', 'veiculo']);

/**
 * Avisos em aberto que um registro novo pode ter resolvido: do mesmo tipo e
 * criados antes dele. A troca de óleo de hoje encerra o aviso da anterior, e
 * sem esta ligação ele ficaria vencido para sempre.
 *
 * `likely` já vem marcado na tela: o assunto é o mesmo. Os outros aparecem
 * desmarcados, porque a revisão geral pode ou não ter incluído aquele item.
 */
export function resolvableDues(
  fields: RecordFields,
  records: VehicleRecord[],
  selfId?: string,
): { record: VehicleRecord; likely: boolean }[] {
  const words = new Set(subjectWords(`${fields.title} ${fields.items.map((i) => i.description).join(' ')}`));
  return records
    .filter(
      (r) => r.id !== selfId && r.kind === fields.kind && hasDue(r) && !r.dueDone && r.date < fields.date,
    )
    .map((record) => {
      const subject = subjectWords(record.title);
      return { record, likely: subject.length > 0 && subject.every((w) => words.has(w)) };
    })
    .sort((a, b) => Number(b.likely) - Number(a.likely));
}
