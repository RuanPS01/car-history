/** Regras dos registros: rótulos, valores iniciais, gravação com arquivos e totais. */
import { formatDay } from '../utils/dates';
import { makeCover } from '../utils/files';
import { formatKm } from '../utils/money';
import { randomId } from '../utils/crypto';
import type { VehicleStore } from './store';
import type {
  FileRef,
  ItemType,
  PageFile,
  RecordDraft,
  RecordFields,
  RecordKind,
  Session,
  VehicleFields,
  VehicleRecord,
} from '../types';

export const KIND_LABEL: Record<RecordKind, string> = {
  manutencao: 'Manutenção',
  documento: 'Documento',
  imposto: 'Imposto e taxa',
  multa: 'Multa',
  seguro: 'Seguro',
  vistoria: 'Vistoria',
  abastecimento: 'Abastecimento',
  outro: 'Outro',
};

/** Como chamar a data-limite de cada tipo: a mesma coluna tem nomes diferentes na vida real. */
export const DUE_LABEL: Record<RecordKind, string> = {
  manutencao: 'Próxima revisão ou troca',
  documento: 'Validade',
  imposto: 'Vencimento',
  multa: 'Vencimento',
  seguro: 'Fim da vigência',
  vistoria: 'Validade',
  abastecimento: 'Lembrar em',
  outro: 'Lembrar em',
};

export const PLACE_LABEL: Record<RecordKind, string> = {
  manutencao: 'Oficina ou loja',
  documento: 'Órgão emissor',
  imposto: 'Órgão',
  multa: 'Órgão autuador',
  seguro: 'Seguradora',
  vistoria: 'Empresa de vistoria',
  abastecimento: 'Posto',
  outro: 'Local ou empresa',
};

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  peca: 'Peça',
  servico: 'Serviço',
  taxa: 'Taxa',
  outro: 'Outro',
};

export const VEHICLE_LABEL: Record<keyof VehicleFields, string> = {
  makeModel: 'Marca, modelo e versão',
  yearMade: 'Ano de fabricação',
  yearModel: 'Ano do modelo',
  color: 'Cor',
  fuel: 'Combustível',
  renavam: 'Renavam',
  chassis: 'Chassi',
  engine: 'Motor',
};

/** "10/08/2026 ou 52.000 km"; vazio quando o registro não tem aviso. */
export function dueText(f: Pick<RecordFields, 'dueDate' | 'dueKm'>): string {
  return [f.dueDate && formatDay(f.dueDate), f.dueKm !== null && `${formatKm(f.dueKm)} km`].filter(Boolean).join(' ou ');
}

export function emptyFields(date: string): RecordFields {
  return {
    kind: 'manutencao',
    title: '',
    date,
    km: null,
    amount: null,
    place: '',
    docNumber: '',
    items: [],
    dueDate: null,
    dueKm: null,
    dueDone: false,
    notes: '',
    extras: [],
  };
}

export function manualDraft(date: string, pages: PageFile[]): RecordDraft {
  return {
    id: randomId(),
    fields: emptyFields(date),
    pages,
    doubts: [],
    vehicle: {},
    plate: null,
    source: 'manual',
    model: '',
  };
}

export function fieldsOf(r: VehicleRecord): RecordFields {
  const { id: _i, files: _f, cover: _c, source: _s, model: _m, createdAt: _a, updatedAt: _u, ...fields } = r;
  return fields;
}

/** Tira espaços sobrando e linhas vazias que a edição deixa. */
function cleanFields(f: RecordFields): RecordFields {
  return {
    ...f,
    title: f.title.trim(),
    place: f.place.trim(),
    docNumber: f.docNumber.trim(),
    notes: f.notes.trim(),
    items: f.items.map((i) => ({ ...i, description: i.description.trim() })).filter((i) => i.description),
    extras: f.extras
      .map((e) => ({ label: e.label.trim(), value: e.value.trim() }))
      .filter((e) => e.label && e.value),
  };
}

/**
 * O que a IA leu entra só onde estava vazio: quem já digitou sabe mais que ela.
 * `title` e `kind` contam como vazios enquanto o título não foi escrito.
 */
export function fillBlanks(current: RecordFields, read: RecordFields): RecordFields {
  const untitled = current.title.trim() === '';
  return {
    ...current,
    kind: untitled ? read.kind : current.kind,
    title: untitled ? read.title : current.title,
    km: current.km ?? read.km,
    amount: current.amount ?? read.amount,
    place: current.place || read.place,
    docNumber: current.docNumber || read.docNumber,
    items: current.items.length > 0 ? current.items : read.items,
    dueDate: current.dueDate ?? read.dueDate,
    dueKm: current.dueKm ?? read.dueKm,
    notes: current.notes || read.notes,
    extras: current.extras.length > 0 ? current.extras : read.extras,
  };
}

