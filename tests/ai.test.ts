import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyFailure, parseJsonObject, resolveAiChain, runCompletion } from '../src/services/aiProviders';
import { parseReading } from '../src/services/aiReader';
import type { AiModelEntry } from '../src/types';

const TODAY = '2026-06-30';
const entry = (patch: Partial<AiModelEntry>): AiModelEntry => ({
  provider: 'claude',
  model: '',
  apiKey: '',
  baseUrl: '',
  ...patch,
});

describe('leitura da resposta', () => {
  const full = {
    documentos: [
      {
        paginas: [1, 2],
        tipo: 'manutencao',
        titulo: 'Troca de óleo',
        data: '14/03/2026',
        km: '45.210 km',
        valor: 'R$ 389,90',
        local: 'Auto Center Silva',
        numero: 1234,
        itens: [
          { descricao: 'Óleo 5W30', tipo: 'peca', quantidade: 4, valor: 196 },
          { descricao: '', valor: 10 },
          { descricao: 'Mão de obra', tipo: 'inventado', valor: null },
        ],
        proximaData: null,
        proximoKm: 55210,
        observacoes: 'null',
        extras: [{ rotulo: 'Garantia', valor: '90 dias' }, { rotulo: 'Vazio', valor: null }],
        veiculo: { placa: 'ABC-1234', renavam: 123456789, cor: null },
        duvidas: ['km', 'campoQueNaoExiste'],
      },
    ],
    ilegiveis: [],
  };

  it('normaliza campo a campo e descarta só o que está fora do formato', () => {
    const { documents } = parseReading('```json\n' + JSON.stringify(full) + '\n```', 2, TODAY);
    const [d] = documents;
    expect(d.fields).toMatchObject({
      kind: 'manutencao',
      date: '2026-03-14',
      km: 45210,
      amount: 38990,
      docNumber: '1234',
      dueKm: 55210,
      dueDate: null,
      notes: '',
      extras: [{ label: 'Garantia', value: '90 dias' }],
    });
    expect(d.fields.items).toEqual([
      { description: 'Óleo 5W30', type: 'peca', quantity: 4, amount: 19600 },
      { description: 'Mão de obra', type: 'outro', quantity: null, amount: null },
    ]);
    expect(d.pages).toEqual([0, 1]);
    expect(d.plate).toBe('ABC1C34');
    expect(d.vehicle).toEqual({ renavam: '123456789' });
    expect(d.doubts).toEqual(['km']);
  });

  it('marca a data como dúvida quando o documento não traz data', () => {
    const { documents } = parseReading('{"documentos":[{"paginas":[1],"tipo":"x","titulo":"Y"}]}', 1, TODAY);
    expect(documents[0].fields.date).toBe(TODAY);
    expect(documents[0].fields.kind).toBe('outro');
    expect(documents[0].doubts).toContain('date');
  });

  it('não perde página que a IA deixou de citar', () => {
    const one = parseReading('{"documentos":[{"paginas":[2],"titulo":"A"}]}', 3, TODAY);
    expect(one.documents[0].pages).toEqual([0, 1, 2]);
    const two = parseReading('{"documentos":[{"paginas":[1],"titulo":"A"},{"paginas":[2,9],"titulo":"B"}]}', 3, TODAY);
    expect(two.documents[1].pages).toEqual([1]);
    expect(two.unreadable).toEqual([2]);
  });

  it('recusa resposta sem documento nenhum', () => {
    expect(() => parseReading('Não consegui ler.', 1, TODAY)).toThrow();
    expect(() => parseReading('{"documentos":[]}', 1, TODAY)).toThrow();
    expect(parseReading('{"documentos":[],"ilegiveis":[1]}', 1, TODAY).unreadable).toEqual([0]);
    expect(() => parseJsonObject('{"a": [1,')).toThrow();
  });
});

describe('fila de modelos', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('herda a chave do item anterior do mesmo provedor', () => {
    const chain = resolveAiChain([
      entry({ apiKey: 'k1' }),
      entry({ model: 'claude-haiku-5-5' }),
      entry({ provider: 'openai' }),
      entry({ provider: 'ollama' }),
    ]);
    expect(chain.map((e) => [e.position, e.model, e.apiKey])).toEqual([
      [0, 'claude-opus-5-6', 'k1'],
      [1, 'claude-haiku-5-5', 'k1'],
      [3, 'qwen2.5vl', ''],
    ]);
  });

  it('classifica a falha', () => {
    expect(classifyFailure(429, '')).toBe('limit');
    expect(classifyFailure(404, '')).toBe('model');
    expect(classifyFailure(400, 'API key not valid.')).toBe('credential');
    expect(classifyFailure(400, 'image too large')).toBe('other');
  });

  it('passa para a reserva e põe o modelo ocupado no fim da fila', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      const { model } = JSON.parse(init.body) as { model: string };
      calls.push(model);
      return model === 'ocupado'
        ? new Response('{"error":{"message":"Overloaded"}}', { status: 529 })
        : new Response('{"content":[{"type":"thinking","thinking":""},{"type":"text","text":"pronto"}]}');
    });
    const chain = [entry({ model: 'ocupado', apiKey: 'fila' }), entry({ model: 'livre' })];
    const ask = () => runCompletion({ chain, system: '', parts: [{ type: 'text', text: 'oi' }] });
    expect(await ask()).toMatchObject({ text: 'pronto', model: 'livre' });
    await ask();
    expect(calls).toEqual(['ocupado', 'livre', 'livre']);
  });

  it('trata a recusa do modelo, que chega com HTTP 200, como falha', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"content":[],"stop_reason":"refusal"}'));
    await expect(
      runCompletion({ chain: [entry({ apiKey: 'recusa' })], system: '', parts: [] }),
    ).rejects.toThrow('se recusou');
  });
});
