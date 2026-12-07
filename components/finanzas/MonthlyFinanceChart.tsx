'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BarChart3, CalendarDays } from 'lucide-react';
import { PagoTesoreria, ResumenMensual } from '@/lib/types';
import { formatShortDate, formatUsd } from '@/lib/finanzas/formatters';

interface MonthlyFinanceChartProps {
  historicoMensual: ResumenMensual[];
  tesoreria: PagoTesoreria[];
  onInspectPresupuesto?: () => void;
}

export default function MonthlyFinanceChart({
  historicoMensual,
  tesoreria,
  onInspectPresupuesto,
}: MonthlyFinanceChartProps) {
  const [chartMode, setChartMode] = useState<'mensual' | 'fechas'>('mensual');

  const maxMonthlyVal = useMemo(() => {
    const vals = historicoMensual.flatMap((m) => [m.ingresosUsd, m.gastosUsd]);
    return Math.max(...vals, 50);
  }, [historicoMensual]);

  // Agrupar cantidad de pagos y monto USD por fecha exacta en Tesorería
  const pagosPorFecha = useMemo(() => {
    const map = new Map<string, { count: number; totalUsd: number }>();
    for (const p of tesoreria) {
      if (!p.fecha) continue;
      const prev = map.get(p.fecha) || { count: 0, totalUsd: 0 };
      prev.count += 1;
      prev.totalUsd += p.montoUsd;
      map.set(p.fecha, prev);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, info]) => ({
        fecha,
        label: fecha.slice(8, 10) + '/' + fecha.slice(5, 7),
        count: info.count,
        totalUsd: info.totalUsd,
      }));
  }, [tesoreria]);

  const maxDailyCount = useMemo(
    () => Math.max(...pagosPorFecha.map((d) => d.count), 1),
    [pagosPorFecha]
  );

  return (
    <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] h-full flex flex-col justify-between space-y-4">
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-zinc-900 tracking-tight">
            {chartMode === 'mensual'
              ? 'Ingresos vs. Egresos por Mes ($)'
              : 'Frecuencia de Pagos por Fecha'}
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            {chartMode === 'mensual'
              ? 'Evolución histórica del presupuesto en dólares BCV'
              : `${pagosPorFecha.length} fechas con pagos registrados en Tesorería`}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center bg-zinc-100 p-0.5 rounded-full border border-zinc-200/60">
            <button
              type="button"
              onClick={() => setChartMode('mensual')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition cursor-pointer ${
                chartMode === 'mensual'
                  ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              <span>Mensual</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('fechas')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition cursor-pointer ${
                chartMode === 'fechas'
                  ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <CalendarDays className="w-3 h-3" />
              <span>Por Fecha</span>
            </button>
          </div>

          {onInspectPresupuesto && (
            <button
              type="button"
              onClick={onInspectPresupuesto}
              title="Ver detalle de Presupuesto"
              className="w-8 h-8 rounded-full border border-zinc-200/80 hover:bg-zinc-50 text-zinc-600 flex items-center justify-center transition cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Leyenda */}
      {chartMode === 'mensual' ? (
        <div className="flex items-center gap-4 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6838a8]" />
            Ingresos ($)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            Gastos ($)
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-4 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" />
            Personas que pagaron ese día
          </span>
        </div>
      )}

      {/* Área de Barras */}
      {chartMode === 'mensual' ? (
        <div className="h-[185px] flex items-end justify-between gap-2 pt-4 pb-1 px-1">
          {historicoMensual.map((item) => {
            const ingPct = Math.max(
              item.ingresosUsd > 0 ? 8 : 2,
              Math.round((item.ingresosUsd / maxMonthlyVal) * 100)
            );
            const gasPct = Math.max(
              item.gastosUsd > 0 ? 8 : 2,
              Math.round((item.gastosUsd / maxMonthlyVal) * 100)
            );

            return (
              <div
                key={item.mes}
                className="flex-1 flex flex-col items-center h-full justify-end group relative"
              >
                {/* Tooltip flotante */}
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-11 left-1/2 -translate-x-1/2 z-20 bg-zinc-900 text-white text-[10px] font-mono rounded-lg px-2 py-1 whitespace-nowrap shadow-md">
                  <div>Ing: {formatUsd(item.ingresosUsd)}</div>
                  <div>Gas: {formatUsd(item.gastosUsd)}</div>
                </div>

                <div className="w-full flex items-end justify-center gap-1 h-[145px]">
                  <div
                    style={{ height: `${ingPct}%` }}
                    className={`w-2.5 sm:w-3.5 rounded-t-full transition-all duration-300 ${
                      item.ingresosUsd > 0
                        ? 'bg-gradient-to-t from-[#582d90] to-[#9333ea]'
                        : 'bg-zinc-100'
                    }`}
                  />
                  <div
                    style={{ height: `${gasPct}%` }}
                    className={`w-2.5 sm:w-3.5 rounded-t-full transition-all duration-300 ${
                      item.gastosUsd > 0
                        ? 'bg-gradient-to-t from-rose-500 to-rose-300'
                        : 'bg-zinc-100'
                    }`}
                  />
                </div>
                <span className="text-[11px] font-medium text-zinc-500 mt-2">
                  {item.mes}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="h-[185px] flex items-end gap-1.5 pt-4 pb-1 overflow-x-auto">
          {pagosPorFecha.map((d) => {
            const pct = Math.max(10, Math.round((d.count / maxDailyCount) * 100));
            return (
              <div
                key={d.fecha}
                className="min-w-[26px] flex-1 flex flex-col items-center h-full justify-end group relative"
              >
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-11 left-1/2 -translate-x-1/2 z-20 bg-zinc-900 text-white text-[10px] font-mono rounded-lg px-2 py-1 whitespace-nowrap shadow-md">
                  <div>{formatShortDate(d.fecha)}</div>
                  <div>
                    {d.count} {d.count === 1 ? 'pago' : 'pagos'} • {formatUsd(d.totalUsd)}
                  </div>
                </div>

                <span className="text-[9px] font-mono font-semibold text-purple-700 mb-1">
                  {d.count}
                </span>
                <div className="w-full flex items-end justify-center h-[125px]">
                  <div
                    style={{ height: `${pct}%` }}
                    className="w-3.5 rounded-t-full bg-gradient-to-t from-[#582d90] to-[#a855f7] group-hover:brightness-110 transition-all"
                  />
                </div>
                <span className="text-[9px] font-mono text-zinc-400 mt-1.5">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
