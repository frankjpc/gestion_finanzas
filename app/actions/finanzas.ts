'use server';

import { promises as fs } from 'fs';
import path from 'path';
import { revalidatePath } from 'next/cache';
import {
  FinancialDataset,
  FinancialWorkspaceState,
  PeriodoCicloId,
  PeriodoFinanciero,
} from '@/lib/types';
import { parseFinancialWorkbook } from '@/lib/finanzas/excel-parser';
import { computeFinancialSummary } from '@/lib/finanzas/formatters';
import {
  buildPeriodoLabel,
  createEmptyPeriodDataset,
  createInitialWorkspaceState,
  getNextPeriodoCycle,
} from '@/lib/finanzas/periodos';
import { requireAuthenticatedAdmin } from '@/app/actions/auth';

const WORKSPACE_DATA_PATH = path.join(process.cwd(), 'data', 'finanzas-workspace.json');
const LEGACY_DATA_PATH = path.join(process.cwd(), 'data', 'finanzas-uploaded.json');
const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function isValidCiclo(val: string): val is PeriodoCicloId {
  return val === 'ene-abr' || val === 'abr-jul' || val === 'sep-dic';
}

async function saveWorkspace(state: FinancialWorkspaceState): Promise<void> {
  try {
    await fs.mkdir(path.dirname(WORKSPACE_DATA_PATH), { recursive: true });
    await fs.writeFile(WORKSPACE_DATA_PATH, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Si el sistema de archivos es de solo lectura, el estado se retorna en memoria
  }
}

export async function getFinancialWorkspace(): Promise<FinancialWorkspaceState> {
  try {
    const raw = await fs.readFile(WORKSPACE_DATA_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as FinancialWorkspaceState;
    if (
      parsed &&
      typeof parsed.activePeriodId === 'string' &&
      Array.isArray(parsed.periodos) &&
      parsed.periodos.length > 0
    ) {
      return parsed;
    }
  } catch {
    // Intentar migrar archivo legado si existía
    try {
      const legacyRaw = await fs.readFile(LEGACY_DATA_PATH, 'utf-8');
      const legacyDataset = JSON.parse(legacyRaw) as FinancialDataset;
      if (legacyDataset && Array.isArray(legacyDataset.tesoreria)) {
        const base = createInitialWorkspaceState();
        base.periodos[0].dataset = legacyDataset;
        return base;
      }
    } catch {
      // Usar semilla inicial
    }
  }

  return createInitialWorkspaceState();
}

export async function uploadExcelAction(formData: FormData): Promise<{
  success: boolean;
  workspace?: FinancialWorkspaceState;
  error?: string;
}> {
  const admin = await requireAuthenticatedAdmin();

  const file = formData.get('file');
  if (!file || !(file instanceof File)) {
    return {
      success: false,
      error: 'Selecciona un archivo Excel (.xlsx) o .csv válido.',
    };
  }

  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
    return {
      success: false,
      error: 'Formato no permitido. Usa archivos Excel modernos (.xlsx) o .csv.',
    };
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      success: false,
      error: 'El archivo está vacío o supera el límite máximo de 5 MB.',
    };
  }

  const safeFileName = path
    .basename(file.name)
    .replace(/[^\w.\- ()áéíóúÁÉÍÓÚñÑ]/g, '_')
    .slice(0, 120);

  const mode = String(formData.get('mode') || 'update_current');
  const rawCiclo = String(formData.get('ciclo') || '');
  const rawAnio = parseInt(String(formData.get('anio') || ''), 10);

  try {
    const arrayBuffer = await file.arrayBuffer();
    const parsedDataset = parseFinancialWorkbook(arrayBuffer, safeFileName);
    const workspace = await getFinancialWorkspace();

    if (mode === 'new_period') {
      const currentActive = workspace.periodos.find(
        (p) => p.id === workspace.activePeriodId
      );
      const nextFallback = currentActive
        ? getNextPeriodoCycle(currentActive.ciclo, currentActive.anio)
        : { ciclo: 'ene-abr' as PeriodoCicloId, anio: new Date().getFullYear() };

      const targetCiclo: PeriodoCicloId = isValidCiclo(rawCiclo)
        ? rawCiclo
        : nextFallback.ciclo;
      const targetAnio =
        Number.isFinite(rawAnio) && rawAnio >= 2020 && rawAnio <= 2100
          ? rawAnio
          : nextFallback.anio;

      const nowIso = new Date().toISOString();
      // Archivar el período activo actual si estaba abierto
      const updatedPeriodos: PeriodoFinanciero[] = workspace.periodos.map((p) =>
        p.id === workspace.activePeriodId && p.estado === 'activo'
          ? {
              ...p,
              estado: 'finalizado' as const,
              finalizadoAt: nowIso,
              finalizadoPor: admin.nombre,
            }
          : p
      );

      const newId = `${targetAnio}-${targetCiclo}-${Date.now().toString(36)}`;
      const newPeriod: PeriodoFinanciero = {
        id: newId,
        ciclo: targetCiclo,
        etiqueta: buildPeriodoLabel(targetCiclo, targetAnio),
        anio: targetAnio,
        estado: 'activo',
        createdAt: nowIso,
        finalizadoAt: null,
        finalizadoPor: null,
        dataset: parsedDataset,
      };

      const nextState: FinancialWorkspaceState = {
        activePeriodId: newId,
        periodos: [newPeriod, ...updatedPeriodos],
      };

      await saveWorkspace(nextState);
      revalidatePath('/');
      return { success: true, workspace: nextState };
    }

    // Actualizar el período activo actual
    const nextPeriodos = workspace.periodos.map((p) =>
      p.id === workspace.activePeriodId ? { ...p, dataset: parsedDataset } : p
    );
    const nextState: FinancialWorkspaceState = {
      ...workspace,
      periodos: nextPeriodos,
    };

    await saveWorkspace(nextState);
    revalidatePath('/');
    return { success: true, workspace: nextState };
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : 'No se pudo procesar el archivo Excel. Verifica que tenga las hojas esperadas.';
    return {
      success: false,
      error: msg,
    };
  }
}

