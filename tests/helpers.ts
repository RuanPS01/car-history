import { emptyFields } from '../src/services/records';
import { emptyVehicle } from '../src/services/store';
import type { Vehicle, VehicleRecord } from '../src/types';

let n = 0;

export function record(patch: Partial<VehicleRecord>): VehicleRecord {
  n += 1;
  return {
    ...emptyFields('2026-01-01'),
    title: 'Registro',
    id: `r${n}`,
    files: [],
    cover: '',
    source: 'manual',
    model: '',
    createdAt: n,
    updatedAt: n,
    ...patch,
  };
}

export function vehicle(patch: Partial<Vehicle> = {}): Vehicle {
  return { ...emptyVehicle('ABC1C34', 0), ...patch };
}
