/** Peças usadas em mais de uma tela. Procure aqui antes de criar outra. */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  FileText,
  Fuel,
  Landmark,
  LoaderCircle,
  OctagonAlert,
  ShieldCheck,
  Tag,
  TriangleAlert,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { goBack } from '../hooks/useRoute';
import { KIND_LABEL } from '../services/records';
import { digitsToCents, digitsToKm, formatBRL, formatKm } from '../utils/money';
import type { RecordKind } from '../types';

const KIND_ICON: Record<RecordKind, LucideIcon> = {
  manutencao: Wrench,
  documento: FileText,
  imposto: Landmark,
  multa: OctagonAlert,
  seguro: ShieldCheck,
  vistoria: ClipboardCheck,
  abastecimento: Fuel,
  outro: Tag,
};

export function KindIcon({ kind, size = 18 }: { kind: RecordKind; size?: number }) {
  const Icon = KIND_ICON[kind];
  return <Icon size={size} aria-hidden />;
}

/** Tipos como botões de ligar e desligar; nenhum ligado é o mesmo que todos. */
export function KindChips({
  kinds,
  selected,
  onChange,
}: {
  kinds: RecordKind[];
  selected: RecordKind[];
  onChange: (kinds: RecordKind[]) => void;
}) {
  return (
    <div className="chip-row" role="group" aria-label="Filtrar por tipo">
      <button type="button" className="chip" aria-pressed={selected.length === 0} onClick={() => onChange([])}>
        Tudo
      </button>
      {kinds.map((k) => {
        const on = selected.includes(k);
        return (
          <button
            key={k}
            type="button"
            className="chip"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((s) => s !== k) : [...selected, k])}
          >
            <KindIcon kind={k} size={16} /> {KIND_LABEL[k]}
          </button>
        );
      })}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <p className="spinner" role="status">
      <LoaderCircle size={20} aria-hidden /> {label}
    </p>
  );
}

/** Aviso no corpo da tela. `error` interrompe a leitura de tela; os outros não. */
export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn' | 'error';
  children: ReactNode;
}) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      {tone !== 'info' && <TriangleAlert size={18} aria-hidden />}
      <div>{children}</div>
    </div>
  );
}

/**
 * Rótulo, campo e a marca "Confira", que aparece quando a IA leu aquele valor
 * com incerteza.
 */
export function Field({
  label,
  doubt = false,
  hint,
  className = '',
  children,
}: {
  label: string;
  doubt?: boolean;
  hint?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`field ${doubt ? 'field-doubt' : ''} ${className}`}>
      <label htmlFor={id}>
        {label}
        {doubt && <span className="doubt-tag">Confira</span>}
      </label>
      {children(id)}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function MoneyInput({
  id,
  value,
  onChange,
  label,
}: {
  id?: string;
  value: number | null;
  onChange: (cents: number | null) => void;
  /** Nome para leitor de tela quando não há rótulo visível. */
  label?: string;
}) {
  return (
    <input
      id={id}
      aria-label={label}
      inputMode="numeric"
      autoComplete="off"
      placeholder="R$ 0,00"
      value={value === null ? '' : formatBRL(value)}
      onChange={(e) => onChange(digitsToCents(e.target.value))}
    />
  );
}

export function KmInput({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: number | null;
  onChange: (km: number | null) => void;
}) {
  return (
    <span className="input-unit">
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value === null ? '' : formatKm(value)}
        onChange={(e) => onChange(digitsToKm(e.target.value))}
      />
      <span aria-hidden>km</span>
    </span>
  );
}

/** Janela sobre a tela, com o `dialog` do navegador: foco preso e Esc já vêm prontos. */
export function Modal({
  title,
  onClose,
  children,
  className = '',
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${className}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Clique no fundo: o alvo é o próprio dialog, e não o conteúdo.
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="modal-box">
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={20} aria-hidden />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** Topo das telas de dentro. Volta para onde o usuário estava, ou para `fallback` se abriu direto aqui. */
export function BackHead({ title, fallback, children }: { title: string; fallback: string; children?: ReactNode }) {
  return (
    <header className="screen-head back-head">
      <button
        type="button"
        className="icon-btn"
        aria-label="Voltar"
        onClick={() => goBack(fallback)}
      >
        <ArrowLeft size={22} aria-hidden />
      </button>
      <h1>{title}</h1>
      {children}
    </header>
  );
}
