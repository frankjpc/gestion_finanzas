'use client';

import React, { useTransition } from 'react';
import { motion } from 'framer-motion';
import {
  Archive,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Eye,
  Flag,
  Trash2,
} from 'lucide-react';
import { FinancialWorkspaceState, PeriodoFinanciero } from '@/lib/types';
import {
  computeFinancialSummary,
  formatBs,
  formatUsd,
  formatUsdt,
} from '@/lib/finanzas/formatters';
import { CICLOS_TRIMESTRALES, getNextPeriodoCycle } from '@/lib/finanzas/periodos';
import { deleteArchivedPeriodAction } from '@/app/actions/finanzas';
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
  onWorkspaceUpdated: (workspace: FinancialWorkspaceState) => void;
}

export default function HistorialTabView({
  workspace,
  viewingPeriodId,
  onInspectPeriod,
  onOpenFinalizeModal,
  onWorkspaceUpdated,
}: HistorialTabViewProps) {
  const [isPending, startTransition] = useTransition();

  const activePeriod = workspace.periodos.find(
    (p) => p.id === workspace.activePeriodId
  );
  const archivedPeriods = workspace.periodos.filter(
    (p) => p.id !== workspace.activePeriodId
  );
  const nextCycle = activePeriod
    ? getNextPeriodoCycle(activePeriod.ciclo, activePeriod.anio)
    : null;

  const handleDelete = (period: PeriodoFinanciero) => {
    if (
      !window.confirm(
        `¿Eliminar el registro archivado "${period.etiqueta}" del historial? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await deleteArchivedPeriodAction(period.id);
      if (res.success && res.workspace) {
        onWorkspaceUpdated(res.workspace);
      }
    });
  };

  const renderPeriodCard = (period: PeriodoFinanciero, isActive: boolean) => {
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
        className={`fintech-card-hover bg-white rounded-[24px] p-5 border space-y-4 ${
          isActive
            ? 'border-purple-300/90 shadow-[0_6px_22px_-10px_rgba(104,56,168,0.28)]'
            : 'border-zinc-200/80 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {isActive ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />
                  Período activo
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
            <p className="text-xs text-zinc-400">
              Archivo: <span className="text-zinc-600">{period.dataset.metadata.sourceFileName}</span>
              {finalizedDate && (
                <>
                  {' '}
                  • Cerrado el {finalizedDate}
                  {period.finalizadoPor ? ` por ${period.finalizadoPor}` : ''}
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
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
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDelete(period)}
                title="Eliminar período del historial"
                className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-rose-50 text-zinc-400 hover:text-rose-600 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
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
              Liquidez USDT
            </span>
            <span className="text-sm font-bold text-zinc-900 font-mono">
              {formatUsdt(summary.usdtDisponibleActual)}
            </span>
            <span className="text-[10px] text-zinc-400 font-mono block">
              Saldo: {formatUsd(summary.saldoTrimestralUsd)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Cabecera del ciclo anual de trimestres */}
      <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-50 border border-purple-200/70 text-purple-700 flex items-center justify-center shrink-0">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 tracking-tight">
                Ciclo de Períodos e Historial Trimestral
              </h2>
              <p className="text-xs text-zinc-500">
                Al finalizar un trimestre se archiva su dashboard completo y se abre el siguiente período del ciclo anual.
              </p>
            </div>
          </div>

          {nextCycle && (
            <div className="inline-flex items-center gap-2 bg-zinc-50 border border-zinc-200/80 rounded-full px-3.5 py-1.5 text-xs text-zinc-600 shrink-0">
              <span className="text-zinc-400">Próximo período:</span>
              <strong className="text-purple-700 font-semibold">{nextCycle.etiqueta}</strong>
            </div>
          )}
        </div>

        {/* Línea visual del ciclo anual con aparición secuencial izq -> der (stagger 70ms) */}
        <motion.div
          variants={STAGGER_70_CONTAINER}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          {CICLOS_TRIMESTRALES.map((ciclo, idx) => {
            const isCurrent = activePeriod?.ciclo === ciclo.id;
            return (
              <motion.div
                key={ciclo.id}
                variants={FADE_LEFT_ITEM}
                className={`fintech-card-hover rounded-2xl p-3 border flex items-center justify-between ${
                  isCurrent
                    ? 'bg-purple-50/70 border-purple-300 text-purple-950'
                    : 'bg-zinc-50/70 border-zinc-200/60 text-zinc-600'
                }`}
              >
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold opacity-70 block">
                    Trimestre {idx + 1}
                  </span>
                  <span className="text-xs font-semibold">{ciclo.label}</span>
                </div>
                {isCurrent ? (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#6838a8] text-white">
                    Actual
                  </span>
                ) : (
                  <ArrowRight className="w-3.5 h-3.5 opacity-40" />
                )}
              </motion.div>
            );
          })}
        </motion.div>
      </div>

      {/* Período Activo con fade-up suave posterior al ciclo */}
      {activePeriod && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.14, ease: FINTECH_EASE }}
          className="space-y-2.5"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 px-1">
            Período en curso
          </h3>
          {renderPeriodCard(activePeriod, true)}
        </motion.div>
      )}

      {/* Períodos Archivados / Finalizados con fade-up suave */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.2, ease: FINTECH_EASE }}
        className="space-y-2.5"
      >
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Períodos finalizados ({archivedPeriods.length})
          </h3>
        </div>

        {archivedPeriods.length === 0 ? (
          <div className="bg-white rounded-[24px] p-8 border border-dashed border-zinc-200 text-center space-y-2">
            <div className="w-11 h-11 rounded-full bg-zinc-50 border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
              <Archive className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-zinc-700">
              Todavía no hay trimestres finalizados
            </p>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Cuando cierres <strong>{activePeriod?.etiqueta}</strong> con el botón{' '}
              <strong>Finalizar período</strong> o cargues un Excel como nuevo período, quedará guardado aquí para consultarlo cuando quieras.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {archivedPeriods.map((period) => renderPeriodCard(period, false))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
