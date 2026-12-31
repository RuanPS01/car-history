/**
 * Configuração da IA. Ela é da PESSOA, e não do carro: fica neste aparelho,
 * com a chave cifrada, e vale para qualquer placa aberta nele. Se fosse
 * guardada no histórico, vender o carro entregaria a chave de API junto com
 * a senha. Ver docs/11-servico-de-ia.md.
 */
import { openText, sealText } from '../utils/crypto';
import { runCompletion, type CompletionResult } from './aiProviders';
import { AI_PROVIDERS, type AiConfig, type AiModelEntry, type AiProvider } from '../types';

const STORAGE_KEY = 'car-history.ai';
export const MAX_INSTRUCTIONS = 2000;

interface StoredEntry {
  provider: AiProvider;
  model: string;
  sealedKey: string;
  baseUrl: string;
}

export const EMPTY_AI_CONFIG: AiConfig = { chain: [], instructions: '' };

export async function loadAiConfig(): Promise<AiConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_AI_CONFIG;
    const stored = JSON.parse(raw) as { chain: StoredEntry[]; instructions: string };
    const chain = await Promise.all(
      stored.chain
        .filter((e) => AI_PROVIDERS.includes(e.provider))
        .map(async (e): Promise<AiModelEntry> => ({
          provider: e.provider,
          model: e.model,
          apiKey: await openText(e.sealedKey),
          baseUrl: e.baseUrl,
        })),
    );
    return { chain, instructions: stored.instructions ?? '' };
  } catch {
    return EMPTY_AI_CONFIG;
  }
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  if (config.chain.length === 0 && !config.instructions.trim()) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  const chain = await Promise.all(
    config.chain.map(async (e): Promise<StoredEntry> => ({
      provider: e.provider,
      model: e.model.trim(),
      sealedKey: await sealText(e.apiKey.trim()),
      baseUrl: e.baseUrl.trim(),
    })),
  );
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ chain, instructions: config.instructions.slice(0, MAX_INSTRUCTIONS) }),
  );
}

/** Chamada curta para conferir chave e modelo; devolve quem respondeu. */
export function testAiConfig(chain: AiModelEntry[]): Promise<CompletionResult> {
  return runCompletion({
    chain,
    system: 'Responda com uma única palavra.',
    parts: [{ type: 'text', text: 'Responda apenas: pronto' }],
  });
}
