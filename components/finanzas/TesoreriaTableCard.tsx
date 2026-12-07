'use client';

import React, { useId, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calendar,
  Check,
  Copy,
  Hash,
  Search,
  Users,
} from 'lucide-react';
import { PagoTesoreria } from '@/lib/types';
import {
  formatBs,
  formatShortDate,
  formatTasa,
  formatUsd,
  getInitials,
} from '@/lib/finanzas/formatters';
import { FILTER_FADE_TRANSITION, PILL_SPRING } from './motion-presets';

interface TesoreriaTableCardProps {
  pagos: PagoTesoreria[];
  scrollMaxHeightClass?: string;
  onExpandAll?: () => void;
}

function TesoreriaTableCard({
  pagos,
  scrollMaxHeightClass = 'max-h-[340px]',
  onExpandAll,
}: TesoreriaTableCardProps) {
  const uid = useId();
  const [searchTerm, setSearchTerm] = useState('');
  const [mesFilter, setMesFilter] = useState<string>('Todos');
  const [sortOrder, setSortOrder] = useState<'nro_asc' | 'fecha_desc' | 'monto_desc'>(
    'nro_asc'
  );
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  // Contar cuántos pagos hizo cada integrante (por cédula o nombre)
  const countsByPerson = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of pagos) {
      const key = (p.cedula || p.integrante).replace(/\s+/g, '').toUpperCase();
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [pagos]);

  // Meses disponibles dinámicamente
  const mesesDisponibles = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of pagos) {
      counts.set(p.mes, (counts.get(p.mes) || 0) + 1);
    }
    return Array.from(counts.entries());
  }, [pagos]);

  const filteredPagos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const matches = pagos.filter((p) => {
      if (mesFilter !== 'Todos' && p.mes !== mesFilter) return false;
      if (!q) return true;

      return (
        p.integrante.toLowerCase().includes(q) ||
        p.cedula.toLowerCase().includes(q) ||
        p.referencia.toLowerCase().includes(q) ||
        p.fecha.toLowerCase().includes(q) ||
        formatShortDate(p.fecha).toLowerCase().includes(q) ||
        String(p.nro) === q.replace('#', '')
      );
    });

    return [...matches].sort((a, b) => {
      if (sortOrder === 'fecha_desc') {
        return b.fecha.localeCompare(a.fecha) || b.nro - a.nro;
      }
      if (sortOrder === 'monto_desc') {
        return b.montoUsd - a.montoUsd;
      }
      return a.nro - b.nro;
    });
  }, [pagos, searchTerm, mesFilter, sortOrder]);

  const subtotalBs = useMemo(
    () => filteredPagos.reduce((acc, r) => acc + r.montoBs, 0),
    [filteredPagos]
  );
  const subtotalUsd = useMemo(
    () => filteredPagos.reduce((acc, r) => acc + r.montoUsd, 0),
    [filteredPagos]
  );

  const handleCopyRef = async (ref: string) => {
    if (!ref || ref === '—') return;
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(ref);
      setTimeout(() => setCopiedRef(null), 1800);
    } catch {
      // Ignorar si clipboard no está disponible
    }
  };

  const scrollbarClasses =
    '[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-200 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-300';

  return (
    <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] space-y-4">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-900 tracking-tight">
              Tesorería • Personas que Pagaron
            </h3>
            <span className="bg-purple-50 text-purple-700 border border-purple-200/70 text-[11px] font-semibold px-2.5 py-0.5 rounded-full font-mono">
              {filteredPagos.length}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Padrón nominal con cédula, fecha exacta de pago, referencia bancaria y tasa BCV
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80 lg:w-96">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar persona, cédula, ref o fecha..."
              className="w-full h-10 pl-10 pr-4 bg-zinc-50 border border-zinc-200/80 focus:border-purple-600 rounded-full text-xs sm:text-[13px] text-zinc-800 placeholder-zinc-400 focus:outline-none transition"
            />
          </div>

          {onExpandAll && (
            <button
              type="button"
              onClick={onExpandAll}
              title="Ampliar padrón completo"
              className="w-10 h-10 rounded-full border border-zinc-200/80 hover:bg-zinc-50 text-zinc-600 flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filtros por Mes y Orden con píldoras deslizantes */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="inline-flex flex-wrap items-center bg-zinc-100/90 p-1 rounded-full gap-1 border border-zinc-200/50">
          {[
            { id: 'Todos', label: `Todos (${pagos.length})` },
            ...mesesDisponibles.map(([mes, count]) => ({
              id: mes,
              label: `${mes} (${count})`,
            })),
          ].map((item) => {
            const isActive = mesFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setMesFilter(
                    item.id === 'Todos'
                      ? 'Todos'
                      : mesFilter === item.id
                      ? 'Todos'
                      : item.id
                  )
                }
                className={`relative px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white font-semibold'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`tesoreria-mes-pill-${uid}`}
                    transition={PILL_SPRING}
                    className="absolute inset-0 rounded-full bg-[#6838a8] shadow-2xs"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center bg-zinc-100/90 p-1 rounded-full text-[10px] border border-zinc-200/50">
          {[
            { id: 'nro_asc', label: 'Orden #Nro' },
            { id: 'fecha_desc', label: 'Más recientes' },
            { id: 'monto_desc', label: 'Mayor $' },
          ].map((opt) => {
            const isActive = sortOrder === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortOrder(opt.id as typeof sortOrder)}
                className={`relative px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-zinc-900 font-semibold'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`tesoreria-sort-pill-${uid}`}
                    transition={PILL_SPRING}
                    className="absolute inset-0 rounded-full bg-white shadow-2xs"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenido con transición suave al filtrar por mes u orden */}
      <motion.div
        key={`${mesFilter}-${sortOrder}`}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={FILTER_FADE_TRANSITION}
        style={{ willChange: 'transform, opacity' }}
      >
      {filteredPagos.length === 0 ? (
        <div className="py-10 px-4 text-center bg-zinc-50/70 border border-dashed border-zinc-200 rounded-2xl space-y-2">
          <div className="w-10 h-10 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-zinc-700">
            No se encontraron pagos para esa búsqueda
          </p>
          <p className="text-xs text-zinc-400">
            Intenta con otro nombre, número de cédula, referencia o mes.
          </p>
        </div>
      ) : (
        <>
          {/* Tabla Desktop */}
          <div
            className={`hidden md:block overflow-x-auto overflow-y-auto pr-1.5 ${scrollMaxHeightClass} ${scrollbarClasses}`}
          >
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-white z-10 shadow-[0_1px_0_0_rgba(244,244,245,1)]">
                <tr className="text-[11px] font-medium text-zinc-400">
                  <th className="pb-2.5 pt-0.5 font-medium bg-white w-12">#</th>
                  <th className="pb-2.5 pt-0.5 font-medium bg-white">Integrante & Cédula</th>
                  <th className="pb-2.5 pt-0.5 font-medium bg-white">Fecha de Pago</th>
                  <th className="pb-2.5 pt-0.5 font-medium bg-white">Referencia</th>
                  <th className="pb-2.5 pt-0.5 font-medium text-right bg-white">Tasa BCV</th>
                  <th className="pb-2.5 pt-0.5 font-medium text-right bg-white">
                    Monto (Bs. / $)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100/90 text-xs">
                {filteredPagos.map((pago) => {
                  const personKey = (pago.cedula || pago.integrante)
                    .replace(/\s+/g, '')
                    .toUpperCase();
                  const personCount = countsByPerson.get(personKey) || 1;

                  return (
                    <tr
                      key={`${pago.nro}-${pago.referencia}`}
                      className="group hover:bg-zinc-50/75 transition-colors"
                    >
                      <td className="py-2.5 pr-2 font-mono text-[11px] text-zinc-400">
                        #{String(pago.nro).padStart(2, '0')}
                      </td>

                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-purple-50 border border-purple-200/70 text-purple-800 font-semibold text-[11px] flex items-center justify-center shrink-0">
                            {getInitials(pago.integrante)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-zinc-900 truncate max-w-[200px]">
                                {pago.integrante}
                              </p>
                              {personCount > 1 && (
                                <span className="text-[10px] font-medium bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded-full">
                                  {personCount} pagos
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                              {pago.cedula || 'Sin cédula'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 pr-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-100/90 text-zinc-700 font-medium text-[11px]">
                          <Calendar className="w-3 h-3 text-purple-600" />
                          {formatShortDate(pago.fecha)}
                        </span>
                      </td>

                      <td className="py-2.5 pr-3 font-mono">
                        <button
                          type="button"
                          onClick={() => handleCopyRef(pago.referencia)}
                          title="Copiar referencia"
                          className="inline-flex items-center gap-1.5 text-zinc-700 hover:text-purple-700 transition cursor-pointer"
                        >
                          <Hash className="w-3 h-3 text-zinc-400" />
                          <span>{pago.referencia}</span>
                          {copiedRef === pago.referencia ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 text-zinc-400 transition-opacity" />
                          )}
                        </button>
                      </td>

                      <td className="py-2.5 pr-3 text-right font-mono text-zinc-500">
                        Bs. {formatTasa(pago.tasaBcv)}
                      </td>

                      <td className="py-2.5 text-right font-mono">
                        <p className="font-semibold text-zinc-900">
                          {formatBs(pago.montoBs)}
                        </p>
                        <p className="text-[11px] font-semibold text-purple-700">
                          {formatUsd(pago.montoUsd)}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards Móvil */}
          <div
            className={`md:hidden space-y-2.5 overflow-y-auto pr-1 ${scrollMaxHeightClass} ${scrollbarClasses}`}
          >
            {filteredPagos.map((pago) => (
              <div
                key={`mob-${pago.nro}-${pago.referencia}`}
                className="bg-zinc-50/80 border border-zinc-200/70 rounded-2xl p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-purple-50 border border-purple-200/70 text-purple-800 font-semibold text-xs flex items-center justify-center shrink-0">
                      {getInitials(pago.integrante)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        #{pago.nro} • {pago.integrante}
                      </p>
                      <p className="text-[11px] text-zinc-500 font-mono">
                        {pago.cedula}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-mono">
                    <p className="text-xs font-bold text-zinc-900">
                      {formatBs(pago.montoBs)}
                    </p>
                    <p className="text-[11px] font-semibold text-purple-700">
                      {formatUsd(pago.montoUsd)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1.5 border-t border-zinc-200/60 text-[11px] text-zinc-500 font-mono">
                  <span>{formatShortDate(pago.fecha)}</span>
                  <span>Ref: {pago.referencia}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      </motion.div>

      {/* Pie con subtotales de la vista actual */}
      <div className="pt-2.5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
        <span>
          Subtotal selección ({filteredPagos.length}):{' '}
          <strong className="text-zinc-900 font-mono">{formatBs(subtotalBs)}</strong>{' '}
          •{' '}
          <strong className="text-purple-700 font-mono">{formatUsd(subtotalUsd)}</strong>
        </span>

        {onExpandAll && (
          <button
            type="button"
            onClick={onExpandAll}
            className="font-semibold text-purple-700 hover:text-purple-800 hover:underline cursor-pointer"
          >
            Ver padrón completo →
          </button>
        )}
      </div>
    </div>
  );
}

export default React.memo(TesoreriaTableCard);
