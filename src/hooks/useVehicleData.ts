/** Veículo e registros do histórico aberto, sempre atualizados. */
import { useEffect, useMemo, useState } from 'react';
import { sortRecords } from '../services/records';
import { errorMessage, type VehicleStore } from '../services/store';
import type { Session, Vehicle, VehicleRecord } from '../types';

export interface VehicleData {
  vehicle: Vehicle | null;
  records: VehicleRecord[];
  /** Falso até os registros chegarem: histórico que não carregou não é histórico vazio. */
  ready: boolean;
  error: string;
}

export function useVehicleData(store: VehicleStore, session: Session): VehicleData {
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [rows, setRows] = useState<VehicleRecord[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const onError = (err: unknown) => setError(errorMessage(err));
    const stops = [
      store.watchVehicle(session, setVehicle, onError),
      store.watchRecords(session, setRows, onError),
    ];
    return () => stops.forEach((stop) => stop());
  }, [store, session]);

  const records = useMemo(() => sortRecords(rows ?? []), [rows]);
  return { vehicle, records, ready: rows !== null, error };
}
