'use server';

import { promises as fs } from 'fs';
import os from 'os';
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
  DetectedPeriodInfo,
  buildPeriodoLabel,
  comparePeriods,
  createEmptyPeriodDataset,
  createInitialWorkspaceState,
  detectPeriodFromDataset,
  getNextPeriodoCycle,
} from '@/lib/finanzas/periodos';
import { requireAuthenticatedAdmin } from '@/app/actions/auth';

const WORKSPACE_DATA_PATH = path.join(process.cwd(), 'data', 'finanzas-workspace.json');
const TMP_WORKSPACE_DATA_PATH = path.join(os.tmpdir(), 'innovart-finanzas-workspace.json');
const LEGACY_DATA_PATH = path.join(process.cwd(), 'data', 'finanzas-uploaded.json');
const REDIS_WORKSPACE_KEY = 'innovart:finanzas:workspace:v1';
const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function getRedisRestConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  ).replace(/\/+$/, '');
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  if (!url || !token) return null;
  return { url, token };
}

function isValidWorkspaceState(val: unknown): val is FinancialWorkspaceState {
  if (!val || typeof val !== 'object') return false;
  const parsed = val as FinancialWorkspaceState;
  return (
    typeof parsed.activePeriodId === 'string' &&
    Array.isArray(parsed.periodos) &&
    parsed.periodos.length > 0
  );
}

async function readWorkspaceFromRedis(): Promise<FinancialWorkspaceState | null> {
  const cfg = getRedisRestConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/get/${encodeURIComponent(REDIS_WORKSPACE_KEY)}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    if (!json.result || typeof json.result !== 'string') return null;
    const parsed = JSON.parse(json.result);
    return isValidWorkspaceState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeWorkspaceToRedis(state: FinancialWorkspaceState): Promise<boolean> {
  const cfg = getRedisRestConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([['SET', REDIS_WORKSPACE_KEY, JSON.stringify(state)]]),
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function deleteWorkspaceFromRedis(): Promise<void> {
  const cfg = getRedisRestConfig();
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/del/${encodeURIComponent(REDIS_WORKSPACE_KEY)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: 'no-store',
    });
  } catch {
    // Ignorar
  }
}

export type ExcelUploadDestination = 'historial' | 'update_current' | 'new_period';

export interface ExcelPreviewResult {
  success: boolean;
  error?: string;
  preview?: {
    fileName: string;
    detected: DetectedPeriodInfo;
    suggestedDestination: ExcelUploadDestination;
    willOverwriteExisting: boolean;
    existingPeriodLabel?: string;
    activePeriodLabel: string;
    stats: {
      tesoreriaCount: number;
      ingresosCount: number;
      gastosCount: number;
      usdtCount: number;
      divisasEfectivoCount: number;
    };
    fixesApplied: string[];
  };
}

function isValidCiclo(val: string): val is PeriodoCicloId {
  return val === 'ene-abr' || val === 'abr-jul' || val === 'sep-dic';
}

function validateUploadedFile(file: FormDataEntryValue | null): {
  validFile?: File;
  safeFileName?: string;
  error?: string;
} {
  if (!file || !(file instanceof File)) {
    return { error: 'Selecciona o arrastra un archivo Excel (.xlsx) o .csv válido.' };
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.xls')) {
    return {
      error:
        'El formato antiguo .xls (Excel 97-2003) no es compatible. Ábrelo en Excel y guárdalo como .xlsx antes de subirlo.',
    };
  }
  if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
    return {
      error: 'Formato no permitido. Sube un archivo Excel moderno (.xlsx) o .csv.',
    };
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    return { error: 'El archivo está vacío o supera el límite máximo de 5 MB.' };
  }

  const safeFileName = path
    .basename(file.name)
    .replace(/[^\w.\- ()áéíóúÁÉÍÓÚñÑ]/g, '_')
    .slice(0, 120);

  return { validFile: file, safeFileName };
}

async function saveWorkspace(state: FinancialWorkspaceState): Promise<void> {
  const serialized = JSON.stringify(state, null, 2);

  // 1. Persistencia permanente en nube (Vercel KV / Upstash Redis) si está configurada
  await writeWorkspaceToRedis(state);

  // 2. Disco local (desarrollo) o /tmp (respaldo serverless)
  try {
    await fs.mkdir(path.dirname(WORKSPACE_DATA_PATH), { recursive: true });
    await fs.writeFile(WORKSPACE_DATA_PATH, serialized, 'utf-8');
  } catch {
    try {
      await fs.writeFile(TMP_WORKSPACE_DATA_PATH, serialized, 'utf-8');
    } catch {
      // Si el sistema de archivos no permite escritura, continúa con estado en memoria
    }
  }
}

