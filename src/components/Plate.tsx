import { formatPlateLabel } from './plate-label';
import { legacyPlate, typePlate } from '../utils/plate';

/**
 * A placa Mercosul, que é a identidade de cada histórico: aparece na entrada
 * (onde se digita nela), no topo do app e no relatório.
 */
export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' }) {
  const legacy = legacyPlate(plate);
  return (
    <span
      className={`plate plate-${size}`}
      role="img"
      aria-label={formatPlateLabel(plate)}
      title={legacy ? `Mesma placa no formato antigo: ${legacy}` : undefined}
    >
      <span className="plate-band">BRASIL</span>
      <span className="plate-code">{plate}</span>
    </span>
  );
}

export function PlateInput({ value, onChange }: { value: string; onChange: (plate: string) => void }) {
  return (
    <label className="plate plate-lg">
      <span className="plate-band">BRASIL</span>
      <input
        className="plate-code"
        value={value}
        onChange={(e) => onChange(typePlate(e.target.value))}
        aria-label="Placa do carro"
        placeholder="ABC1D23"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
      />
    </label>
  );
}
