'use client';

import React, { useState, useTransition } from 'react';
import { AlertCircle, ArrowRight, Flag, Loader2, X } from 'lucide-react';
import {
  FinancialWorkspaceState,
  PeriodoCicloId,
  PeriodoFinanciero,
} from '@/lib/types';
import {
  computeFinancialSummary,
  formatUsd,
  formatUsdt,
} from '@/lib/finanzas/formatters';
import {
  CICLOS_TRIMESTRALES,
  getNextPeriodoCycle,
} from '@/lib/finanzas/periodos';
import { finalizeCurrentPeriodAction } from '@/app/actions/finanzas';

interface FinalizePeriodModalProps {
  open: boolean;
  activePeriod: PeriodoFinanciero;
  onClose: () => void;
  onFinalized: (workspace: FinancialWorkspaceState) => void;
}

export default function FinalizePeriodModal({
  open,
  activePeriod,
  onClose,
  onFinalized,
}: FinalizePeriodModalProps) {
  const nextSuggestion = getNextPeriodoCycle(activePeriod.ciclo, activePeriod.anio);
  const [nextCiclo, setNextCiclo] = useState<PeriodoCicloId>(nextSuggestion.ciclo);
  const [nextAnio, setNextAnio] = useState<number>(nextSuggestion.anio);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  const summary = computeFinancialSummary(activePeriod.dataset);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('nextCiclo', nextCiclo);
    formData.append('nextAnio', String(nextAnio));

    startTransition(async () => {
      try {
        const res = await finalizeCurrentPeriodAction(formData);
        if (res.success && res.workspace) {
          onFinalized(res.workspace);
          onClose();
        } else {
          setErrorMsg(res.error || 'No se pudo finalizar el período.');
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error && err.message
            ? `Error al finalizar el período: ${err.message}`
            : 'No se pudo conectar con el servidor. Recarga la página e inténtalo de nuevo.'
        );
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-zinc-200 rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Finalizar período actual
              </h3>
              <p className="text-[11px] text-zinc-400">
                Se archivará en Historial y se abrirá un nuevo dashboard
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

        {/* Resumen del trimestre que cierra */}
        <div className="bg-zinc-50 border border-zinc-200/70 rounded-2xl p-3.5 space-y-2">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
            Período a cerrar y archivar
          </span>
          <p className="text-sm font-bold text-zinc-900">{activePeriod.etiqueta}</p>
          <div className="grid grid-cols-3 gap-2 pt-1 text-xs font-mono">
            <div>
              <span className="text-[10px] font-sans text-zinc-400 block">Ingresos</span>
              <span className="font-semibold text-purple-700">
                {formatUsd(summary.totalIngresosUsd)}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-zinc-400 block">Gastos</span>
              <span className="font-semibold text-rose-600">
                {formatUsd(summary.totalGastosUsd)}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-zinc-400 block">Reserva USDT</span>
              <span className="font-semibold text-zinc-900">
                {formatUsdt(summary.usdtDisponibleActual)}
              </span>
            </div>
          </div>
        </div>

        {/* Selector del próximo trimestre */}
        <form onSubmit={handleConfirm} className="space-y-3.5">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-700 block">
              Siguiente período a abrir
            </label>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={nextCiclo}
                onChange={(e) => setNextCiclo(e.target.value as PeriodoCicloId)}
                className="col-span-2 h-10 bg-zinc-50 border border-zinc-200 focus:border-purple-600 rounded-xl px-3 text-xs font-medium text-zinc-900 focus:outline-none"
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
                value={nextAnio}
                onChange={(e) =>
                  setNextAnio(parseInt(e.target.value, 10) || nextSuggestion.anio)
                }
                className="h-10 bg-zinc-50 border border-zinc-200 focus:border-purple-600 rounded-xl px-3 text-xs font-mono font-semibold text-zinc-900 focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-zinc-400">
              El remanente de reserva USDT ({formatUsdt(summary.usdtDisponibleActual)}) y divisas se trasladará al nuevo período.
            </p>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-full border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="h-10 px-5 rounded-full bg-[#6838a8] hover:bg-[#582d90] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Finalizando...</span>
                </>
              ) : (
                <>
                  <span>Confirmar cierre</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
