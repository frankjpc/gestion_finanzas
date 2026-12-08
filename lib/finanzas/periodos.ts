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
  order: number;
  label: string;
  mesesCortos: string[];
}[] = [
  {
    id: 'ene-abr',
    order: 1,
    label: 'Enero – Abril',
    mesesCortos: ['Ene', 'Feb', 'Mar', 'Abr'],
  },
  {
    id: 'abr-jul',
    order: 2,
    label: 'Mayo – Julio',
    mesesCortos: ['May', 'Jun', 'Jul'],
  },
  {
    id: 'sep-dic',
    order: 3,
    label: 'Septiembre – Diciembre',
    mesesCortos: ['Sep', 'Oct', 'Nov', 'Dic'],
  },
];

export function getCicloOrder(ciclo: PeriodoCicloId): number {
  return CICLOS_TRIMESTRALES.find((c) => c.id === ciclo)?.order ?? 3;
}

export function getCicloLabel(ciclo: PeriodoCicloId): string {
  return (
    CICLOS_TRIMESTRALES.find((c) => c.id === ciclo)?.label ||
    'Septiembre – Diciembre'
  );
}

export function buildPeriodoLabel(ciclo: PeriodoCicloId, anio: number): string {
  return `${getCicloLabel(ciclo)} ${anio}`;
}

export function comparePeriods(
  a: { anio: number; ciclo: PeriodoCicloId },
  b: { anio: number; ciclo: PeriodoCicloId }
): number {
  if (a.anio !== b.anio) return a.anio - b.anio;
  return getCicloOrder(a.ciclo) - getCicloOrder(b.ciclo);
}

export function monthNumberToCiclo(month: number): PeriodoCicloId {
  if (month >= 1 && month <= 4) return 'ene-abr';
  if (month >= 5 && month <= 8) return 'abr-jul';
  return 'sep-dic';
}

export interface DetectedPeriodInfo {
  ciclo: PeriodoCicloId;
  anio: number;
  etiqueta: string;
  confidence: 'dates' | 'filename' | 'fallback';
  sampleDatesCount: number;
}

export function detectPeriodFromDataset(
  dataset: FinancialDataset,
  fileName: string,
  fallbackPeriod?: { ciclo: PeriodoCicloId; anio: number }
): DetectedPeriodInfo {
  const allDates: string[] = [
    ...dataset.tesoreria.map((t) => t.fecha),
    ...dataset.ingresos.map((i) => i.fecha),
    ...dataset.gastos.map((g) => g.fecha),
    ...dataset.conversiones.comprasUsdt.map((c) => c.fecha),
    ...dataset.conversiones.ventasUsdt.map((v) => v.fecha),
    ...(dataset.conversiones.comprasDivisasEfectivo || []).map((d) => d.fecha),
  ].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));

  if (allDates.length > 0) {
    const bucketCounts = new Map<string, { anio: number; ciclo: PeriodoCicloId; count: number }>();

    for (const iso of allDates) {
      const anio = parseInt(iso.slice(0, 4), 10);
      const month = parseInt(iso.slice(5, 7), 10);
      if (!Number.isFinite(anio) || !Number.isFinite(month) || month < 1 || month > 12) {
        continue;
      }
      const ciclo = monthNumberToCiclo(month);
      const key = `${anio}-${ciclo}`;
      const existing = bucketCounts.get(key) || { anio, ciclo, count: 0 };
      existing.count += 1;
      bucketCounts.set(key, existing);
    }

    const sorted = Array.from(bucketCounts.values()).sort((a, b) => b.count - a.count);
    if (sorted.length > 0) {
      const best = sorted[0];
      return {
        ciclo: best.ciclo,
        anio: best.anio,
        etiqueta: buildPeriodoLabel(best.ciclo, best.anio),
        confidence: 'dates',
        sampleDatesCount: allDates.length,
      };
    }
  }

  // Respaldo: detectar año y meses en el nombre del archivo
  const lower = fileName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const detectedAnio = yearMatch
    ? parseInt(yearMatch[1], 10)
    : fallbackPeriod?.anio || new Date().getFullYear();

  let detectedCiclo: PeriodoCicloId | null = null;
  if (
    lower.includes('enero') ||
    lower.includes('febrero') ||
    lower.includes('marzo') ||
    lower.includes('ene-abr') ||
    lower.includes('ene_abr') ||
    lower.includes('q1')
  ) {
    detectedCiclo = 'ene-abr';
  } else if (
    lower.includes('mayo') ||
    lower.includes('junio') ||
    lower.includes('julio') ||
    lower.includes('abr-jul') ||
    lower.includes('abr_jul') ||
    lower.includes('may-jul') ||
    lower.includes('may_jul') ||
    lower.includes('q2')
  ) {
    detectedCiclo = 'abr-jul';
  } else if (
    lower.includes('septiembre') ||
    lower.includes('octubre') ||
    lower.includes('noviembre') ||
    lower.includes('diciembre') ||
    lower.includes('sep-dic') ||
    lower.includes('sep_dic') ||
    lower.includes('q4') ||
    lower.includes('q3')
  ) {
    detectedCiclo = 'sep-dic';
  }

  if (detectedCiclo) {
    return {
      ciclo: detectedCiclo,
      anio: detectedAnio,
      etiqueta: buildPeriodoLabel(detectedCiclo, detectedAnio),
      confidence: 'filename',
      sampleDatesCount: 0,
    };
  }

  const fbCiclo = fallbackPeriod?.ciclo || 'sep-dic';
  const fbAnio = fallbackPeriod?.anio || new Date().getFullYear();
  return {
    ciclo: fbCiclo,
    anio: fbAnio,
    etiqueta: buildPeriodoLabel(fbCiclo, fbAnio),
    confidence: 'fallback',
    sampleDatesCount: 0,
  };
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
      comprasDivisasEfectivo: [],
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
