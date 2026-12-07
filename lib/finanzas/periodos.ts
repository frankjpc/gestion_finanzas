import {
  FinancialDataset,
  FinancialWorkspaceState,
  FondoReserva,
  PeriodoCicloId,
  PeriodoFinanciero,
} from '@/lib/types';
import { INITIAL_FINANCIAL_DATASET } from './initial-data';

export const CICLOS_TRIMESTRALES: {
  id: PeriodoCicloId;
  label: string;
  mesesCortos: string[];
}[] = [
  {
    id: 'ene-abr',
    label: 'Enero – Abril',
    mesesCortos: ['Ene', 'Feb', 'Mar', 'Abr'],
  },
  {
    id: 'abr-jul',
    label: 'Abril – Julio',
    mesesCortos: ['Abr', 'May', 'Jun', 'Jul'],
  },
  {
    id: 'sep-dic',
    label: 'Septiembre – Diciembre',
    mesesCortos: ['Sep', 'Oct', 'Nov', 'Dic'],
  },
];

export function getCicloLabel(ciclo: PeriodoCicloId): string {
  return (
    CICLOS_TRIMESTRALES.find((c) => c.id === ciclo)?.label ||
    'Septiembre – Diciembre'
  );
}

export function buildPeriodoLabel(ciclo: PeriodoCicloId, anio: number): string {
  return `${getCicloLabel(ciclo)} ${anio}`;
}

export function getNextPeriodoCycle(
  ciclo: PeriodoCicloId,
  anio: number
): { ciclo: PeriodoCicloId; anio: number; etiqueta: string } {
  if (ciclo === 'ene-abr') {
    return {
      ciclo: 'abr-jul',
      anio,
      etiqueta: buildPeriodoLabel('abr-jul', anio),
    };
  }
  if (ciclo === 'abr-jul') {
    return {
      ciclo: 'sep-dic',
      anio,
      etiqueta: buildPeriodoLabel('sep-dic', anio),
    };
  }
  // sep-dic -> ene-abr del año siguiente
  return {
    ciclo: 'ene-abr',
    anio: anio + 1,
    etiqueta: buildPeriodoLabel('ene-abr', anio + 1),
  };
}

export function createEmptyPeriodDataset(
  ciclo: PeriodoCicloId,
  anio: number,
  reservaInicial?: FondoReserva
): FinancialDataset {
  const cicloInfo =
    CICLOS_TRIMESTRALES.find((c) => c.id === ciclo) || CICLOS_TRIMESTRALES[2];

  return {
    metadata: {
      sourceFileName: `Sin Excel cargado (${cicloInfo.label} ${anio})`,
      updatedAt: new Date().toISOString(),
      isDefaultSeed: false,
      fixesApplied: [],
    },
    fondoReserva: reservaInicial || {
      divisasUsd: 0,
      usdt: 0,
      bolivares: 0,
    },
    historicoMensual: cicloInfo.mesesCortos.map((mes) => ({
      mes,
      ingresosUsd: 0,
      gastosUsd: 0,
    })),
    ingresos: [],
    gastos: [],
    tesoreria: [],
    conversiones: {
      comprasUsdt: [],
      ventasUsdt: [],
    },
  };
}

export function createInitialWorkspaceState(): FinancialWorkspaceState {
  const initialPeriod: PeriodoFinanciero = {
    id: '2026-sep-dic',
    ciclo: 'sep-dic',
    etiqueta: buildPeriodoLabel('sep-dic', 2026),
    anio: 2026,
    estado: 'activo',
    createdAt: '2026-09-01T00:00:00.000Z',
    finalizadoAt: null,
    finalizadoPor: null,
    dataset: INITIAL_FINANCIAL_DATASET,
  };

  return {
    activePeriodId: initialPeriod.id,
    periodos: [initialPeriod],
  };
}
