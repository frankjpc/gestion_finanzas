'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, BarChart3, CalendarDays } from 'lucide-react';
import { PagoTesoreria, ResumenMensual } from '@/lib/types';
import { formatShortDate, formatUsd } from '@/lib/finanzas/formatters';
import { FINTECH_EASE, PILL_SPRING } from './motion-presets';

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
  const [activeMonthKey, setActiveMonthKey] = useState<string | null>(null);
  const [activeDateKey, setActiveDateKey] = useState<string | null>(null);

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

  const activeMonthData = useMemo(
    () => historicoMensual.find((m) => m.mes === activeMonthKey) || null,
    [historicoMensual, activeMonthKey]
  );

  const activeDateData = useMemo(
    () => pagosPorFecha.find((d) => d.fecha === activeDateKey) || null,
    [pagosPorFecha, activeDateKey]
  );

  const scrollbarClasses =
    '[&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-zinc-100 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-300 hover:[&::-webkit-scrollbar-thumb]:bg-purple-400';

  return (
    <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] h-full flex flex-col justify-between space-y-3">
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
              onClick={() => {
                setChartMode('mensual');
                setActiveDateKey(null);
              }}
              className={`relative px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                chartMode === 'mensual'
                  ? 'text-zinc-900 font-semibold'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {chartMode === 'mensual' && (
                <motion.span
                  layoutId="chart-mode-active-pill"
                  transition={PILL_SPRING}
                  className="absolute inset-0 rounded-full bg-white shadow-2xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                <BarChart3 className="w-3 h-3" />
                <span>Mensual</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChartMode('fechas');
                setActiveMonthKey(null);
              }}
              className={`relative px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                chartMode === 'fechas'
                  ? 'text-zinc-900 font-semibold'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {chartMode === 'fechas' && (
                <motion.span
                  layoutId="chart-mode-active-pill"
                  transition={PILL_SPRING}
                  className="absolute inset-0 rounded-full bg-white shadow-2xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                <CalendarDays className="w-3 h-3" />
                <span>Por Fecha</span>
              </span>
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

      {/* Leyenda + Visor de detalle en vivo (nunca se recorta al pasar el cursor) */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px]">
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

        {/* Pill de datos activos al pasar el cursor sobre cualquier barra */}
        {chartMode === 'mensual' && activeMonthData ? (
          <div className="inline-flex items-center gap-2 bg-zinc-900 text-white text-[11px] font-mono rounded-full px-3 py-1 shadow-xs">
            <span className="font-sans font-semibold text-purple-300">
              {activeMonthData.mes}
            </span>
            <span>Ing: {formatUsd(activeMonthData.ingresosUsd)}</span>
            <span className="text-zinc-500">•</span>
            <span>Gas: {formatUsd(activeMonthData.gastosUsd)}</span>
          </div>
        ) : chartMode === 'fechas' && activeDateData ? (
          <div className="inline-flex items-center gap-2 bg-zinc-900 text-white text-[11px] font-mono rounded-full px-3 py-1 shadow-xs">
            <span className="font-sans font-semibold text-purple-300">
              {formatShortDate(activeDateData.fecha)}
            </span>
            <span>
              {activeDateData.count} {activeDateData.count === 1 ? 'pago' : 'pagos'}
            </span>
            <span className="text-zinc-500">•</span>
            <span>{formatUsd(activeDateData.totalUsd)}</span>
          </div>
        ) : (
          <span className="text-[11px] text-zinc-400">
            Pasa el cursor sobre una barra para ver el detalle
          </span>
        )}
      </div>

      {/* Área de Barras con animación suave de altura al alternar modos */}
      <AnimatePresence mode="wait">
      {chartMode === 'mensual' ? (
        <motion.div
          key="chart-mensual"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="h-[190px] flex items-end justify-between gap-2 pt-2 pb-1 px-1"
          onMouseLeave={() => setActiveMonthKey(null)}
        >
          {historicoMensual.map((item, idx) => {
            const ingPct = Math.max(
              item.ingresosUsd > 0 ? 8 : 2,
              Math.round((item.ingresosUsd / maxMonthlyVal) * 100)
            );
            const gasPct = Math.max(
              item.gastosUsd > 0 ? 8 : 2,
              Math.round((item.gastosUsd / maxMonthlyVal) * 100)
            );
            const isHovered = activeMonthKey === item.mes;

            return (
              <div
                key={item.mes}
                onMouseEnter={() => setActiveMonthKey(item.mes)}
                onClick={() =>
                  setActiveMonthKey(isHovered ? null : item.mes)
                }
                className={`flex-1 flex flex-col items-center h-full justify-end rounded-xl py-1 transition cursor-pointer ${
                  isHovered ? 'bg-purple-50/70' : 'hover:bg-zinc-50/80'
                }`}
              >
                <div className="w-full flex items-end justify-center gap-1 h-[145px]">
                  <motion.div
                    initial={{ height: '0%' }}
                    animate={{ height: `${ingPct}%` }}
                    transition={{
                      duration: 0.32,
                      delay: idx * 0.025,
                      ease: FINTECH_EASE,
                    }}
                    className={`w-2.5 sm:w-3.5 rounded-t-full ${
                      item.ingresosUsd > 0
                        ? isHovered
                          ? 'bg-gradient-to-t from-[#4c1d95] to-[#a855f7] scale-x-110 transition-transform'
                          : 'bg-gradient-to-t from-[#582d90] to-[#9333ea]'
                        : 'bg-zinc-100'
                    }`}
                  />
                  <motion.div
                    initial={{ height: '0%' }}
                    animate={{ height: `${gasPct}%` }}
                    transition={{
                      duration: 0.32,
                      delay: idx * 0.025 + 0.03,
                      ease: FINTECH_EASE,
                    }}
                    className={`w-2.5 sm:w-3.5 rounded-t-full ${
                      item.gastosUsd > 0
                        ? isHovered
                          ? 'bg-gradient-to-t from-rose-600 to-rose-400 scale-x-110 transition-transform'
                          : 'bg-gradient-to-t from-rose-500 to-rose-300'
                        : 'bg-zinc-100'
                    }`}
                  />
                </div>
                <span
                  className={`text-[11px] font-medium mt-2 transition-colors ${
                    isHovered ? 'text-purple-800 font-semibold' : 'text-zinc-500'
                  }`}
                >
                  {item.mes}
                </span>
              </div>
            );
          })}
        </motion.div>
      ) : (
        <motion.div
          key="chart-fechas"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className={`h-[205px] flex items-end gap-1.5 pt-2 pb-2.5 px-1 overflow-x-auto ${scrollbarClasses}`}
          onMouseLeave={() => setActiveDateKey(null)}
        >
          {pagosPorFecha.map((d, idx) => {
            const pct = Math.max(10, Math.round((d.count / maxDailyCount) * 100));
            const isHovered = activeDateKey === d.fecha;

            return (
              <div
                key={d.fecha}
                onMouseEnter={() => setActiveDateKey(d.fecha)}
                onClick={() =>
                  setActiveDateKey(isHovered ? null : d.fecha)
                }
                className={`min-w-[34px] flex-1 flex flex-col items-center h-full justify-end rounded-xl py-1 px-0.5 transition cursor-pointer ${
                  isHovered ? 'bg-purple-50/80' : 'hover:bg-zinc-50/80'
                }`}
              >
                <span
                  className={`text-[10px] font-mono font-semibold mb-1 transition-colors ${
                    isHovered ? 'text-purple-900 scale-110' : 'text-purple-700'
                  }`}
                >
                  {d.count}
                </span>
                <div className="w-full flex items-end justify-center h-[132px]">
                  <motion.div
                    initial={{ height: '0%' }}
                    animate={{ height: `${pct}%` }}
                    transition={{
                      duration: 0.32,
                      delay: Math.min(idx * 0.018, 0.18),
                      ease: FINTECH_EASE,
                    }}
                    className={`w-3.5 sm:w-4 rounded-t-full ${
                      isHovered
                        ? 'bg-gradient-to-t from-[#4c1d95] to-[#c084fc] scale-x-110 shadow-xs transition-transform'
                        : 'bg-gradient-to-t from-[#582d90] to-[#a855f7]'
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] font-mono mt-1.5 transition-colors ${
                    isHovered ? 'text-purple-800 font-semibold' : 'text-zinc-400'
                  }`}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