export async function getFinancialWorkspace(): Promise<FinancialWorkspaceState> {
  // 1. Intentar leer primero desde almacenamiento persistente en la nube (Vercel KV / Upstash Redis)
  const fromRedis = await readWorkspaceFromRedis();
  if (fromRedis) return fromRedis;

  // 2. Leer desde disco local (data/finanzas-workspace.json) o respaldo /tmp en serverless
  for (const filePath of [WORKSPACE_DATA_PATH, TMP_WORKSPACE_DATA_PATH]) {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (isValidWorkspaceState(parsed)) {
        return parsed;
      }
    } catch {
      // Probar siguiente fuente
    }
  }

  // 3. Compatibilidad con archivo legado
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

  return createInitialWorkspaceState();
}

export async function previewExcelAction(formData: FormData): Promise<ExcelPreviewResult> {
  await requireAuthenticatedAdmin();

  const { validFile, safeFileName, error } = validateUploadedFile(formData.get('file'));
  if (!validFile || !safeFileName) {
    return { success: false, error };
  }

  try {
    const arrayBuffer = await validFile.arrayBuffer();
    const parsedDataset = parseFinancialWorkbook(arrayBuffer, safeFileName);
    const workspace = await getFinancialWorkspace();
    const activePeriod =
      workspace.periodos.find((p) => p.id === workspace.activePeriodId) ||
      workspace.periodos[0];

    const detected = detectPeriodFromDataset(parsedDataset, safeFileName, {
      ciclo: activePeriod.ciclo,
      anio: activePeriod.anio,
    });

    const cmp = comparePeriods(
      { anio: detected.anio, ciclo: detected.ciclo },
      { anio: activePeriod.anio, ciclo: activePeriod.ciclo }
    );

    const suggestedDestination: ExcelUploadDestination =
      cmp < 0 ? 'historial' : cmp === 0 ? 'update_current' : 'new_period';

    const existingMatch = workspace.periodos.find(
      (p) => p.anio === detected.anio && p.ciclo === detected.ciclo
    );

    return {
      success: true,
      preview: {
        fileName: safeFileName,
        detected,
        suggestedDestination,
        willOverwriteExisting: Boolean(existingMatch),
        existingPeriodLabel: existingMatch?.etiqueta,
        activePeriodLabel: activePeriod.etiqueta,
        stats: {
          tesoreriaCount: parsedDataset.tesoreria.length,
          ingresosCount: parsedDataset.ingresos.length,
          gastosCount: parsedDataset.gastos.length,
          usdtCount:
            parsedDataset.conversiones.comprasUsdt.length +
            parsedDataset.conversiones.ventasUsdt.length,
          divisasEfectivoCount:
            (parsedDataset.conversiones.comprasDivisasEfectivo || []).length,
        },
        fixesApplied: parsedDataset.metadata.fixesApplied,
      },
    };
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : 'No se pudo analizar el archivo Excel. Verifica las hojas y columnas clave (Fecha, Monto, Integrante/Elemento).';
    return { success: false, error: msg };
  }
}

