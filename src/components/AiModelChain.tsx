import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  AI_PROVIDER_LABEL,
  DEFAULT_AI_MODELS,
  DEFAULT_OLLAMA_URL,
  MAX_AI_MODEL_CHAIN,
  listModels,
  type AiEntryHealth,
  type AiFailureKind,
  type AiModelOption,
} from '../services/aiProviders';
import { Field } from './shared';
import { AI_PROVIDERS, type AiModelEntry, type AiProvider } from '../types';

const CUSTOM = '__custom__';
/** Espera a digitação da chave parar: sem isso cada tecla viraria uma consulta ao provedor. */
const LIST_DEBOUNCE_MS = 700;

/** Onde cada provedor entrega a chave. */
const KEY_PAGE: Partial<Record<AiProvider, string>> = {
  claude: 'https://platform.claude.com/settings/keys',
  openai: 'https://platform.openai.com/api-keys',
  gemini: 'https://aistudio.google.com/apikey',
};

const PROBLEM: Record<AiFailureKind, string> = {
  limit: 'limite de uso ou provedor ocupado',
  model: 'o provedor não encontrou o modelo',
  credential: 'a chave foi recusada',
  network: 'sem resposta do provedor',
  other: 'erro do provedor',
};

function ModelSelect({
  id,
  entry,
  apiKey,
  baseUrl,
  onChange,
}: {
  id: string;
  entry: AiModelEntry;
  apiKey: string;
  baseUrl: string;
  onChange: (model: string) => void;
}) {
  const { provider, model } = entry;
  const [list, setList] = useState<{ models: AiModelOption[]; live: boolean } | null>(null);
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    let alive = true;
    setList(null);
    const timer = setTimeout(() => {
      void listModels(provider, apiKey, baseUrl).then((r) => alive && setList(r));
    }, LIST_DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [provider, apiKey, baseUrl]);

  const models = list?.models ?? [];
  const known = model === '' || models.some((m) => m.id === model);
  const typing = custom || (list !== null && !known);

  return (
    <>
      <select
        id={id}
        value={typing ? CUSTOM : model}
        onChange={(e) => {
          setCustom(e.target.value === CUSTOM);
          if (e.target.value !== CUSTOM) onChange(e.target.value);
        }}
      >
        <option value="">Padrão ({DEFAULT_AI_MODELS[provider]})</option>
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name === m.id ? m.id : `${m.name} (${m.id})`}
          </option>
        ))}
        {list === null && !known && <option value={model}>{model}</option>}
        <option value={CUSTOM}>Digitar o nome do modelo</option>
      </select>
      {typing && (
        <input
          aria-label="Nome do modelo"
          placeholder="Nome exato do modelo"
          value={model}
          autoCapitalize="none"
          autoCorrect="off"
          onChange={(e) => onChange(e.target.value.trim())}
        />
      )}
      {list && !list.live && <p className="field-hint">Lista embutida no app; pode haver modelos mais novos.</p>}
    </>
  );
}

/** Item anterior do mesmo provedor que tem credencial, ou -1. */
function inheritedFrom(chain: AiModelEntry[], index: number): number {
  const { provider } = chain[index];
  return chain
    .slice(0, index)
    .findLastIndex((e) => e.provider === provider && (provider === 'ollama' ? e.baseUrl : e.apiKey).trim() !== '');
}

/** A fila de modelos: o principal e as reservas, usadas na ordem quando um falha. */
export function AiModelChain({
  chain,
  health,
  onChange,
}: {
  chain: AiModelEntry[];
  health: AiEntryHealth[];
  onChange: (chain: AiModelEntry[]) => void;
}) {
  const update = (index: number, patch: Partial<AiModelEntry>) =>
    onChange(chain.map((e, i) => (i === index ? { ...e, ...patch } : e)));

  return (
    <div className="ai-chain">
      {chain.map((entry, i) => {
        const from = inheritedFrom(chain, i);
        const apiKey = entry.apiKey || (from >= 0 ? chain[from].apiKey : '');
        const baseUrl = entry.baseUrl || (from >= 0 ? chain[from].baseUrl : '');
        const problem = health.find((h) => h.position === i);
        const keyPage = KEY_PAGE[entry.provider];
        return (
          <fieldset key={i} className="group">
            <legend>{i === 0 ? 'Modelo principal' : `Reserva ${i}`}</legend>
            <div className="grid-2">
              <Field label="Provedor">
                {(id) => (
                  <select
                    id={id}
                    value={entry.provider}
                    onChange={(e) =>
                      update(i, { provider: e.target.value as AiProvider, model: '', apiKey: '', baseUrl: '' })
                    }
                  >
                    {AI_PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {AI_PROVIDER_LABEL[p]}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Modelo">
                {(id) => (
                  <ModelSelect
                    key={entry.provider}
                    id={id}
                    entry={entry}
                    apiKey={apiKey}
                    baseUrl={baseUrl}
                    onChange={(model) => update(i, { model })}
                  />
                )}
              </Field>
            </div>
            {entry.provider === 'ollama' ? (
              <Field
                label="Endereço do Ollama"
                hint="Precisa aceitar a origem deste app (variável OLLAMA_ORIGINS). Não lê PDF, só fotos."
              >
                {(id) => (
                  <input
                    id={id}
                    value={entry.baseUrl}
                    placeholder={DEFAULT_OLLAMA_URL}
                    inputMode="url"
                    autoCapitalize="none"
                    onChange={(e) => update(i, { baseUrl: e.target.value.trim() })}
                  />
                )}
              </Field>
            ) : (
              <Field
                label="Chave de API"
                hint={
                  keyPage && (
                    <a href={keyPage} target="_blank" rel="noreferrer">
                      Criar uma chave no site do provedor
                    </a>
                  )
                }
              >
                {(id) => (
                  <input
                    id={id}
                    type="password"
                    value={entry.apiKey}
                    placeholder={from >= 0 ? `Usa a mesma chave do ${from === 0 ? 'principal' : `reserva ${from}`}` : ''}
                    autoComplete="off"
                    autoCapitalize="none"
                    onChange={(e) => update(i, { apiKey: e.target.value.trim() })}
                  />
                )}
              </Field>
            )}
            {problem && (
              <p className="field-error">
                Fora da frente da fila por alguns minutos: {PROBLEM[problem.kind]} ({problem.message})
              </p>
            )}
            {(i > 0 || chain.length > 1) && (
              <button
                type="button"
                className="btn btn-quiet danger"
                onClick={() => onChange(chain.filter((_, n) => n !== i))}
              >
                <Trash2 size={18} aria-hidden /> Remover {i === 0 ? 'o principal' : `a reserva ${i}`}
              </button>
            )}
          </fieldset>
        );
      })}
      {chain.length < MAX_AI_MODEL_CHAIN && (
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() =>
            onChange([...chain, { provider: chain[0]?.provider ?? 'gemini', model: '', apiKey: '', baseUrl: '' }])
          }
        >
          <Plus size={18} aria-hidden /> Adicionar modelo reserva
        </button>
      )}
    </div>
  );
}