export async function finalizeCurrentPeriodAction(formData: FormData): Promise<{
  success: boolean;
  workspace?: FinancialWorkspaceState;
  error?: string;
}> {
  const admin = await requireAuthenticatedAdmin();
  const workspace = await getFinancialWorkspace();
  const current = workspace.periodos.find((p) => p.id === workspace.activePeriodId);

  if (!current) {
    return { success: false, error: 'No se encontró un período activo para finalizar.' };
  }

  const nextDefault = getNextPeriodoCycle(current.ciclo, current.anio);
  const rawCiclo = String(formData.get('nextCiclo') || '');
  const rawAnio = parseInt(String(formData.get('nextAnio') || ''), 10);

  const nextCiclo: PeriodoCicloId = isValidCiclo(rawCiclo)
    ? rawCiclo
    : nextDefault.ciclo;
  const nextAnio =
    Number.isFinite(rawAnio) && rawAnio >= 2020 && rawAnio <= 2100
      ? rawAnio
      : nextDefault.anio;

  // Calcular remanente de reserva USDT y divisas para trasladar al nuevo trimestre
  const summary = computeFinancialSummary(current.dataset);
  const carriedReserve = {
    divisasUsd: current.dataset.fondoReserva.divisasUsd,
    usdt: Math.max(0, Number(summary.usdtDisponibleActual.toFixed(2))),
    bolivares: Math.max(0, Number(current.dataset.fondoReserva.bolivares.toFixed(2))),
  };

  const nowIso = new Date().toISOString();
  const archivedPeriodos: PeriodoFinanciero[] = workspace.periodos.map((p) =>
    p.id === current.id
      ? {
          ...p,
          estado: 'finalizado' as const,
          finalizadoAt: nowIso,
          finalizadoPor: admin.nombre,
        }
      : p
  );

  const newId = `${nextAnio}-${nextCiclo}-${Date.now().toString(36)}`;
  const newActivePeriod: PeriodoFinanciero = {
    id: newId,
    ciclo: nextCiclo,
    etiqueta: buildPeriodoLabel(nextCiclo, nextAnio),
    anio: nextAnio,
    estado: 'activo',
    createdAt: nowIso,
    finalizadoAt: null,
    finalizadoPor: null,
    dataset: createEmptyPeriodDataset(nextCiclo, nextAnio, carriedReserve),
  };

  const nextState: FinancialWorkspaceState = {
    activePeriodId: newId,
    periodos: [newActivePeriod, ...archivedPeriodos],
  };

  await saveWorkspace(nextState);
  revalidatePath('/');
  return { success: true, workspace: nextState };
}

export async function deleteArchivedPeriodAction(periodId: string): Promise<{
  success: boolean;
  workspace?: FinancialWorkspaceState;
  error?: string;
}> {
  await requireAuthenticatedAdmin();
  const workspace = await getFinancialWorkspace();

  if (periodId === workspace.activePeriodId) {
    return {
      success: false,
      error: 'No puedes eliminar el período activo actual.',
    };
  }

  const nextState: FinancialWorkspaceState = {
    ...workspace,
    periodos: workspace.periodos.filter((p) => p.id !== periodId),
  };

  await saveWorkspace(nextState);
  revalidatePath('/');
  return { success: true, workspace: nextState };
}

export async function resetFinancialWorkspaceAction(): Promise<{
  success: boolean;
  workspace: FinancialWorkspaceState;
}> {
  await requireAuthenticatedAdmin();

  try {
    await fs.unlink(WORKSPACE_DATA_PATH);
  } catch {
    // Ignorar
  }

  const initial = createInitialWorkspaceState();
  revalidatePath('/');
  return {
    success: true,
    workspace: initial,
  };
}
