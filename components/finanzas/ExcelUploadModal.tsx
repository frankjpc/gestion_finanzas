'use client';

import React, { useRef, useState, useTransition } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  UploadCloud,
  X,
} from 'lucide-react';
import { FinancialDataset } from '@/lib/types';
import {
  resetFinancialDatasetAction,
  uploadExcelAction,
} from '@/app/actions/finanzas';

interface ExcelUploadModalProps {
  open: boolean;
  isDefaultSeed: boolean;
  currentFileName: string;
  onClose: () => void;
  onDatasetUpdated: (dataset: FinancialDataset) => void;
}

export default function ExcelUploadModal({
  open,
  isDefaultSeed,
  currentFileName,
  onClose,
  onDatasetUpdated,
}: ExcelUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  const processFile = (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const formData = new FormData();
    formData.append('file', file);

    startTransition(async () => {
      const res = await uploadExcelAction(formData);
      if (res.success && res.dataset) {
        onDatasetUpdated(res.dataset);
        setSuccessMsg(
          `Archivo "${file.name}" cargado con éxito (${res.dataset.tesoreria.length} pagos en Tesorería, ${res.dataset.ingresos.length} ingresos y ${res.dataset.gastos.length} gastos).`
        );
      } else {
        setErrorMsg(res.error || 'Error al leer el archivo Excel.');
      }
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleResetSeed = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await resetFinancialDatasetAction();
      if (res.success) {
        onDatasetUpdated(res.dataset);
        setSuccessMsg('Se restauraron los datos base del archivo trimestral.');
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-zinc-200 rounded-[28px] p-6 w-full max-w-md shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Cargar o Actualizar Excel
              </h3>
              <p className="text-[11px] text-zinc-400 truncate max-w-[240px]">
                Activo: {currentFileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Zona Drag & Drop */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv"
          onChange={handleFileChange}
          className="hidden"
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => !isPending && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-7 text-center transition cursor-pointer ${
            dragActive
              ? 'border-purple-600 bg-purple-50/70'
              : 'border-zinc-200 hover:border-purple-400 hover:bg-zinc-50/60'
          }`}
        >
          {isPending ? (
            <div className="flex flex-col items-center gap-2 py-2">
              <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
              <p className="text-xs font-semibold text-zinc-700">
                Procesando hojas del libro Excel...
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200/70 text-purple-700 flex items-center justify-center">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-zinc-900 mt-1">
                Haz clic o arrastra tu archivo .xlsx aquí
              </p>
              <p className="text-xs text-zinc-400 max-w-xs">
                Lee automáticamente las hojas <strong>Presupuesto trimestral</strong>,{' '}
                <strong>Tesorería</strong> y <strong>Conversión de Bs. a USDT</strong>.
              </p>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Acciones inferiores */}
        <div className="flex items-center justify-between gap-2 pt-1">
          {!isDefaultSeed ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleResetSeed}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Excel base</span>
            </button>
          ) : (
            <span className="text-[11px] text-zinc-400">
              Sin conexión a BD externa • 100% local
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
