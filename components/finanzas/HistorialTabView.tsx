'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarRange,
  CheckCircle2,
  Eye,
  Flag,
  Folder,
  FolderOpen,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { FinancialWorkspaceState, PeriodoFinanciero } from '@/lib/types';
import {
  computeFinancialSummary,
  formatBs,
  formatUsd,
} from '@/lib/finanzas/formatters';
import {
  CICLOS_TRIMESTRALES,
  comparePeriods,
  getNextPeriodoCycle,
} from '@/lib/finanzas/periodos';
import {
  deleteArchivedPeriodAction,
  reactivatePeriodAction,
} from '@/app/actions/finanzas';
import {
  FADE_LEFT_ITEM,
  FINTECH_EASE,
  STAGGER_70_CONTAINER,
} from './motion-presets';

interface HistorialTabViewProps {
  workspace: FinancialWorkspaceState;
  viewingPeriodId: string;
  onInspectPeriod: (periodId: string) => void;
  onOpenFinalizeModal: () => void;
  onOpenUploadModal?: () => void;
  onWorkspaceUpdated: (workspace: FinancialWorkspaceState) => void;
}

const CICLO_SHORT_LABELS: Record<string, string> = {
  'ene-abr': 'Ene–Abr',
  'abr-jul': 'May–Jul',
  'sep-dic': 'Sep–Dic',
};

