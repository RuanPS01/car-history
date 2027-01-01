import { useEffect, useState } from 'react';
import { useApp } from '../app-context';
import { MAX_INSTRUCTIONS, testAiConfig } from '../services/aiConfig';
import {
  AI_PROVIDER_LABEL,
  aiChainUsable,
  aiErrorMessage,
  chainHealth,
  type AiEntryHealth,
} from '../services/aiProviders';
import { AiModelChain } from './AiModelChain';
import { BackHead, Field, Notice } from './shared';
import type { AiModelEntry } from '../types';

const FIRST: AiModelEntry = { provider: 'gemini', model: '', apiKey: '', baseUrl: '' };

export function AiSettingsScreen() {
  const { ai, setAi, flash } = useApp();
  const [chain, setChain] = useState<AiModelEntry[]>(ai.chain.length > 0 ? ai.chain : [FIRST]);
  const [instructions, setInstructions] = useState(ai.instructions);
  const [health, setHealth] = useState<AiEntryHealth[]>([]);
  const [busy, setBusy] = useState<'' | 'save' | 'test'>('');
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const usable = aiChainUsable(chain);

  useEffect(() => {
    let alive = true;
    void chainHealth(chain).then((h) => alive && setHealth(h));
    return () => {
      alive = false;
    };
  }, [chain, busy]);

  async function save() {
    setBusy('save');
    setMessage(null);
    try {
      await setAi({ chain: chain.filter((e) => e.apiKey || e.model || e.baseUrl || e.provider === 'ollama'), instructions });
      flash('Configuração salva');
    } catch {
      setMessage({ tone: 'error', text: 'Este navegador não deixou gravar. Verifique se não está em janela anônima.' });
    } finally {
      setBusy('');
    }
  }

  async function test() {
    setBusy('test');
    setMessage(null);
    try {
      const r = await testAiConfig(chain);
      setMessage({ tone: 'info', text: `Funcionou: respondeu ${AI_PROVIDER_LABEL[r.provider]}, modelo ${r.model}.` });
    } catch (err) {
      setMessage({ tone: 'error', text: aiErrorMessage(err) });
    } finally {
      setBusy('');
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <BackHead title="Leitura por IA" fallback="veiculo" />
      <p>
        As fotos e os PDFs vão deste aparelho direto para o provedor que você escolher, e só quando você toca em ler. A
        chave fica cifrada aqui e não acompanha o histórico do carro.
      </p>
      <AiModelChain chain={chain} health={health} onChange={setChain} />
      {chain.length > 1 && (
        <p className="muted">Se um modelo falha ou bate no limite, a leitura continua sozinha no próximo da lista.</p>
      )}
      <Field
        label="Instruções para a leitura"
        hint="Opcional. Exemplo: a oficina do Zé troca óleo a cada 5.000 km; use isso quando a nota não disser."
      >
        {(id) => (
          <textarea
            id={id}
            rows={4}
            maxLength={MAX_INSTRUCTIONS}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
        )}
      </Field>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div className="form-actions">
        <button className="btn btn-primary" disabled={busy !== ''}>
          {busy === 'save' ? 'Salvando…' : 'Salvar'}
        </button>
        <button type="button" className="btn btn-strong" disabled={!usable || busy !== ''} onClick={() => void test()}>
          {busy === 'test' ? 'Testando…' : 'Testar'}
        </button>
      </div>
    </form>
  );
}