/** O que impede de salvar, ou null. */
export function missingField(f: RecordFields): string | null {
  if (!f.title.trim()) return 'Escreva um título para o registro, como "Troca de óleo" ou "IPVA 2026".';
  if (!f.date) return 'Informe a data do registro.';
  return null;
}

/** Mais recente primeiro; no mesmo dia, o cadastrado por último. */
export function sortRecords(records: VehicleRecord[]): VehicleRecord[] {
  return [...records].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/**
 * Registro que parece o mesmo documento já guardado: mesmo dia e mesmo valor,
 * ou mesmo número de documento. Avisa, não bloqueia.
 */
export function findDuplicate(fields: RecordFields, records: VehicleRecord[], selfId?: string): VehicleRecord | null {
  const number = fields.docNumber.replace(/\W/g, '').toLowerCase();
  return (
    records.find(
      (r) =>
        r.id !== selfId &&
        r.kind === fields.kind &&
        ((r.date === fields.date && r.amount !== null && r.amount === fields.amount) ||
          (number.length > 3 && r.docNumber.replace(/\W/g, '').toLowerCase() === number)),
    ) ?? null
  );
}

/** Grava um registro novo ou editado, com os arquivos. */
export async function persistRecord(
  store: VehicleStore,
  session: Session,
  input: {
    existing?: VehicleRecord;
    fields: RecordFields;
    keep: FileRef[];
    added: PageFile[];
    source: VehicleRecord['source'];
    model: string;
  },
): Promise<VehicleRecord> {
  // Arquivos antes do registro: se a rede cair no meio, sobra um arquivo sem
  // dono, que não aparece. O contrário deixaria um registro apontando para
  // uma foto que não existe.
  const added: FileRef[] = [];
  for (const page of input.added) {
    const ref: FileRef = { id: randomId(), name: page.name, mimeType: page.mimeType, size: page.blob.size };
    await store.putFile(session, ref, page.blob);
    added.push(ref);
  }
  const files = [...input.keep, ...added];
  const now = Date.now();
  const { existing } = input;
  // A capa é da primeira página. Só é refeita quando essa página é nova, para
  // não baixar o arquivo de volta por causa de uma edição de texto.
  const coverKept = existing && files[0] && files[0].id === existing.files[0]?.id;
  let cover = coverKept ? existing.cover : '';
  if (!coverKept && files[0]) {
    const page = input.keep.length === 0 ? input.added[0] : undefined;
    const blob = page?.blob ?? (await store.getFile(session, files[0]).catch(() => undefined));
    cover = blob ? await makeCover({ blob, mimeType: files[0].mimeType }) : '';
  }
  const record: VehicleRecord = {
    ...cleanFields(input.fields),
    id: existing?.id ?? randomId(),
    files,
    cover,
    source: input.source,
    model: input.model,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await store.saveRecord(session, record);
  const removed = (existing?.files ?? []).filter((f) => !files.some((k) => k.id === f.id));
  for (const f of removed) await store.deleteFile(session, f.id);
  return record;
}

/** Apaga o registro primeiro: sem ele, os arquivos que sobrarem não aparecem. */
export async function removeRecord(store: VehicleStore, session: Session, record: VehicleRecord): Promise<void> {
  await store.deleteRecord(session, record.id);
  for (const f of record.files) await store.deleteFile(session, f.id);
}

export interface YearTotal {
  year: string;
  total: number;
  count: number;
  byKind: { kind: RecordKind; total: number }[];
}

/** Gasto por ano, do mais recente para o mais antigo, com os tipos do maior para o menor. */
export function totalsByYear(records: VehicleRecord[]): YearTotal[] {
  const years = new Map<string, { total: number; count: number; kinds: Map<RecordKind, number> }>();
  for (const r of records) {
    const year = r.date.slice(0, 4);
    const y = years.get(year) ?? { total: 0, count: 0, kinds: new Map() };
    y.count += 1;
    y.total += r.amount ?? 0;
    if (r.amount) y.kinds.set(r.kind, (y.kinds.get(r.kind) ?? 0) + r.amount);
    years.set(year, y);
  }
  return [...years.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([year, y]) => ({
      year,
      total: y.total,
      count: y.count,
      byKind: [...y.kinds.entries()].sort((a, b) => b[1] - a[1]).map(([kind, total]) => ({ kind, total })),
    }));
}