export default function HistorialTabView({
  workspace,
  viewingPeriodId,
  onInspectPeriod,
  onOpenFinalizeModal,
  onOpenUploadModal,
  onWorkspaceUpdated,
}: HistorialTabViewProps) {
  const [isPending, startTransition] = useTransition();

  const activePeriod = workspace.periodos.find(
    (p) => p.id === workspace.activePeriodId
  );

  // Años disponibles ordenados de más reciente a más antiguo
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const p of workspace.periodos) {
      set.add(p.anio);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [workspace.periodos]);

  const defaultYear =
    activePeriod?.anio || availableYears[0] || new Date().getFullYear();
  const [openYear, setOpenYear] = useState<number>(defaultYear);

  // Si el año abierto ya no existe tras eliminar un período, volver al más reciente
  const effectiveOpenYear = availableYears.includes(openYear)
    ? openYear
    : defaultYear;

  const nextCycle = activePeriod
    ? getNextPeriodoCycle(activePeriod.ciclo, activePeriod.anio)
    : null;

  // Resumen consolidado por carpeta de año
  const yearFolders = useMemo(() => {
    return availableYears.map((anio) => {
      const periodsInYear = workspace.periodos
        .filter((p) => p.anio === anio)
        .sort(comparePeriods);

      let totalIngresosUsd = 0;
      let totalGastosUsd = 0;
      let latestLiquidezUsd = 0;

      for (const p of periodsInYear) {
        const s = computeFinancialSummary(p.dataset);
        totalIngresosUsd += s.totalIngresosUsd;
        totalGastosUsd += s.totalGastosUsd;
        latestLiquidezUsd = s.disponibleTotalConReservaUsd;
      }

      const hasActive = periodsInYear.some(
        (p) => p.id === workspace.activePeriodId
      );

      const loadedCycles = new Set(periodsInYear.map((p) => p.ciclo));

      return {
        anio,
        periods: periodsInYear,
        loadedCount: loadedCycles.size,
        hasActive,
        totalIngresosUsd,
        totalGastosUsd,
        latestLiquidezUsd,
      };
    });
  }, [availableYears, workspace.periodos, workspace.activePeriodId]);

  const openFolderData = useMemo(
    () => yearFolders.find((f) => f.anio === effectiveOpenYear) || yearFolders[0],
    [yearFolders, effectiveOpenYear]
  );

  const handleDelete = (period: PeriodoFinanciero) => {
    if (
      !window.confirm(
        `¿Eliminar el registro archivado "${period.etiqueta}" del historial? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      try {
        const res = await deleteArchivedPeriodAction(period.id);
        if (res.success && res.workspace) {
          onWorkspaceUpdated(res.workspace);
        }
      } catch {
        // Ignorar error de red transitorio
      }
    });
  };

  const handleReactivate = (period: PeriodoFinanciero) => {
    startTransition(async () => {
      try {
        const res = await reactivatePeriodAction(period.id);
        if (res.success && res.workspace) {
          onWorkspaceUpdated(res.workspace);
        }
      } catch {
        // Ignorar error de red transitorio
      }
    });
  };

  const renderPeriodCard = (
    period: PeriodoFinanciero,
    isActive: boolean,
    trimesterNumber: number
  ) => {
    const summary = computeFinancialSummary(period.dataset);
    const isCurrentlyViewed = period.id === viewingPeriodId;
    const finalizedDate = period.finalizadoAt
      ? new Date(period.finalizadoAt).toLocaleDateString('es-VE', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : null;

    return (
      <div
        key={period.id}
        className={`fintech-card-hover bg-white rounded-[22px] p-4 sm:p-5 border space-y-4 ${
          isActive
            ? 'border-purple-300/90 shadow-[0_6px_22px_-10px_rgba(104,56,168,0.28)]'
            : 'border-zinc-200/80 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
                Trimestre {trimesterNumber}
              </span>

              {isActive ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />
                  Período en curso
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Período finalizado
                </span>
              )}

              {isCurrentlyViewed && (
                <span className="text-[10px] font-medium text-zinc-500 bg-zinc-100 px-2 py-0.5 rounded-full">
                  En pantalla
                </span>
              )}
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-zinc-900 tracking-tight">
              {period.etiqueta}
            </h3>
            <p className="text-xs text-zinc-400 break-words">
              Archivo:{' '}
              <span className="text-zinc-600">
                {period.dataset.metadata.sourceFileName}
              </span>
              {finalizedDate && (
                <>
                  {' '}
                  • Cerrado el {finalizedDate}
                  {period.finalizadoPor ? ` por ${period.finalizadoPor}` : ''}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onInspectPeriod(period.id)}
              className={`fintech-btn-hover h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isCurrentlyViewed
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isCurrentlyViewed ? 'Ver resumen' : 'Abrir dashboard'}</span>
            </button>

            {isActive ? (
              <button
                type="button"
                onClick={onOpenFinalizeModal}
                className="fintech-btn-hover h-9 px-3.5 rounded-full bg-[#6838a8] hover:bg-[#582d90] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Finalizar período</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleReactivate(period)}
                  title="Reactivar este período como el período en curso sin perder sus datos"
                  className="fintech-btn-hover h-9 px-3 rounded-full bg-purple-50 hover:bg-purple-100 border border-purple-200/80 text-purple-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reactivar</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(period)}
                  title="Eliminar período del historial"
                  className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-rose-50 text-zinc-400 hover:text-rose-600 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Métricas consolidadas del período */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-zinc-50/90 border border-zinc-200/60 rounded-2xl p-3.5">
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-medium block">
              Ingresos
            </span>
            <span className="text-sm font-bold text-purple-700 font-mono">
              {formatUsd(summary.totalIngresosUsd)}
            </span>
            <span className="text-[10px] text-zinc-400 font-mono block">
              {formatBs(summary.totalIngresosBs)}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-medium block">
              Gastos
            </span>
            <span className="text-sm font-bold text-rose-600 font-mono">
              {formatUsd(summary.totalGastosUsd)}
            </span>
            <span className="text-[10px] text-zinc-400 font-mono block">
              {formatBs(summary.totalGastosBs)}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-medium block">
              Tesorería
            </span>
            <span className="text-sm font-bold text-zinc-900 font-mono">
              {summary.personasUnicasCount} personas
            </span>
            <span className="text-[10px] text-zinc-400 font-mono block">
              {summary.pagosTesoreriaCount} pagos confirmados
            </span>
          </div>

          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-medium block">
              Liquidez Neta
            </span>
            <span className="text-sm font-bold text-zinc-900 font-mono">
              {formatUsd(summary.disponibleTotalConReservaUsd)}
            </span>
            <span className="text-[10px] text-zinc-400 font-mono block">
              {summary.usdtDisponibleActual.toFixed(2)} USDT + $
              {summary.divisasEfectivoActualUsd.toFixed(2)} efec.
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Cabecera + Grid de Carpetas por Año */}
      <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-50 border border-purple-200/70 text-purple-700 flex items-center justify-center shrink-0">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 tracking-tight">
                Carpetas de Finanzas por Año
              </h2>
              <p className="text-xs text-zinc-500">
                Cada año agrupa sus 3 trimestres (Enero–Abril, Mayo–Julio y Septiembre–Diciembre). Al crear un nuevo año se genera su carpeta automáticamente.
              </p>
            </div>
          </div>

          {nextCycle && (
            <div className="inline-flex items-center gap-2 bg-zinc-50 border border-zinc-200/80 rounded-full px-3.5 py-1.5 text-xs text-zinc-600 shrink-0 self-start sm:self-auto">
              <span className="text-zinc-400">Próximo período:</span>
              <strong className="text-purple-700 font-semibold">
                {nextCycle.etiqueta}
              </strong>
            </div>
          )}
        </div>

        {/* Carpetas de Años (2026, 2027, ...) */}
        <motion.div
          variants={STAGGER_70_CONTAINER}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1"
        >
          {yearFolders.map((folder) => {
            const isOpen = folder.anio === effectiveOpenYear;

            return (
              <motion.button
                key={folder.anio}
                type="button"
                variants={FADE_LEFT_ITEM}
                onClick={() => setOpenYear(folder.anio)}
                className="group text-left cursor-pointer focus:outline-none"
              >
                {/* Pestaña superior de carpeta */}
                <div
                  className={`w-24 h-2.5 ml-3 rounded-t-xl border-t border-x transition-colors ${
                    isOpen
                      ? 'bg-purple-100/90 border-purple-300'
                      : 'bg-zinc-100 border-zinc-200/90 group-hover:bg-purple-50 group-hover:border-purple-200'
                  }`}
                />
                {/* Cuerpo de la carpeta */}
                <div
                  className={`fintech-card-hover rounded-2xl rounded-tl-none p-4 border space-y-3 transition-all ${
                    isOpen
                      ? 'bg-gradient-to-br from-purple-50/90 via-white to-white border-purple-300 shadow-[0_8px_24px_-12px_rgba(104,56,168,0.35)]'
                      : 'bg-zinc-50/60 border-zinc-200/80 hover:bg-white hover:border-purple-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          isOpen
                            ? 'bg-[#6838a8] text-white shadow-xs'
                            : 'bg-white border border-zinc-200/80 text-purple-700 group-hover:bg-purple-50'
                        }`}
                      >
                        {isOpen ? (
                          <FolderOpen className="w-5 h-5" />
                        ) : (
                          <Folder className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-base font-bold text-zinc-900 font-mono">
                            Año {folder.anio}
                          </span>
                          {folder.hasActive && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#6838a8] text-white">
                              En curso
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-zinc-500 block">
                          {folder.loadedCount} de 3 trimestres cargados
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Mini indicadores de los 3 trimestres dentro de la carpeta */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {CICLOS_TRIMESTRALES.map((c) => {
                      const match = folder.periods.find((p) => p.ciclo === c.id);
                      const isAct = match?.id === workspace.activePeriodId;
                      return (
                        <span
                          key={c.id}
                          className={`text-center py-1 px-1.5 rounded-lg text-[10px] font-semibold border truncate ${
                            isAct
                              ? 'bg-purple-100 border-purple-300 text-purple-900'
                              : match
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-white/70 border-dashed border-zinc-200 text-zinc-400'
                          }`}
                        >
                          {CICLO_SHORT_LABELS[c.id]}
                        </span>
                      );
                    })}
                  </div>

                  {/* Totales rápidos de la carpeta */}
                  <div className="pt-2 border-t border-zinc-200/60 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-zinc-500">
                      Ing:{' '}
                      <strong className="text-purple-700">
                        {formatUsd(folder.totalIngresosUsd)}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      Gas:{' '}
                      <strong className="text-rose-600">
                        {formatUsd(folder.totalGastosUsd)}
                      </strong>
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      </div>

      {/* Contenido de la Carpeta Abierta (3 Trimestres en orden cronológico) */}
      {openFolderData && (
        <AnimatePresence mode="wait">
          <motion.section
            key={`folder-content-${openFolderData.anio}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: FINTECH_EASE }}
            className="bg-white/70 rounded-[26px] p-4 sm:p-5 border border-purple-200/70 space-y-4"
          >
            {/* Cabecera de la carpeta abierta */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center shrink-0">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900">
                    Carpeta {openFolderData.anio} • Períodos Trimestrales
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    {openFolderData.loadedCount} de 3 trimestres con datos cargados • Ordenados de Enero a Diciembre
                  </p>
                </div>
              </div>

              {onOpenUploadModal && (
                <button
                  type="button"
                  onClick={onOpenUploadModal}
                  className="fintech-btn-hover h-9 px-3.5 rounded-full bg-white hover:bg-purple-50 border border-purple-200 text-purple-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Cargar Excel en {openFolderData.anio}</span>
                </button>
              )}
            </div>

            {/* Los 3 Trimestres del año en orden cronológico */}
            <div className="space-y-3">
              {CICLOS_TRIMESTRALES.map((ciclo, idx) => {
                const matchingPeriods = openFolderData.periods.filter(
                  (p) => p.ciclo === ciclo.id
                );

                if (matchingPeriods.length > 0) {
                  return matchingPeriods.map((period) =>
                    renderPeriodCard(
                      period,
                      period.id === workspace.activePeriodId,
                      idx + 1
                    )
                  );
                }

                // Ranura vacía limpia para un trimestre que aún no se ha cargado
                return (
                  <div
                    key={`${openFolderData.anio}-${ciclo.id}-empty`}
                    className="rounded-[20px] p-4 border border-dashed border-zinc-300/90 bg-zinc-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white border border-zinc-200 text-zinc-400 flex items-center justify-center shrink-0 font-mono text-xs font-bold">
                        T{idx + 1}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-700">
                            {ciclo.label} {openFolderData.anio}
                          </span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-200/70 text-zinc-500">
                            Sin archivo cargado
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Sube el Excel de este trimestre y se ubicará automáticamente aquí dentro de la carpeta {openFolderData.anio}.
                        </p>
                      </div>
                    </div>

                    {onOpenUploadModal && (
                      <button
                        type="button"
                        onClick={onOpenUploadModal}
                        className="h-8 px-3.5 rounded-full bg-white hover:bg-purple-50 border border-zinc-200 hover:border-purple-300 text-xs font-semibold text-zinc-700 hover:text-purple-800 inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 self-start sm:self-auto"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>Cargar Excel</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.section>
        </AnimatePresence>
      )}
    </div>
  );
}
