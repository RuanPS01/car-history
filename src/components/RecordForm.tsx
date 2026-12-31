import { Plus, Trash2 } from 'lucide-react';
import { DUE_LABEL, ITEM_TYPE_LABEL, KIND_LABEL, PLACE_LABEL } from '../services/records';
import { Field, KmInput, MoneyInput } from './shared';
import {
  ITEM_TYPES,
  RECORD_KINDS,
  type DoubtField,
  type ItemType,
  type RecordFields,
  type RecordItem,
  type RecordKind,
} from '../types';

/** Tipos em que o limite por quilometragem faz sentido sem ninguém pedir. */
const KM_LIMIT: RecordKind[] = ['manutencao', 'vistoria', 'abastecimento', 'outro'];

/**
 * Os campos de um registro. É o mesmo formulário na revisão do que a IA leu,
 * no preenchimento à mão e na edição, para o usuário aprender uma tela só.
 */
export function RecordForm({
  fields: f,
  doubts,
  onChange,
}: {
  fields: RecordFields;
  doubts: DoubtField[];
  onChange: (patch: Partial<RecordFields>) => void;
}) {
  const doubt = (name: DoubtField) => doubts.includes(name);
  const setItem = (index: number, patch: Partial<RecordItem>) =>
    onChange({ items: f.items.map((i, n) => (n === index ? { ...i, ...patch } : i)) });
  const itemsTotal = f.items.reduce((sum, i) => sum + (i.amount ?? 0), 0);

  return (
    <div className="record-form">
      <Field label="Tipo" doubt={doubt('kind')}>
        {(id) => (
          <select id={id} value={f.kind} onChange={(e) => onChange({ kind: e.target.value as RecordKind })}>
            {RECORD_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Título" doubt={doubt('title')}>
        {(id) => (
          <input
            id={id}
            value={f.title}
            maxLength={120}
            placeholder="Troca de óleo e filtros"
            onChange={(e) => onChange({ title: e.target.value })}
          />
        )}
      </Field>
      <div className="grid-2">
        <Field label="Data" doubt={doubt('date')}>
          {(id) => (
            <input id={id} type="date" value={f.date} required onChange={(e) => onChange({ date: e.target.value })} />
          )}
        </Field>
        <Field label="Hodômetro" doubt={doubt('km')}>
          {(id) => <KmInput id={id} value={f.km} onChange={(km) => onChange({ km })} />}
        </Field>
        <Field label="Valor total" doubt={doubt('amount')}>
          {(id) => <MoneyInput id={id} value={f.amount} onChange={(amount) => onChange({ amount })} />}
        </Field>
        <Field label="Número" doubt={doubt('docNumber')}>
          {(id) => (
            <input
              id={id}
              value={f.docNumber}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => onChange({ docNumber: e.target.value })}
            />
          )}
        </Field>
      </div>
      <Field label={PLACE_LABEL[f.kind]} doubt={doubt('place')}>
        {(id) => (
          <input id={id} value={f.place} maxLength={120} onChange={(e) => onChange({ place: e.target.value })} />
        )}
      </Field>

      <fieldset className={`group ${doubt('items') ? 'field-doubt' : ''}`}>
        <legend>
          Peças e serviços
          {doubt('items') && <span className="doubt-tag">Confira</span>}
        </legend>
        {f.items.map((item, i) => (
          <div key={i} className="item-row">
            <input
              className="item-desc"
              aria-label={`Descrição do item ${i + 1}`}
              placeholder="Descrição"
              value={item.description}
              maxLength={160}
              onChange={(e) => setItem(i, { description: e.target.value })}
            />
            <select
              aria-label={`Tipo do item ${i + 1}`}
              value={item.type}
              onChange={(e) => setItem(i, { type: e.target.value as ItemType })}
            >
              {ITEM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ITEM_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              aria-label={`Quantidade do item ${i + 1}`}
              placeholder="Qtd."
              value={item.quantity ?? ''}
              onChange={(e) => setItem(i, { quantity: e.target.value === '' ? null : Number(e.target.value) })}
            />
            <MoneyInput
              label={`Valor do item ${i + 1}`}
              value={item.amount}
              onChange={(amount) => setItem(i, { amount })}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remover item ${i + 1}`}
              onClick={() => onChange({ items: f.items.filter((_, n) => n !== i) })}
            >
              <Trash2 size={18} aria-hidden />
            </button>
          </div>
        ))}
        <div className="group-foot">
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              onChange({ items: [...f.items, { description: '', type: 'peca', quantity: null, amount: null }] })
            }
          >
            <Plus size={18} aria-hidden /> Adicionar item
          </button>
          {itemsTotal > 0 && itemsTotal !== f.amount && (
            <button type="button" className="btn btn-quiet" onClick={() => onChange({ amount: itemsTotal })}>
              Usar a soma como total
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend>Aviso</legend>
        <div className="grid-2">
          <Field label={DUE_LABEL[f.kind]} doubt={doubt('dueDate')}>
            {(id) => (
              <input
                id={id}
                type="date"
                value={f.dueDate ?? ''}
                onChange={(e) => onChange({ dueDate: e.target.value || null })}
              />
            )}
          </Field>
          {(KM_LIMIT.includes(f.kind) || f.dueKm !== null) && (
            <Field label="Ou ao chegar em" doubt={doubt('dueKm')}>
              {(id) => <KmInput id={id} value={f.dueKm} onChange={(dueKm) => onChange({ dueKm })} />}
            </Field>
          )}
        </div>
        {(f.dueDate || f.dueKm !== null) && (
          <label className="check">
            <input type="checkbox" checked={f.dueDone} onChange={(e) => onChange({ dueDone: e.target.checked })} />
            <span>Já resolvido (pago, trocado ou renovado)</span>
          </label>
        )}
      </fieldset>

      <Field label="Observações">
        {(id) => (
          <textarea
            id={id}
            rows={3}
            maxLength={4000}
            value={f.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
          />
        )}
      </Field>

      {f.extras.length > 0 && (
        <fieldset className="group">
          <legend>Outras informações do documento</legend>
          {f.extras.map((extra, i) => (
            <div key={i} className="extra-row">
              <input
                aria-label={`Nome da informação ${i + 1}`}
                value={extra.label}
                maxLength={60}
                onChange={(e) =>
                  onChange({ extras: f.extras.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)) })
                }
              />
              <input
                aria-label={extra.label || `Valor da informação ${i + 1}`}
                value={extra.value}
                maxLength={300}
                onChange={(e) =>
                  onChange({ extras: f.extras.map((x, n) => (n === i ? { ...x, value: e.target.value } : x)) })
                }
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remover ${extra.label || 'informação'}`}
                onClick={() => onChange({ extras: f.extras.filter((_, n) => n !== i) })}
              >
                <Trash2 size={18} aria-hidden />
              </button>
            </div>
          ))}
        </fieldset>
      )}
    </div>
  );
}
