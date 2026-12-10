'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Info,
  Layers,
  Search,
} from 'lucide-react';
import { MovimientoPresupuesto } from '@/lib/types';
import {
  formatBs,
  formatShortDate,
  formatTasa,
  formatUsd,
} from '@/lib/finanzas/formatters';
import {
  FADE_UP_ITEM,
  FILTER_FADE_TRANSITION,
  FINTECH_EASE,
  STAGGER_60_CONTAINER,
} from './motion-presets';

interface PresupuestoTabViewProps {
  ingresos: MovimientoPresupuesto[];
  gastos: MovimientoPresupuesto[];
}

export default function PresupuestoTabView({
  ingresos,
  gastos,
}: PresupuestoTabViewProps) {
  const [mesFilter, setMesFilter] = useState<string>('Todos');
  const [tipoView, setTipoView] = useState<'gastos' | 'ingresos'>('gastos');
  const [search, setSearch] = useState('');

  const meses = useMemo(() => {
    const set = new Set<string>();
    ingresos.forEach((i) => set.add(i.mes));
    gastos.forEach((g) => set.add(g.mes));
    return Array.from(set);
  }, [ingresos, gastos]);

  const filteredIngresos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingresos.filter((r) => {
      if (mesFilter !== 'Todos' && r.mes !== mesFilter) return false;
      if (!q) return true;
      return r.concepto.toLowerCase().includes(q) || r.fecha.includes(q);
    });
  }, [ingresos, mesFilter, search]);

  const filteredGastos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gastos.filter((r) => {
      if (mesFilter !== 'Todos' && r.mes !== mesFilter) return false;
      if (!q) return true;
      return (
        r.concepto.toLowerCase().includes(q) ||
        (r.categoria || '').toLowerCase().includes(q) ||
        r.fecha.includes(q)
      );
    });
  }, [gastos, mesFilter, search]);

  const sumIngBs = useMemo(
    () => filteredIngresos.reduce((s, r) => s + r.montoBs, 0),
    [filteredIngresos]
  );
  const sumIngUsd = useMemo(
    () => filteredIngresos.reduce((s, r) => s + r.montoUsd, 0),
    [filteredIngresos]
  );
  const sumGasBs = useMemo(
    () => filteredGastos.reduce((s, r) => s + r.montoBs, 0),
    [filteredGastos]
  );
  const sumGasUsd = useMemo(
    () => filteredGastos.reduce((s, r) => s + r.montoUsd, 0),
    [filteredGastos]
  );

  // Agrupación de gastos por categoría
  const categoriasResumen = useMemo(() => {
    const map = new Map<string, { usd: number; bs: number; count: number }>();
    for (const g of filteredGastos) {
      const cat = g.categoria || 'Otros Gastos';
      const cur = map.get(cat) || { usd: 0, bs: 0, count: 0 };
      cur.usd += g.montoUsd;
      cur.bs += g.montoBs;
      cur.count += 1;
      map.set(cat, cur);
    }
    return Array.from(map.entries())
      .map(([categoria, info]) => ({
        categoria,
        ...info,
        pct: sumGasUsd > 0 ? Math.round((info.usd / sumGasUsd) * 100) : 0,
      }))
      .sort((a, b) => b.usd - a.usd);
  }, [filteredGastos, sumGasUsd]);

  const activeRows = tipoView === 'gastos' ? filteredGastos : filteredIngresos;

  return (
    <div className="space-y-4">
      {/* KPIs superiores del filtro seleccionado */}
      <motion.div
        variants={STAGGER_60_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <motion.div
          variants={FADE_UP_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
        >
          <span className="text-[11px] text-zinc-400 uppercase font-medium flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-purple-600" />
            Ingresos ({filteredIngresos.length})
          </span>
          <div className="text-xl font-bold text-purple-700 font-mono mt-1">
            {formatUsd(sumIngUsd)}
          </div>
          <p className="text-xs text-zinc-500 font-mono mt-0.5">{formatBs(sumIngBs)}</p>
        </motion.div>

        <motion.div
          variants={FADE_UP_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
        >
          <span className="text-[11px] text-zinc-400 uppercase font-medium flex items-center gap-1">
            <ArrowDownRight className="w-3.5 h-3.5 text-rose-500" />
            Gastos Operativos ({filteredGastos.length})
          </span>
          <div className="text-xl font-bold text-rose-600 font-mono mt-1">
            {formatUsd(sumGasUsd)}
          </div>
          <p className="text-xs text-zinc-500 font-mono mt-0.5">{formatBs(sumGasBs)}</p>
        </motion.div>

        <motion.div
          variants={FADE_UP_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
        >
          <span
            className="text-[11px] text-zinc-400 uppercase font-medium inline-flex items-center gap-1"
            title="Equivalencia contable calculada a la tasa BCV del día de cada movimiento"
          >
            <span>
              Balance neto · Equivalencia total ($ BCV)
              {mesFilter !== 'Todos' ? ` (${mesFilter})` : ''}
            </span>
            <Info className="w-3 h-3 text-zinc-400 shrink-0" />
          </span>
          <div
            className={`text-xl font-bold font-mono mt-1 ${
              sumIngUsd - sumGasUsd >= 0 ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {formatUsd(sumIngUsd - sumGasUsd)}
          </div>
          <p className="text-xs text-zinc-500 font-mono mt-0.5">
            {sumIngUsd > 0
              ? `${((sumGasUsd / sumIngUsd) * 100).toFixed(2)}% de ingresos ejecutado`
              : 'Sin ingresos en este filtro'}
          </p>
        </motion.div>
      </motion.div>

      {/* Distribución por rubro de gasto + Tabla detallada */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Columna lateral: Desglose de Gastos por Categoría */}
        <div className="lg:col-span-4 bg-white rounded-[24px] p-5 border border-zinc-200/70 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Distribución de Gastos
              </h3>
              <p className="text-[11px] text-zinc-400">Peso porcentual por rubro ($)</p>
            </div>
          </div>

          <div className="space-y-3">
            {categoriasResumen.map((cat, idx) => (
              <div key={`${mesFilter}-${cat.categoria}`} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-800 truncate pr-2">
                    {cat.categoria}
                  </span>
                  <span className="font-mono font-semibold text-zinc-900 shrink-0">
                    {formatUsd(cat.usd)}{' '}
                    <span className="text-[10px] text-zinc-400">({cat.pct}%)</span>
                  </span>
                </div>
                <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: '0%' }}
                    animate={{ width: `${Math.max(4, cat.pct)}%` }}
                    transition={{
                      duration: 0.35,
                      delay: idx * 0.04,
                      ease: FINTECH_EASE,
                    }}
                    className="h-full bg-gradient-to-r from-[#6838a8] to-[#a855f7] rounded-full"
                  />
                </div>
                <p className="text-[10px] text-zinc-400 font-mono">
                  {cat.count} {cat.count === 1 ? 'egreso' : 'egresos'} • {formatBs(cat.bs)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Columna principal: Tabla conmutable Gastos / Ingresos */}
        <div className="lg:col-span-8 bg-white rounded-[24px] p-5 border border-zinc-200/70 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Conmutador Gastos vs Ingresos */}
            <div className="inline-flex items-center bg-zinc-100 p-1 rounded-full border border-zinc-200/60 self-start">
              <button
                type="button"
                onClick={() => setTipoView('gastos')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  tipoView === 'gastos'
                    ? 'bg-[#6838a8] text-white shadow-2xs font-semibold'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Gastos ({filteredGastos.length})
              </button>
              <button
                type="button"
                onClick={() => setTipoView('ingresos')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  tipoView === 'ingresos'
                    ? 'bg-[#6838a8] text-white shadow-2xs font-semibold'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Ingresos ({filteredIngresos.length})
              </button>
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar concepto o persona..."
                className="w-full h-9 pl-8 pr-3 bg-zinc-50 border border-zinc-200/80 focus:border-purple-600 rounded-full text-xs text-zinc-800 focus:outline-none"
              />
            </div>
          </div>

          {/* Filtro por mes */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMesFilter('Todos')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                mesFilter === 'Todos'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
              }`}
            >
              Todo el trimestre
            </button>
            {meses.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMesFilter(mesFilter === m ? 'Todos' : m)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  mesFilter === m
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Tabla con cross-fade rápido al alternar Gastos / Ingresos o mes */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${tipoView}-${mesFilter}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={FILTER_FADE_TRANSITION}
              className="max-h-[460px] overflow-y-auto overflow-x-auto pr-1"
            >
            <table className="w-full min-w-[520px] text-left border-collapse">
              <thead className="sticky top-0 bg-white z-10 shadow-[0_1px_0_0_rgba(244,244,245,1)]">
                <tr className="text-[11px] font-medium text-zinc-400">
                  <th className="pb-2.5 font-medium bg-white">Concepto / Elemento</th>
                  <th className="pb-2.5 font-medium bg-white">Fecha</th>
                  <th className="pb-2.5 font-medium text-right bg-white">Tasa BCV</th>
                  <th className="pb-2.5 font-medium text-right bg-white">Monto (Bs. / $)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs">
                {activeRows.map((row) => (
                  <tr key={row.id} className="hover:bg-zinc-50/70 transition-colors">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-zinc-900">{row.concepto}</p>
                      {row.categoria && (
                        <span className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full inline-block mt-0.5">
                          {row.categoria}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-full">
                        <Calendar className="w-3 h-3 text-zinc-400" />
                        {formatShortDate(row.fecha)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-zinc-500 whitespace-nowrap">
                      Bs. {formatTasa(row.tasaBcv)}
                    </td>
                    <td className="py-2.5 text-right font-mono whitespace-nowrap">
                      <p className="font-semibold text-zinc-900">
                        {formatBs(row.montoBs)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          row.tipo === 'gasto' ? 'text-rose-600' : 'text-purple-700'
                        }`}
                      >
                        {formatUsd(row.montoUsd)}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
