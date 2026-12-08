'use client';

import React, { useRef, useState, useTransition } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  FinancialWorkspaceState,
  PeriodoCicloId,
  PeriodoFinanciero,
} from '@/lib/types';
import {
  CICLOS_TRIMESTRALES,
  buildPeriodoLabel,
} from '@/lib/finanzas/periodos';
import {
  ExcelPreviewResult,
  ExcelUploadDestination,
  previewExcelAction,
  resetFinancialWorkspaceAction,
  uploadExcelAction,
} from '@/app/actions/finanzas';

interface ExcelUploadModalProps {
  open: boolean;
  activePeriod: PeriodoFinanciero;
  onClose: () => void;
  onWorkspaceUpdated: (
    workspace: FinancialWorkspaceState,
    options?: { inspectPeriodId?: string; openHistorial?: boolean }
  ) => void;
}

export default function ExcelUploadModal({
  open,
  activePeriod,
  onClose,
  onWorkspaceUpdated,
}: ExcelUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<ExcelPreviewResult['preview'] | null>(
    null
  );
  const [destination, setDestination] =
    useState<ExcelUploadDestination>('update_current');
  const [ciclo, setCiclo] = useState<PeriodoCicloId>(activePeriod.ciclo);
  const [anio, setAnio] = useState<number>(activePeriod.anio);
  const [showManualOverride, setShowManualOverride] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  const resetSelection = () => {
    setSelectedFile(null);
    setPreviewData(null);
    setShowManualOverride(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetSelection();
    onClose();
  };

  const inspectFile = (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedFile(file);
    setPreviewData(null);
    setShowManualOverride(false);

    const formData = new FormData();
    formData.append('file', file);

    startTransition(async () => {
      try {
        const res = await previewExcelAction(formData);
        if (res.success && res.preview) {
          setPreviewData(res.preview);
          setDestination(res.preview.suggestedDestination);
          setCiclo(res.preview.detected.ciclo);
          setAnio(res.preview.detected.anio);
        } else {
          setSelectedFile(null);
          setErrorMsg(res.error || 'No se pudo analizar el archivo seleccionado.');
        }
      } catch (err) {
        setSelectedFile(null);
        setErrorMsg(
          err instanceof Error && err.message
            ? `Error al analizar el archivo: ${err.message}`
            : 'No se pudo conectar con el servidor para analizar el Excel. Recarga la página e inténtalo de nuevo.'
        );
      }
    });
  };

  const handleConfirmImport = () => {
    if (!selectedFile) return;
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('mode', destination);
    formData.append('ciclo', ciclo);
    formData.append('anio', String(anio));

    startTransition(async () => {
      try {
        const res = await uploadExcelAction(formData);
        if (res.success && res.workspace) {
          const savedLabel = res.savedLabel || buildPeriodoLabel(ciclo, anio);
          if (res.savedDestination === 'historial') {
            onWorkspaceUpdated(res.workspace, { openHistorial: true });
            setSuccessMsg(
              `Guardado en Historial ${anio} (${savedLabel}) sin modificar tu período en curso.`
            );
          } else {
            onWorkspaceUpdated(res.workspace, {
              inspectPeriodId: res.savedPeriodId,
            });
            setSuccessMsg(`Datos importados correctamente en "${savedLabel}".`);
          }
          setSelectedFile(null);
          setPreviewData(null);
        } else {
          setErrorMsg(res.error || 'Error al guardar el archivo Excel.');
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error && err.message
            ? `Error al guardar el archivo: ${err.message}`
            : 'Ocurrió un error al importar el archivo. Recarga la página e inténtalo nuevamente.'
        );
      }
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) inspectFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) inspectFile(file);
  };

  const handleResetSeed = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      try {
        const res = await resetFinancialWorkspaceAction();
        if (res.success) {
          onWorkspaceUpdated(res.workspace);
          setSuccessMsg('Se restauró el período base Septiembre – Diciembre 2026.');
        }
      } catch {
        setErrorMsg('No se pudo restaurar el período base. Recarga la página e inténtalo de nuevo.');
      }
    });
  };

  const destinationLabel =
    destination === 'historial'
      ? `Historial ${anio}`
      : destination === 'new_period'
      ? `Nuevo período activo (${buildPeriodoLabel(ciclo, anio)})`
      : `Período en curso (${activePeriod.etiqueta})`;

  const isDefaultSeed = activePeriod.dataset.metadata.isDefaultSeed;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-zinc-200 rounded-[28px] p-5 sm:p-6 w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-zinc-900">
                Carga Inteligente de Excel
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                Detecta el trimestre y año automáticamente al subir tu archivo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input oculto */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Paso 1: Zona Drag & Drop (cuando no hay vista previa aún) */}
        {!previewData && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => !isPending && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition cursor-pointer ${
              dragActive
                ? 'border-purple-600 bg-purple-50/80 scale-[1.01]'
                : 'border-zinc-200 hover:border-purple-400 hover:bg-zinc-50/70'
            }`}
          >
            {isPending ? (
              <div className="flex flex-col items-center gap-2.5 py-2">
                <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
                <p className="text-xs font-semibold text-zinc-800">
                  Analizando hojas, fechas y período del Excel...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200/70 text-purple-700 flex items-center justify-center">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-zinc-900 mt-1">
                  Arrastra y suelta tu archivo .xlsx aquí
                </p>
                <p className="text-xs text-zinc-500">
                  o <span className="text-purple-700 font-semibold underline">haz clic para buscarlo</span>
                </p>
                <p className="text-[11px] text-zinc-400 max-w-xs mt-1">
                  Los trimestres pasados (ej. Mayo – Julio) se enviarán automáticamente a <strong>Historial</strong> sin alterar el período en curso.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Paso 2: Vista Previa Inteligente antes de guardar */}
        {previewData && (
          <div className="space-y-3">
            <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-purple-800 text-[11px] font-semibold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Detección Automática</span>
                </div>
                <button
                  type="button"
                  onClick={resetSelection}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
                >
                  Cambiar archivo
                </button>
              </div>

              <div className="text-sm font-bold text-zinc-900">
                Detectado: {buildPeriodoLabel(ciclo, anio)}
              </div>
              <div className="text-xs text-purple-900 font-medium">
                Destino:{' '}
                <span className="inline-block bg-white border border-purple-200 px-2.5 py-0.5 rounded-full font-semibold text-purple-800">
                  {destinationLabel}
                </span>
              </div>

              <p className="text-[11px] text-zinc-600">
                Archivo: <strong className="font-medium">{previewData.fileName}</strong> •{' '}
                {previewData.stats.tesoreriaCount} pagos · {previewData.stats.ingresosCount}{' '}
                ingresos · {previewData.stats.gastosCount} gastos
                {previewData.stats.divisasEfectivoCount > 0
                  ? ` · ${previewData.stats.divisasEfectivoCount} compras efectivo`
                  : ''}
              </p>
            </div>

            {/* Aviso si ya existe un período igual */}
            {previewData.willOverwriteExisting && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Ya existe un registro para{' '}
                  <strong>{previewData.existingPeriodLabel || buildPeriodoLabel(ciclo, anio)}</strong>.
                  Al confirmar se actualizarán los datos de ese período.
                </span>
              </div>
            )}

            {/* Opción discreta de ajuste manual solo en caso de excepción */}
            <div>
              <button
                type="button"
                onClick={() => setShowManualOverride((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-800 cursor-pointer"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showManualOverride ? 'rotate-180' : ''
                  }`}
                />
                <span>Ajustar período o destino manualmente (opcional)</span>
              </button>

              {showManualOverride && (
                <div className="mt-2 bg-zinc-50 border border-zinc-200/80 rounded-2xl p-3 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={ciclo}
                      onChange={(e) => setCiclo(e.target.value as PeriodoCicloId)}
                      className="col-span-2 h-9 bg-white border border-zinc-200 rounded-xl px-2.5 text-xs font-medium text-zinc-900 focus:outline-none focus:border-purple-600"
                    >
                      {CICLOS_TRIMESTRALES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={2020}
                      max={2100}
                      value={anio}
                      onChange={(e) =>
                        setAnio(parseInt(e.target.value, 10) || activePeriod.anio)
                      }
                      className="h-9 bg-white border border-zinc-200 rounded-xl px-2.5 text-xs font-mono font-semibold text-zinc-900 focus:outline-none focus:border-purple-600"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    {[
                      { id: 'historial', label: 'Guardar en Historial' },
                      { id: 'update_current', label: 'Período en curso' },
                      { id: 'new_period', label: 'Abrir nuevo activo' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDestination(opt.id as ExcelUploadDestination)
                        }
                        className={`py-1.5 px-2 rounded-xl font-medium border transition cursor-pointer ${
                          destination === opt.id
                            ? 'bg-[#6838a8] text-white border-[#6838a8]'
                            : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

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
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
          {!isDefaultSeed && !previewData ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleResetSeed}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar base</span>
            </button>
          ) : (
            <span className="text-[11px] text-zinc-400">
              Máx. 5 MB • .xlsx / .csv
            </span>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleClose}
              className="h-9 px-4 rounded-full border border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-medium cursor-pointer"
            >
              {successMsg ? 'Cerrar' : 'Cancelar'}
            </button>

            {previewData && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmImport}
                className="fintech-btn-hover h-9 px-5 rounded-full bg-[#6838a8] hover:bg-[#582d90] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Importando...</span>
                  </>
                ) : (
                  <span>Confirmar e importar</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