export async function uploadExcelAction(formData: FormData): Promise<{
  success: boolean;
  workspace?: FinancialWorkspaceState;
  savedPeriodId?: string;
  savedDestination?: ExcelUploadDestination;
  savedLabel?: string;
  error?: string;
}> {
  const admin = await requireAuthenticatedAdmin();

  const { validFile, safeFileName, error } = validateUploadedFile(formData.get('file'));
  if (!validFile || !safeFileName) {
    return { success: false, error };
  }

  const rawMode = String(formData.get('mode') || 'auto');
  const rawCiclo = String(formData.get('ciclo') || '');
  const rawAnio = parseInt(String(formData.get('anio') || ''), 10);

  try {
    const arrayBuffer = await validFile.arrayBuffer();
    const parsedDataset = parseFinancialWorkbook(arrayBuffer, safeFileName);
    const workspace = await getFinancialWorkspace();
    const activePeriod =
      workspace.periodos.find((p) => p.id === workspace.activePeriodId) ||
      workspace.periodos[0];

    const detected = detectPeriodFromDataset(parsedDataset, safeFileName, {
      ciclo: activePeriod.ciclo,
      anio: activePeriod.anio,
    });

    const targetCiclo: PeriodoCicloId = isValidCiclo(rawCiclo)
      ? rawCiclo
      : detected.ciclo;
    const targetAnio =
      Number.isFinite(rawAnio) && rawAnio >= 2020 && rawAnio <= 2100
        ? rawAnio
        : detected.anio;

    let destination: ExcelUploadDestination;
    if (
      rawMode === 'historial' ||
      rawMode === 'update_current' ||
      rawMode === 'new_period'
    ) {
      destination = rawMode;
    } else {
      const cmp = comparePeriods(
        { anio: targetAnio, ciclo: targetCiclo },
        { anio: activePeriod.anio, ciclo: activePeriod.ciclo }
      );
      destination = cmp < 0 ? 'historial' : cmp === 0 ? 'update_current' : 'new_period';
    }

    const nowIso = new Date().toISOString();
    const targetLabel = buildPeriodoLabel(targetCiclo, targetAnio);

    // 1. Enrutamiento automático a HISTORIAL (sin sobrescribir ni cerrar el período en curso)
    if (destination === 'historial') {
      const existingHistorical = workspace.periodos.find(
        (p) =>
          p.id !== workspace.activePeriodId &&
          p.anio === targetAnio &&
          p.ciclo === targetCiclo
      );

      let nextPeriodos: PeriodoFinanciero[];
      let savedPeriodId: string;

      if (existingHistorical) {
        savedPeriodId = existingHistorical.id;
        nextPeriodos = workspace.periodos.map((p) =>
          p.id === existingHistorical.id
            ? {
                ...p,
                etiqueta: targetLabel,
                dataset: parsedDataset,
                finalizadoAt: nowIso,
                finalizadoPor: admin.nombre,
              }
            : p
        );
      } else {
        savedPeriodId = `${targetAnio}-${targetCiclo}-${Date.now().toString(36)}`;
        const archivedEntry: PeriodoFinanciero = {
          id: savedPeriodId,
          ciclo: targetCiclo,
          etiqueta: targetLabel,
          anio: targetAnio,
          estado: 'finalizado',
          createdAt: nowIso,
          finalizadoAt: nowIso,
          finalizadoPor: admin.nombre,
          dataset: parsedDataset,
        };
        nextPeriodos = [...workspace.periodos, archivedEntry];
      }

      const nextState: FinancialWorkspaceState = {
        activePeriodId: workspace.activePeriodId,
        periodos: nextPeriodos,
      };

      await saveWorkspace(nextState);
      revalidatePath('/');
      return {
        success: true,
        workspace: nextState,
        savedPeriodId,
        savedDestination: 'historial',
        savedLabel: targetLabel,
      };
    }

    // 2. Abrir NUEVO PERÍODO ACTIVO (archivando el actual)
    if (destination === 'new_period') {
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
        etiqueta: targetLabel,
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
      return {
        success: true,
        workspace: nextState,
        savedPeriodId: newId,
        savedDestination: 'new_period',
        savedLabel: targetLabel,
      };
    }

    // 3. Actualizar el PERÍODO ACTIVO ACTUAL
    const nextPeriodos = workspace.periodos.map((p) =>
      p.id === workspace.activePeriodId ? { ...p, dataset: parsedDataset } : p
    );
    const nextState: FinancialWorkspaceState = {
      ...workspace,
      periodos: nextPeriodos,
    };

    await saveWorkspace(nextState);
    revalidatePath('/');
    return {
      success: true,
      workspace: nextState,
      savedPeriodId: workspace.activePeriodId,
      savedDestination: 'update_current',
      savedLabel: activePeriod.etiqueta,
    };
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : 'No se pudo procesar el archivo Excel. Verifica que tenga las hojas esperadas.';
    return { success: false, error: msg };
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

  const summary = computeFinancialSummary(current.dataset);
  const carriedReserve = {
    divisasUsd: Math.max(0, Number(summary.divisasEfectivoActualUsd.toFixed(2))),
    usdt: Math.max(0, Number(summary.usdtDisponibleActual.toFixed(2))),
    bolivares: Math.max(0, Number(current.dataset.fondoReserva.bolivares.toFixed(2))),
  };

  const nowIso = new Date().toISOString();

  // Verificar si el período destino ya existe (para reactivarlo con sus datos intactos en vez de crear uno vacío)
  const existingTarget = workspace.periodos.find(
    (p) => p.id !== current.id && p.anio === nextAnio && p.ciclo === nextCiclo
  );

  const archivedPeriodos: PeriodoFinanciero[] = workspace.periodos.map((p) => {
    if (p.id === current.id) {
      return {
        ...p,
        estado: 'finalizado' as const,
        finalizadoAt: nowIso,
        finalizadoPor: admin.nombre,
      };
    }
    if (existingTarget && p.id === existingTarget.id) {
      return {
        ...p,
        estado: 'activo' as const,
        finalizadoAt: null,
        finalizadoPor: null,
      };
    }
    return p;
  });

  if (existingTarget) {
    const reactivated = archivedPeriodos.find((p) => p.id === existingTarget.id)!;
    const others = archivedPeriodos.filter((p) => p.id !== existingTarget.id);
    const nextState: FinancialWorkspaceState = {
      activePeriodId: existingTarget.id,
      periodos: [reactivated, ...others],
    };

    await saveWorkspace(nextState);
    revalidatePath('/');
    return { success: true, workspace: nextState };
  }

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

export async function reactivatePeriodAction(periodId: string): Promise<{
  success: boolean;
  workspace?: FinancialWorkspaceState;
  error?: string;
}> {
  const admin = await requireAuthenticatedAdmin();
  const workspace = await getFinancialWorkspace();
  const target = workspace.periodos.find((p) => p.id === periodId);

  if (!target) {
    return { success: false, error: 'No se encontró el período seleccionado.' };
  }

  if (target.id === workspace.activePeriodId) {
    return { success: true, workspace };
  }

  const nowIso = new Date().toISOString();
  const nextPeriodos: PeriodoFinanciero[] = workspace.periodos
    // Si el período activo anterior era un borrador vacío sin registros, limpiarlo para no dejar basura
    .filter((p) => {
      if (p.id !== workspace.activePeriodId) return true;
      const isEmptyDraft =
        p.dataset.tesoreria.length === 0 &&
        p.dataset.ingresos.length === 0 &&
        p.dataset.gastos.length === 0;
      return !isEmptyDraft;
    })
    .map((p) => {
      if (p.id === target.id) {
        return {
          ...p,
          estado: 'activo' as const,
          finalizadoAt: null,
          finalizadoPor: null,
        };
      }
      if (p.id === workspace.activePeriodId) {
        return {
          ...p,
          estado: 'finalizado' as const,
          finalizadoAt: p.finalizadoAt || nowIso,
          finalizadoPor: p.finalizadoPor || admin.nombre,
        };
      }
      return p;
    });

  const reactivated = nextPeriodos.find((p) => p.id === target.id)!;
  const others = nextPeriodos.filter((p) => p.id !== target.id);

  const nextState: FinancialWorkspaceState = {
    activePeriodId: target.id,
    periodos: [reactivated, ...others],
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

export async function updatePeriodNotesAction(
  periodId: string,
  notas: string
): Promise<{
  success: boolean;
  workspace?: FinancialWorkspaceState;
  error?: string;
}> {
  await requireAuthenticatedAdmin();
  const workspace = await getFinancialWorkspace();
  const exists = workspace.periodos.some((p) => p.id === periodId);

  if (!exists) {
    return { success: false, error: 'No se encontró el período seleccionado.' };
  }

  const cleaned = notas.trim().slice(0, 1200);
  const nextPeriodos = workspace.periodos.map((p) =>
    p.id === periodId
      ? {
          ...p,
          dataset: {
            ...p.dataset,
            notas: cleaned || undefined,
          },
        }
      : p
  );

  const nextState: FinancialWorkspaceState = {
    ...workspace,
    periodos: nextPeriodos,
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

  await deleteWorkspaceFromRedis();

  for (const filePath of [WORKSPACE_DATA_PATH, TMP_WORKSPACE_DATA_PATH]) {
    try {
      await fs.unlink(filePath);
    } catch {
      // Ignorar
    }
  }

  const initial = createInitialWorkspaceState();
  revalidatePath('/');
  return {
    success: true,
    workspace: initial,
  };
}
