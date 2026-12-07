'use server';

import { promises as fs } from 'fs';
import path from 'path';
import { revalidatePath } from 'next/cache';
import { FinancialDataset } from '@/lib/types';
import { INITIAL_FINANCIAL_DATASET } from '@/lib/finanzas/initial-data';
import { parseFinancialWorkbook } from '@/lib/finanzas/excel-parser';
import { requireAuthenticatedAdmin } from '@/app/actions/auth';

const UPLOADED_DATA_PATH = path.join(process.cwd(), 'data', 'finanzas-uploaded.json');
const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function getFinancialDataset(): Promise<FinancialDataset> {
  try {
    const raw = await fs.readFile(UPLOADED_DATA_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as FinancialDataset;
    if (parsed && Array.isArray(parsed.tesoreria) && Array.isArray(parsed.ingresos)) {
      return parsed;
    }
  } catch {
    // Si no existe archivo subido previo, retorna la semilla extraída del Excel base
  }
  return INITIAL_FINANCIAL_DATASET;
}

export async function uploadExcelAction(formData: FormData): Promise<{
  success: boolean;
  dataset?: FinancialDataset;
  error?: string;
}> {
  await requireAuthenticatedAdmin();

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

  try {
    const arrayBuffer = await file.arrayBuffer();
    const dataset = parseFinancialWorkbook(arrayBuffer, safeFileName);

    try {
      await fs.mkdir(path.dirname(UPLOADED_DATA_PATH), { recursive: true });
      await fs.writeFile(UPLOADED_DATA_PATH, JSON.stringify(dataset, null, 2), 'utf-8');
    } catch {
      // Si el sistema de archivos es de solo lectura, se retorna igualmente la vista procesada en memoria
    }

    revalidatePath('/');
    return {
      success: true,
      dataset,
    };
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

export async function resetFinancialDatasetAction(): Promise<{
  success: boolean;
  dataset: FinancialDataset;
}> {
  await requireAuthenticatedAdmin();

  try {
    await fs.unlink(UPLOADED_DATA_PATH);
  } catch {
    // Ignorar si no existía
  }

  revalidatePath('/');
  return {
    success: true,
    dataset: INITIAL_FINANCIAL_DATASET,
  };
}
