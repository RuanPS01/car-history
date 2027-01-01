import { FileDown } from 'lucide-react';
import { useApp } from '../app-context';
import { go } from '../hooks/useRoute';
import { KIND_LABEL, totalsByYear } from '../services/records';
import { formatBRL, formatKm } from '../utils/money';
import { kmPerDay } from '../utils/odometer';
import { NO_FILTER } from '../utils/filter';
import { KindIcon } from './shared';

export function SummaryScreen() {
  const { records, readings, setFilter } = useApp();
  const years = totalsByYear(records);
  const total = years.reduce((sum, y) => sum + y.total, 0);
  const rate = kmPerDay(readings);

  return (
    <>
      <header className="screen-head">
        <h1>Resumo</h1>
      </header>
      {records.length === 0 ? (
        <p className="empty-line">Os gastos por ano aparecem aqui depois do primeiro registro.</p>
      ) : (
        <>
          <dl className="facts">
            <div>
              <dt>Gasto registrado</dt>
              <dd className="num">{formatBRL(total)}</dd>
            </div>
            {rate !== null && (
              <div>
                <dt>Uso médio</dt>
                <dd>{formatKm(Math.round((rate * 365) / 12))} km por mês</dd>
              </div>
            )}
            <div>
              <dt>Documentos guardados</dt>
              <dd>{records.reduce((n, r) => n + r.files.length, 0)}</dd>
            </div>
          </dl>
          {years.map((y) => (
            <section key={y.year} className="year-total">
              <h2>
                {y.year} <span className="num">{formatBRL(y.total)}</span>
              </h2>
              <ul className="item-list">
                {y.byKind.map((k) => (
                  <li key={k.kind}>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter({ ...NO_FILTER, kinds: [k.kind], from: `${y.year}-01-01`, to: `${y.year}-12-31` });
                        go('historico');
                      }}
                    >
                      <KindIcon kind={k.kind} /> {KIND_LABEL[k.kind]}
                    </button>
                    <span className="num">{formatBRL(k.total)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <a className="btn btn-strong btn-block" href="#/exportar">
            <FileDown size={20} aria-hidden /> Exportar em PDF
          </a>
        </>
      )}
    </>
  );
}
