'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  Copy,
  Download,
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

interface TesoreriaTableCardProps {
  pagos: PagoTesoreria[];
  scrollMaxHeightClass?: string;
  onExpandAll?: () => void;
  onExportCsv?: (rows: PagoTesoreria[]) => void;
}

export default function TesoreriaTableCard({
  pagos,
  scrollMaxHeightClass = 'max-h-[340px]',
  onExpandAll,
  onExportCsv,
}: TesoreriaTableCardProps) {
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

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar persona, cédula, ref o fecha..."
              className="w-full h-9 pl-8 pr-3 bg-zinc-50 border border-zinc-200/80 focus:border-purple-600 rounded-full text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none transition"
            />
          </div>

          {onExportCsv && (
            <button
              type="button"
              onClick={() => onExportCsv(filteredPagos)}
              title="Exportar vista filtrada a CSV"
              className="h-9 px-3 rounded-full border border-zinc-200/80 hover:bg-zinc-50 text-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 transition shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-purple-700" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          )}

          {onExpandAll && (
            <button
              type="button"
              onClick={onExpandAll}
              title="Ampliar padrón completo"
              className="w-9 h-9 rounded-full border border-zinc-200/80 hover:bg-zinc-50 text-zinc-600 flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filtros por Mes y Orden */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMesFilter('Todos')}
            className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
              mesFilter === 'Todos'
                ? 'bg-[#6838a8] text-white shadow-2xs'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
            }`}
          >
            Todos ({pagos.length})
          </button>

          {mesesDisponibles.map(([mes, count]) => (
            <button
              key={mes}
              type="button"
              onClick={() => setMesFilter(mesFilter === mes ? 'Todos' : mes)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                mesFilter === mes
                  ? 'bg-[#6838a8] text-white shadow-2xs'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
              }`}
            >
              {mes} ({count})
            </button>
          ))}
        </div>

        <div className="inline-flex items-center bg-zinc-100 p-0.5 rounded-full text-[10px]">
          {[
            { id: 'nro_asc', label: 'Orden #Nro' },
            { id: 'fecha_desc', label: 'Más recientes' },
            { id: 'monto_desc', label: 'Mayor $' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortOrder(opt.id as typeof sortOrder)}
              className={`px-2.5 py-1 rounded-full font-medium transition cursor-pointer ${
                sortOrder === opt.id
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido */}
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
