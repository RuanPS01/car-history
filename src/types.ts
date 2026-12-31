/** Tipos do domínio. Dinheiro é sempre inteiro em centavos; data é `AAAA-MM-DD`. */

export const RECORD_KINDS = [
  'manutencao',
  'documento',
  'imposto',
  'multa',
  'seguro',
  'vistoria',
  'abastecimento',
  'outro',
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const ITEM_TYPES = ['peca', 'servico', 'taxa', 'outro'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export interface RecordItem {
  description: string;
  type: ItemType;
  quantity: number | null;
  /** Valor total da linha, em centavos. */
  amount: number | null;
}

/** Informação que o documento traz e que não tem campo próprio. */
export interface ExtraField {
  label: string;
  value: string;
}

/** Referência a um arquivo guardado (foto reduzida ou PDF). */
export interface FileRef {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

/** O que o usuário (ou a IA) preenche em um registro. */
export interface RecordFields {
  kind: RecordKind;
  title: string;
  date: string;
  km: number | null;
  amount: number | null;
  /** Oficina, órgão, seguradora, posto. */
  place: string;
  /** Número da nota, da ordem de serviço, do auto de infração, da apólice. */
  docNumber: string;
  items: RecordItem[];
  /** Próxima revisão, vencimento ou validade, conforme o tipo (ver `DUE_LABEL`). */
  dueDate: string | null;
  dueKm: number | null;
  /** O aviso já foi resolvido (pago, renovado, trocado). */
  dueDone: boolean;
  notes: string;
  extras: ExtraField[];
}

export interface VehicleRecord extends RecordFields {
  id: string;
  files: FileRef[];
  /** Miniatura da primeira página (data URL), para a linha do tempo não baixar arquivo. */
  cover: string;
  source: 'ai' | 'manual';
  /** Modelo que leu o documento; vazio no preenchimento manual. */
  model: string;
  createdAt: number;
  updatedAt: number;
}

/** Dados do veículo, com os mesmos nomes de campo que o CRLV usa. */
export interface VehicleFields {
  makeModel: string;
  yearMade: string;
  yearModel: string;
  color: string;
  fuel: string;
  renavam: string;
  chassis: string;
  engine: string;
}

export interface Vehicle extends VehicleFields {
  /** Placa no formato Mercosul (ver `canonicalPlate`). */
  plate: string;
  /** Quilometragem informada à mão, e quando. As dos registros somam a ela. */
  km: number | null;
  kmDate: string | null;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

/** O histórico aberto. `vehicleId` é o uid no Firebase ou a placa no modo local. */
export interface Session {
  vehicleId: string;
  plate: string;
}

export const AI_PROVIDERS = ['claude', 'openai', 'gemini', 'ollama'] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

export interface AiModelEntry {
  provider: AiProvider;
  /** Vazio usa o modelo padrão do provedor. */
  model: string;
  /** Vazio herda a chave do item anterior do mesmo provedor. */
  apiKey: string;
  /** Só no Ollama. */
  baseUrl: string;
}

export interface AiConfig {
  chain: AiModelEntry[];
  instructions: string;
}

/** Arquivo na bandeja, ainda não guardado: foto já reduzida ou PDF. */
export interface PageFile {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  /** URL do blob para a miniatura; quem remove a página revoga. */
  url: string;
}

/** Campos que a IA pode marcar como duvidosos, para a revisão destacar. */
export type DoubtField = 'kind' | 'title' | 'date' | 'km' | 'amount' | 'place' | 'docNumber' | 'dueDate' | 'dueKm' | 'items';

/** Registro ainda em revisão, com as páginas de onde saiu. */
export interface RecordDraft {
  id: string;
  fields: RecordFields;
  pages: PageFile[];
  doubts: DoubtField[];
  /** Dados do veículo lidos no documento. */
  vehicle: Partial<VehicleFields>;
  /** Placa escrita no documento, no formato Mercosul; null se não aparece. */
  plate: string | null;
  source: 'ai' | 'manual';
  model: string;
}
