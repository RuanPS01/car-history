import { useMemo, useState } from 'react';
import { Camera, ChevronRight, FileDown, Paperclip, Search, X } from 'lucide-react';
import { useApp } from '../app-context';
import { go } from '../hooks/useRoute';
import { formatDay, formatDayShort } from '../utils/dates';
import { NO_FILTER, describeFilter, filterRecords, isFiltered } from '../utils/filter';
import { formatBRL, formatKm } from '../utils/money';
import { currentKm } from '../utils/odometer';
import { KmUpdateModal } from './KmUpdateModal';
import { KindChips, KindIcon } from './shared';
import { RECORD_KINDS, type VehicleRecord } from '../types';

export function HistoryScreen() {
  const { vehicle, records, readings, due, filter, setFilter } = useApp();
  const [editingKm, setEditingKm] = useState(false);
  const km = currentKm(readings);
  const urgent = due.filter((d) => d.status === 'overdue').length;
  const soon = due.filter((d) => d.status === 'soon').length;
  const kinds = RECORD_KINDS.filter((k) => records.some((r) => r.kind === k));

  const visible = useMemo(() => filterRecords(records, filter), [records, filter]);

  const years = useMemo(() => {
    const out: { year: string; rows: VehicleRecord[] }[] = [];
    for (const r of visible) {
      const year = r.date.slice(0, 4);
      if (out.at(-1)?.year !== year) out.push({ year, rows: [] });
      out.at(-1)?.rows.push(r);
    }
    return out;
  }, [visible]);

  return (
    <>
      <header className="screen-head">
        <h1>{vehicle?.makeModel || 'Histórico'}</h1>
        <button type="button" className="odometer" onClick={() => setEditingKm(true)}>
          {km ? (
            <>
              <strong>{formatKm(km.km)} km</strong>
              <span>em {formatDay(km.date)}</span>
            </>
          ) : (
            <strong>Informar km</strong>
          )}
        </button>
      </header>

      {urgent + soon > 0 && (
        <a className={`alert-strip ${urgent > 0 ? 'is-overdue' : ''}`} href="#/avisos">
          <span>
            {urgent > 0 && `${urgent} ${urgent === 1 ? 'aviso vencido' : 'avisos vencidos'}`}
            {urgent > 0 && soon > 0 && ' e '}
            {soon > 0 && `${soon} chegando`}
          </span>
          <ChevronRight size={18} aria-hidden />
        </a>
      )}

      {records.length === 0 ? (
        <EmptyHistory />
      ) : (
        <>
          <div className="search">
            <Search size={18} aria-hidden />
            <input
              type="search"
              aria-label="Buscar no histórico"
              placeholder="Buscar peça, oficina, número"
              value={filter.query}
              onChange={(e) => setFilter({ ...filter, query: e.target.value })}
            />
            {filter.query && (
              <button type="button" className="icon-btn" aria-label="Limpar busca" onClick={() => setFilter({ ...filter, query: '' })}>
                <X size={18} aria-hidden />
              </button>
            )}
          </div>
          {kinds.length > 1 && (
            <KindChips kinds={kinds} selected={filter.kinds} onChange={(k) => setFilter({ ...filter, kinds: k })} />
          )}
          {(filter.from || filter.to) && (
            <button
              type="button"
              className="chip chip-clear"
              aria-label={`Limpar o período ${describeFilter({ ...NO_FILTER, from: filter.from, to: filter.to })}`}
              onClick={() => setFilter({ ...filter, from: null, to: null })}
            >
              {describeFilter({ ...NO_FILTER, from: filter.from, to: filter.to })} <X size={16} aria-hidden />
            </button>
          )}
          <p className="list-tools">
            <span>
              {visible.length} {visible.length === 1 ? 'registro' : 'registros'}
            </span>
            <a href="#/exportar">
              <FileDown size={16} aria-hidden /> {isFiltered(filter) ? 'Exportar estes em PDF' : 'Exportar em PDF'}
            </a>
          </p>
          {visible.length === 0 && <p className="empty-line">Nenhum registro com esse filtro.</p>}
          {years.map(({ year, rows }) => (
            <section key={year} className="year">
              <h2>{year}</h2>
              <ol className="road">
                {rows.map((r) => (
                  <RoadEntry key={r.id} record={r} />
                ))}
              </ol>
            </section>
          ))}
        </>
      )}
      {editingKm && <KmUpdateModal onClose={() => setEditingKm(false)} />}
    </>
  );
}

/**
 * Uma parada na estrada do carro. A placa verde à esquerda é o marco
 * quilométrico: o hodômetro no dia, quando o documento trazia.
 */
function RoadEntry({ record: r }: { record: VehicleRecord }) {
  return (
    <li className="road-entry">
      <span className={`km-mark ${r.km === null ? 'km-mark-empty' : ''}`}>
        {r.km !== null && (
          <>
            <small>km</small>
            {formatKm(r.km)}
          </>
        )}
      </span>
      <a className="entry" href={`#/registro/${r.id}`}>
        <span className="entry-body">
          <span className="entry-meta">
            <KindIcon kind={r.kind} size={15} />
            <span>
              {formatDayShort(r.date)}
              {r.place && `, ${r.place}`}
            </span>
          </span>
          <span className="entry-title">{r.title}</span>
          <span className="entry-foot">
            {r.amount !== null && <strong>{formatBRL(r.amount)}</strong>}
            {r.files.length > 0 && !r.cover && (
              <span className="entry-files">
                <Paperclip size={14} aria-hidden /> {r.files.length === 1 ? 'PDF' : `${r.files.length} arquivos`}
              </span>
            )}
          </span>
        </span>
        {r.cover && <img className="entry-cover" src={r.cover} alt="" loading="lazy" />}
      </a>
    </li>
  );
}

function EmptyHistory() {
  return (
    <section className="empty">
      <h2>Comece por uma foto</h2>
      <p>Fotografe um papel do carro e a IA preenche o registro. Bons primeiros documentos:</p>
      <ul>
        <li>CRLV-e, que já traz os dados do carro</li>
        <li>a última nota da oficina</li>
        <li>a etiqueta da troca de óleo</li>
        <li>a apólice do seguro</li>
      </ul>
      <button type="button" className="btn btn-primary" onClick={() => go('adicionar')}>
        <Camera size={20} aria-hidden /> Adicionar documento
      </button>
    </section>
  );
}
