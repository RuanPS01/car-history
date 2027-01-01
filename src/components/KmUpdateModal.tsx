import { useState } from 'react';
import { useApp } from '../app-context';
import { errorMessage } from '../services/store';
import { currentKm, kmConflict } from '../utils/odometer';
import { Field, KmInput, Modal, Notice } from './shared';

/** Hodômetro de hoje, para os avisos por quilometragem não dependerem de uma nota nova. */
export function KmUpdateModal({ onClose }: { onClose: () => void }) {
  const { store, session, readings, today, flash } = useApp();
  const [km, setKm] = useState<number | null>(currentKm(readings)?.km ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A leitura manual anterior é a que está sendo trocada: não conflita.
  const conflict = km === null ? null : kmConflict(readings.filter((r) => r.recordId !== null), today, km);

  async function save() {
    if (km === null) return;
    setBusy(true);
    try {
      await store.saveVehicle(session, { km, kmDate: today });
      flash('Quilometragem atualizada');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Quilometragem de hoje" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="O que mostra o hodômetro">{(id) => <KmInput id={id} value={km} onChange={setKm} />}</Field>
        {conflict && <Notice tone="warn">{conflict}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <button className="btn btn-primary btn-block" disabled={km === null || busy}>
          {busy ? 'Salvando…' : 'Salvar km'}
        </button>
      </form>
    </Modal>
  );
}
