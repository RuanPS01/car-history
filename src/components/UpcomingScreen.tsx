import { useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../app-context';
import { DUE_LABEL } from '../services/records';
import { errorMessage } from '../services/store';
import { formatDay, formatMonth } from '../utils/dates';
import { formatKm } from '../utils/money';
import { currentKm } from '../utils/odometer';
import { SOON_DAYS, SOON_KM, type DueItem, type DueStatus } from '../utils/due';
import { KmUpdateModal } from './KmUpdateModal';
import { KindIcon, Notice } from './shared';

const GROUPS: { status: DueStatus; title: string }[] = [
  { status: 'overdue', title: 'Vencidos' },
  { status: 'soon', title: 'Chegando' },
  { status: 'later', title: 'Mais à frente' },
];

function daysText(days: number): string {
  if (days === 0) return 'vence hoje';
  if (days === 1) return 'vence amanhã';
  if (days === -1) return 'venceu ontem';
  return days < 0 ? `venceu há ${-days} dias` : `faltam ${days} dias`;
}

function kmText(left: number): string {
  if (left === 0) return 'chegou agora';
  return left < 0 ? `passou ${formatKm(-left)} km` : `faltam ${formatKm(left)} km`;
}

export function UpcomingScreen() {
  const { due, readings } = useApp();
  const [editingKm, setEditingKm] = useState(false);
  const km = currentKm(readings);
  const usesKm = due.some((d) => d.record.dueKm !== null);

  return (
    <>
      <header className="screen-head">
        <h1>Avisos</h1>
      </header>
      {usesKm && (
        <p className="muted">
          {km ? `Contas feitas com ${formatKm(km.km)} km, de ${formatDay(km.date)}. ` : 'Falta saber a quilometragem atual. '}
          <button type="button" className="link" onClick={() => setEditingKm(true)}>
            Atualizar km
          </button>
        </p>
      )}
      {due.length === 0 && (
        <section className="empty">
          <h2>Nada para avisar</h2>
          <p>
            Os avisos nascem dos registros: a data da próxima revisão na nota da oficina, o vencimento do IPVA, o fim da
            vigência do seguro. Quando um documento traz essa data ou quilometragem, ele aparece aqui{' '}
            {SOON_DAYS} dias ou {formatKm(SOON_KM)} km antes.
          </p>
        </section>
      )}
      {GROUPS.map(({ status, title }) => {
        const items = due.filter((d) => d.status === status);
        return items.length === 0 ? null : (
          <section key={status} className={`due-group due-${status}`}>
            <h2>{title}</h2>
            <ul>
              {items.map((d) => (
                <DueRow key={d.record.id} item={d} />
              ))}
            </ul>
          </section>
        );
      })}
      {editingKm && <KmUpdateModal onClose={() => setEditingKm(false)} />}
    </>
  );
}

function DueRow({ item }: { item: DueItem }) {
  const { store, session, flash } = useApp();
  const [error, setError] = useState('');
  const { record: r, days, kmLeft, kmDate } = item;

  async function resolve() {
    try {
      await store.saveRecord(session, { ...r, dueDone: true, updatedAt: Date.now() });
      flash('Aviso resolvido');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <li className="due-row">
      <a href={`#/registro/${r.id}`}>
        <span className="entry-meta">
          <KindIcon kind={r.kind} size={15} /> {DUE_LABEL[r.kind]}
        </span>
        <span className="entry-title">{r.title}</span>
        {r.dueDate && days !== null && (
          <span className="due-when">
            {formatDay(r.dueDate)}, <strong className={days < 0 ? 'is-late' : ''}>{daysText(days)}</strong>
          </span>
        )}
        {r.dueKm !== null && (
          <span className="due-when">
            {formatKm(r.dueKm)} km
            {kmLeft !== null && (
              <>
                , <strong className={kmLeft <= 0 ? 'is-late' : ''}>{kmText(kmLeft)}</strong>
              </>
            )}
            {kmDate && kmLeft !== null && kmLeft > 0 && ` (por volta de ${formatMonth(kmDate)})`}
          </span>
        )}
      </a>
      <button type="button" className="btn btn-strong" aria-label={`Marcar ${r.title} como resolvido`} onClick={() => void resolve()}>
        <Check size={18} aria-hidden /> Resolvido
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </li>
  );
}
